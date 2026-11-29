import { AccountApi } from './account-api';
import {
  InvalidResponseError,
  JobInProgressError,
  QuotaExceededError,
  ServerUnreachableError,
  SessionRejectedError,
} from './account-errors';
import type { HttpFetch } from './http';

const reply =
  (status: number, body: unknown = {}): HttpFetch =>
  async () => ({ status, json: async () => body });

describe('AccountApi', () => {
  it('when the server answers, should send the token and return the signed plan', async () => {
    const fetchFn = jest.fn(reply(200, { signed: 'a.b', serverTime: 10, plan: 'pro' }));

    await expect(new AccountApi('https://x.test/api', fetchFn).me('ID')).resolves.toEqual({
      signed: 'a.b',
      serverTime: 10,
      daily: null,
      cancelsAtPeriodEnd: false,
      withdrawalUntil: null,
    });
    expect(fetchFn.mock.calls[0][0]).toBe('https://x.test/api/me');
    expect(fetchFn.mock.calls[0][1]?.headers).toMatchObject({ Authorization: 'Bearer ID' });
  });

  it.each([401, 403])(
    'when the server answers %i, should report a rejected session',
    async (status) => {
      await expect(
        new AccountApi('https://x.test/api', reply(status)).me('ID'),
      ).rejects.toBeInstanceOf(SessionRejectedError);
    },
  );

  it.each([429, 500, 502])(
    'when the server answers %i, should report it as unreachable',
    async (status) => {
      await expect(
        new AccountApi('https://x.test/api', reply(status)).me('ID'),
      ).rejects.toBeInstanceOf(ServerUnreachableError);
    },
  );

  it('when the body has no signed plan, should report an invalid response', async () => {
    await expect(
      new AccountApi('https://x.test/api', reply(200, { plan: 'pro' })).me('ID'),
    ).rejects.toBeInstanceOf(InvalidResponseError);
  });
});

