import { IpcChannels } from '../shared/channels';
import type { AccountFeature, AccountState } from '../shared/contracts/account';
import { IpcErrorCode } from '../shared/errors';

import {
  AccessPolicy,
  toAccountIpcError,
  type AccessJobs,
  type AccessReservation,
} from './access-policy';
import {
  JobInProgressError,
  PaymentUnavailableError,
  PlanRequiredError,
  QuotaExceededError,
  ServerUnreachableError,
  SessionRejectedError,
} from './account-errors';

type Slice = Pick<AccountState, 'access' | 'plan' | 'permissions'>;

const TRIAL_PERMISSIONS = [
  'summary.create',
  'infographic.create',
  'mindmap.create',
  'video.transcribe',
  'video.summarize',
];
const PRO_PERMISSIONS = [...TRIAL_PERMISSIONS, 'books.access', 'ai.chat', 'ai.tools'];

const TRIAL: Slice = { access: 'full', plan: 'trial', permissions: TRIAL_PERMISSIONS };
const PRO: Slice = { access: 'full', plan: 'pro', permissions: PRO_PERMISSIONS };
const EXPIRED: Slice = { access: 'readonly', plan: 'expired', permissions: [] };
const LOCKED: Slice = { access: 'locked', plan: null, permissions: [] };

function setup(slice: Slice) {
  const reservation: AccessReservation = { complete: jest.fn(), release: jest.fn() };
  const reserve = jest.fn<Promise<AccessReservation | null>, [AccountFeature]>(
    async () => reservation,
  );
  const watchers: Array<(completed: boolean) => void> = [];
  const jobs: AccessJobs = {
    featureOf: jest.fn((id: string) => (id === 'job-pdf' ? 'summary' : null)),
    watch: jest.fn((_id: string, onEnd: (completed: boolean) => void) => {
      watchers.push(onEnd);
    }),
  };
  const policy = new AccessPolicy({ state: () => slice, reserve });

  policy.attachJobs(jobs);

  return { policy, reserve, reservation, jobs, watchers };
}

describe('AccessPolicy when locked', () => {
  it('when the account is locked, should refuse the user data channels with ACCOUNT_REQUIRED', async () => {
    await expect(
      setup(LOCKED).policy.check(IpcChannels.library.documents.list),
    ).rejects.toMatchObject({ code: IpcErrorCode.ACCOUNT_REQUIRED });
  });

  it.each([
    IpcChannels.settings.get,
    IpcChannels.chat.send,
    IpcChannels.backup.create,
    IpcChannels.appearance.update,
  ])('when the account is locked, should refuse %s', async (channel) => {
    await expect(setup(LOCKED).policy.check(channel)).rejects.toBeDefined();
  });

  it.each([
    IpcChannels.account.state,
    IpcChannels.account.signIn,
    IpcChannels.account.checkout,
    IpcChannels.app.version,
    IpcChannels.updates.status,
    IpcChannels.appearance.get,
  ])('when the account is locked, should still allow %s', async (channel) => {
    await expect(setup(LOCKED).policy.check(channel)).resolves.toBeUndefined();
  });
});

describe('AccessPolicy plan rules', () => {
  it.each([TRIAL, PRO, EXPIRED])(
    'when the channel is not tied to the plan, should allow it for $plan',
    async (slice) => {
      const { policy, reserve } = setup(slice);

      await expect(policy.check(IpcChannels.library.documents.list)).resolves.toBeUndefined();
      expect(reserve).not.toHaveBeenCalled();
    },
  );

  it.each([
    [IpcChannels.jobs.createPdfToSummary, 'summary'],
    [IpcChannels.jobs.createVideoToTranscript, 'videoTranscription'],
    [IpcChannels.jobs.createVideoToSummary, 'videoSummary'],
    [IpcChannels.library.mindMap.generate, 'mindmap'],
    [IpcChannels.library.infographic.generate, 'infographic'],
  ] as const)(
    'when the trial runs %s, should reserve the creation of %s',
    async (channel, feature) => {
      const { policy, reserve } = setup(TRIAL);

      await policy.check(channel);

      expect(reserve).toHaveBeenCalledWith(feature);
    },
  );

  it('when the Pro runs a generation and the account gives no reservation, should not return a ticket', async () => {
    const { policy, reserve } = setup(PRO);

    reserve.mockResolvedValue(null);

    await expect(policy.check(IpcChannels.jobs.createPdfToSummary)).resolves.toBeUndefined();
  });

  it.each([
    IpcChannels.jobs.createPdfToSummary,
    IpcChannels.library.infographic.generate,
    IpcChannels.chat.send,
    IpcChannels.jobs.retry,
    IpcChannels.library.books.list,
  ])(
    'when the plan is expired, should refuse %s with PLAN_REQUIRED and reserve nothing',
    async (channel) => {
      const { policy, reserve } = setup(EXPIRED);

      await expect(policy.check(channel)).rejects.toMatchObject({
        code: IpcErrorCode.PLAN_REQUIRED,
      });
      expect(reserve).not.toHaveBeenCalled();
    },
  );

  it.each([
    IpcChannels.chat.send,
    IpcChannels.library.books.list,
    IpcChannels.library.books.create,
  ])('when the trial uses %s (Pro only), should refuse it with PLAN_REQUIRED', async (channel) => {
    await expect(setup(TRIAL).policy.check(channel)).rejects.toMatchObject({
      code: IpcErrorCode.PLAN_REQUIRED,
    });
  });

  it.each([IpcChannels.chat.send, IpcChannels.library.books.read])(
    'when the Pro uses %s, should allow it',
    async (channel) => {
      await expect(setup(PRO).policy.check(channel)).resolves.toBeUndefined();
    },
  );

  it('when the development bypass grants every permission, should allow Pro features', async () => {
    const { policy } = setup({ access: 'full', plan: 'pro', permissions: ['*'] });

    await expect(policy.check(IpcChannels.library.books.create)).resolves.toBeUndefined();
  });
});

describe('AccessPolicy messages and the books preview', () => {
  it.each([TRIAL, EXPIRED])(
    'when the plan is %j, should still allow the books preview so the locked screen can draw the shelf',
    async (slice) => {
      await expect(
        setup(slice).policy.check(IpcChannels.library.books.preview),
      ).resolves.toBeUndefined();
    },
  );

  it('when the account is locked, should refuse even the books preview', async () => {
    await expect(
      setup(LOCKED).policy.check(IpcChannels.library.books.preview),
    ).rejects.toMatchObject({
      code: IpcErrorCode.ACCOUNT_REQUIRED,
    });
  });

  it.each([
    [IpcChannels.library.books.list, 'Livros fazem parte do plano Pro.'],
    [IpcChannels.chat.send, 'O chat com IA faz parte do plano Pro.'],
  ])('when the trial uses %s, should say which feature needs the Pro', async (channel, message) => {
    await expect(setup(TRIAL).policy.check(channel)).rejects.toMatchObject({
      code: IpcErrorCode.PLAN_REQUIRED,
      message,
    });
  });

  it.each([
    ['summary', 'Você já criou um resumo hoje. Assine o Pro ou espere até amanhã.'],
    ['mindmap', 'Você já criou um mapa mental hoje. Assine o Pro ou espere até amanhã.'],
  ] as const)(
    'when the %s of the day was already made, should name it in a short message',
    async (feature, message) => {
      const { policy, reserve } = setup(TRIAL);

      reserve.mockRejectedValue(new QuotaExceededError());

      const channel =
        feature === 'summary'
          ? IpcChannels.jobs.createPdfToSummary
          : IpcChannels.library.mindMap.generate;

      await expect(policy.check(channel)).rejects.toMatchObject({
        code: IpcErrorCode.QUOTA_EXCEEDED,
        message,
      });
    },
  );
});

describe('toAccountIpcError for the payment', () => {
  it('when the payment is unavailable, should give a clear message and not code it as offline', () => {
    expect(toAccountIpcError(new PaymentUnavailableError(502), undefined, 'payment')).toMatchObject(
      {
        code: IpcErrorCode.INTERNAL,
        message: 'Não foi possível abrir o pagamento agora. Tente de novo em instantes.',
      },
    );
  });

  it('when the server cannot be reached while opening the payment, should not talk about the usage of the day', () => {
    expect(toAccountIpcError(new ServerUnreachableError(), undefined, 'payment')).toMatchObject({
      message: 'Sem conexão com o servidor. Confira a internet e tente de novo.',
    });
    expect(toAccountIpcError(new ServerUnreachableError())).toMatchObject({
      message: expect.stringContaining('uso de hoje'),
    });
  });
});