describe('AccountApi usage, checkout and portal', () => {
  const api = (fetchFn: HttpFetch) => new AccountApi('https://x.test/api', fetchFn);

  it('when the creation is reserved, should post the feature with the token and return the reservation', async () => {
    const fetchFn = jest.fn(reply(200, { reservation: '20261128.0123456789abcdef' }));

    await expect(api(fetchFn).reserve('ID', 'summary')).resolves.toBe('20261128.0123456789abcdef');
    expect(fetchFn.mock.calls[0][0]).toBe('https://x.test/api/usage');
    expect(fetchFn.mock.calls[0][1]).toMatchObject({
      method: 'POST',
      body: JSON.stringify({ feature: 'summary' }),
      headers: { Authorization: 'Bearer ID', 'Content-Type': 'application/json' },
    });
  });

  it('when the reservation is missing in the answer, should reject it as invalid', async () => {
    await expect(api(reply(200, {})).reserve('ID', 'summary')).rejects.toBeInstanceOf(
      InvalidResponseError,
    );
  });

  it('when the server answers 429, should report the day is used', async () => {
    await expect(
      api(reply(429, { error: 'quota_exceeded' })).reserve('ID', 'mindmap'),
    ).rejects.toBeInstanceOf(QuotaExceededError);
  });

  it('when the server answers 409, should report a creation is already in progress', async () => {
    await expect(
      api(reply(409, { error: 'job_in_progress' })).reserve('ID', 'mindmap'),
    ).rejects.toBeInstanceOf(JobInProgressError);
  });

  it('when the server answers 403, should report the plan refusal with its code', async () => {
    await expect(
      api(reply(403, { error: 'terms_required' })).reserve('ID', 'mindmap'),
    ).rejects.toMatchObject({ name: 'PlanRequiredError', code: 'terms_required' });
  });

  it('when the usage call gets 401, should report a rejected session', async () => {
    await expect(api(reply(401)).reserve('ID', 'summary')).rejects.toBeInstanceOf(
      SessionRejectedError,
    );
  });

  it('when the usage call gets a server error, should report it as unreachable', async () => {
    await expect(api(reply(500)).reserve('ID', 'summary')).rejects.toBeInstanceOf(
      ServerUnreachableError,
    );
  });

  it.each([
    ['complete', '/usage/complete'],
    ['release', '/usage/release'],
  ] as const)('when %s is sent, should post the reservation to %s', async (method, path) => {
    const fetchFn = jest.fn(reply(200, { closed: true }));

    await expect(api(fetchFn)[method]('ID', 'R1')).resolves.toBeUndefined();
    expect(fetchFn.mock.calls[0][0]).toBe(`https://x.test/api${path}`);
    expect(fetchFn.mock.calls[0][1]).toMatchObject({ body: JSON.stringify({ reservation: 'R1' }) });
  });

  it('when closing fails on the server, should report it as unreachable so it is sent again later', async () => {
    await expect(api(reply(500)).release('ID', 'R1')).rejects.toBeInstanceOf(
      ServerUnreachableError,
    );
  });

  it.each([
    ['checkoutUrl', '/checkout'],
    ['portalUrl', '/portal'],
  ] as const)('when %s works, should return the Stripe address', async (method, path) => {
    const fetchFn = jest.fn(reply(200, { url: 'https://checkout.stripe.com/c/1' }));

    await expect(api(fetchFn)[method]('ID')).resolves.toBe('https://checkout.stripe.com/c/1');
    expect(fetchFn.mock.calls[0][0]).toBe(`https://x.test/api${path}`);
  });

  it.each([403, 404, 409])(
    'when the checkout answers %i, should report the refusal',
    async (status) => {
      await expect(
        api(reply(status, { error: 'already_pro' })).checkoutUrl('ID'),
      ).rejects.toMatchObject({ name: 'PlanRequiredError', code: 'already_pro' });
    },
  );

  it.each([500, 502, 503])(
    'when the server answers %i while opening the payment, should say the payment is unavailable and not that the internet is down',
    async (status) => {
      await expect(api(reply(status)).checkoutUrl('ID')).rejects.toMatchObject({
        name: 'PaymentUnavailableError',
        status,
      });
    },
  );

  it('when the address is not https, should reject the response', async () => {
    await expect(
      api(reply(200, { url: 'http://evil.test' })).portalUrl('ID'),
    ).rejects.toBeInstanceOf(InvalidResponseError);
  });

  it('when /me sends the daily use and the cancellation, should read them', async () => {
    const byFeature = {
      summary: 1,
      infographic: 0,
      mindmap: 0,
      videoTranscription: 0,
      videoSummary: 0,
    };
    const daily = { limit: 1, used: 1, byFeature, inProgress: true };

    await expect(
      api(reply(200, { signed: 'a.b', serverTime: 1, daily, cancelsAtPeriodEnd: true })).me('ID'),
    ).resolves.toMatchObject({ daily, cancelsAtPeriodEnd: true });
  });

  it('when /me sends a Pro without limit, should keep the limit as null', async () => {
    const daily = { limit: null, used: 3, inProgress: false };

    await expect(
      api(reply(200, { signed: 'a.b', serverTime: 1, daily })).me('ID'),
    ).resolves.toMatchObject({ daily: { ...daily, limit: null } });
  });

  it('when /me sends no count by feature, should read zero for each one', async () => {
    const daily = { limit: 1, used: 0, inProgress: false };

    await expect(
      api(reply(200, { signed: 'a.b', serverTime: 1, daily })).me('ID'),
    ).resolves.toMatchObject({
      daily: {
        byFeature: {
          summary: 0,
          infographic: 0,
          mindmap: 0,
          videoTranscription: 0,
          videoSummary: 0,
        },
      },
    });
  });

  it('when /me sends the withdrawal deadline, should read it', async () => {
    await expect(
      api(reply(200, { signed: 'a.b', serverTime: 1, withdrawalUntil: 1_700_000_000 })).me('ID'),
    ).resolves.toMatchObject({ withdrawalUntil: 1_700_000_000 });
  });

  it('when /me sends a malformed daily use, should ignore it', async () => {
    await expect(
      api(reply(200, { signed: 'a.b', serverTime: 1, daily: { used: 'x' } })).me('ID'),
    ).resolves.toMatchObject({ daily: null, cancelsAtPeriodEnd: false });
  });
});