describe('AccessPolicy reservation lifecycle', () => {
  it.each([IpcChannels.library.mindMap.generate, IpcChannels.library.infographic.generate])(
    'when %s finishes, should confirm the creation',
    async (channel) => {
      const { policy, reservation } = setup(TRIAL);
      const ticket = await policy.check(channel);

      ticket?.settle({ ok: true, data: {} });

      expect(reservation.complete).toHaveBeenCalledTimes(1);
      expect(reservation.release).not.toHaveBeenCalled();
    },
  );

  it('when a generation fails, should give the creation back so the user can try again', async () => {
    const { policy, reservation } = setup(TRIAL);
    const ticket = await policy.check(IpcChannels.library.mindMap.generate);

    ticket?.settle({ ok: false });

    expect(reservation.release).toHaveBeenCalledTimes(1);
    expect(reservation.complete).not.toHaveBeenCalled();
  });

  it('when a job is created, should keep the reservation open until the job ends', async () => {
    const { policy, reservation, jobs, watchers } = setup(TRIAL);
    const ticket = await policy.check(IpcChannels.jobs.createPdfToSummary);

    ticket?.settle({ ok: true, data: { id: 'job-1', status: 'pending' } });

    expect(jobs.watch).toHaveBeenCalledWith('job-1', expect.any(Function));
    expect(reservation.complete).not.toHaveBeenCalled();
    expect(reservation.release).not.toHaveBeenCalled();

    watchers[0](true);

    expect(reservation.complete).toHaveBeenCalledTimes(1);
  });

  it('when the job fails or is canceled, should give the creation back', async () => {
    const { policy, reservation, watchers } = setup(TRIAL);
    const ticket = await policy.check(IpcChannels.jobs.createVideoToSummary);

    ticket?.settle({ ok: true, data: { id: 'job-2', status: 'pending' } });
    watchers[0](false);

    expect(reservation.release).toHaveBeenCalledTimes(1);
    expect(reservation.complete).not.toHaveBeenCalled();
  });

  it('when the job could not even be created, should give the creation back at once', async () => {
    const { policy, reservation, jobs } = setup(TRIAL);
    const ticket = await policy.check(IpcChannels.jobs.createPdfToSummary);

    ticket?.settle({ ok: false });

    expect(reservation.release).toHaveBeenCalledTimes(1);
    expect(jobs.watch).not.toHaveBeenCalled();
  });

  it('when the job answer has no id, should give the creation back instead of leaving it open', async () => {
    const { policy, reservation } = setup(TRIAL);
    const ticket = await policy.check(IpcChannels.jobs.createPdfToSummary);

    ticket?.settle({ ok: true, data: {} });

    expect(reservation.release).toHaveBeenCalledTimes(1);
  });

  it('when a failed job is retried, should reserve the creation of the job type again and follow that job', async () => {
    const { policy, reserve, reservation, jobs, watchers } = setup(TRIAL);
    const ticket = await policy.check(IpcChannels.jobs.retry, { id: 'job-pdf' });

    expect(reserve).toHaveBeenCalledWith('summary');

    ticket?.settle({ ok: true, data: { id: 'job-pdf', status: 'pending' } });
    expect(jobs.watch).toHaveBeenCalledWith('job-pdf', expect.any(Function));

    watchers[0](true);
    expect(reservation.complete).toHaveBeenCalledTimes(1);
  });

  it('when a job to retry is unknown, should not reserve anything', async () => {
    const { policy, reserve } = setup(TRIAL);

    await expect(policy.check(IpcChannels.jobs.retry, { id: 'nope' })).resolves.toBeUndefined();
    expect(reserve).not.toHaveBeenCalled();
  });
});

describe('AccessPolicy server refusals', () => {
  it.each([
    [new QuotaExceededError(), IpcErrorCode.QUOTA_EXCEEDED],
    [new JobInProgressError(), IpcErrorCode.JOB_IN_PROGRESS],
    [new PlanRequiredError('terms_required'), IpcErrorCode.PLAN_REQUIRED],
    [new PlanRequiredError('plan_expired'), IpcErrorCode.PLAN_REQUIRED],
    [new SessionRejectedError(), IpcErrorCode.ACCOUNT_REQUIRED],
    [new ServerUnreachableError(), IpcErrorCode.ACCOUNT_REQUIRED],
  ])('when the server answers with %p, should fail with %s', async (error, code) => {
    const { policy, reserve } = setup(TRIAL);

    reserve.mockRejectedValue(error);

    await expect(policy.check(IpcChannels.jobs.createPdfToSummary)).rejects.toMatchObject({
      code,
    });
  });

  it('when something unexpected fails, should let the error through unchanged', async () => {
    const { policy, reserve } = setup(TRIAL);
    const boom = new Error('boom');

    reserve.mockRejectedValue(boom);

    await expect(policy.check(IpcChannels.jobs.createPdfToSummary)).rejects.toBe(boom);
  });
});
