import type { AccountDaily, AccountState } from '../shared/contracts/account';

import {
  InvalidResponseError,
  JobInProgressError,
  LoginCancelledError,
  LoginTimeoutError,
  QuotaExceededError,
  ServerUnreachableError,
  SessionRejectedError,
} from './account-errors';
import { AccountMessages } from './account-messages';
import type { PendingSettlement } from './account-store';
import {
  AccountService,
  CLOCK_TOLERANCE_MS,
  REVALIDATE_MS,
  RETRY_LOCKED_MS,
  type AccountEngine,
  type AccountServiceOptions,
} from './account.service';
import { createTestSigner, entitlementPayload } from './account.testing';
import { EntitlementVerifier } from './entitlement-verifier';
import type { AccountProfile } from './id-token-profile';
import type { LoginAttempt } from './loopback-login';

const NOW_S = 1_000_500;
const DAY_S = 86_400;

class FakeStore {
  refreshTokenValue: string | null = null;
  signedValue: string | null = null;
  seen = 0;

  refreshToken = async () => this.refreshTokenValue;
  saveRefreshToken = async (token: string) => {
    this.refreshTokenValue = token;
  };
  signed = () => this.signedValue;
  saveSigned = (signed: string) => {
    this.signedValue = signed;
  };
  pending: PendingSettlement[] = [];
  settlements = () => this.pending;
  saveSettlements = (list: PendingSettlement[]) => {
    this.pending = list;
  };
  profileValue: AccountProfile | null = null;
  profile = () => this.profileValue;
  saveProfile = (profile: AccountProfile) => {
    this.profileValue = profile;
  };
  lastSeenMs = () => this.seen;
  markSeen = (ms: number) => {
    this.seen = Math.max(this.seen, ms);
  };
  clear = () => {
    this.refreshTokenValue = null;
    this.signedValue = null;
  };
}

function setup(options: { engine?: boolean; bypass?: boolean } = {}) {
  const signer = createTestSigner();
  const store = new FakeStore();
  const published: AccountState[] = [];
  const clock = { nowMs: NOW_S * 1000 };
  const openExternal = jest.fn();
  const timers = { set: jest.fn(() => 'timer'), clear: jest.fn() };

  const login = { cancel: jest.fn(), done: Promise.resolve('login-refresh-token') } as LoginAttempt;
  const engine: AccountEngine = {
    tokens: { refresh: jest.fn(async () => ({ idToken: 'id', refreshToken: 'rotated' })) },
    api: {
      me: jest.fn(),
      reserve: jest.fn(async () => 'res-1'),
      complete: jest.fn(async () => undefined),
      release: jest.fn(async () => undefined),
      checkoutUrl: jest.fn(),
      portalUrl: jest.fn(),
    },
    verifier: new EntitlementVerifier(signer.publicKeyBase64),
    login: { begin: jest.fn(async () => login) },
  };
  const signedMe = (overrides = {}) =>
    signer.sign(entitlementPayload({ iat: NOW_S, exp: NOW_S + DAY_S, ...overrides }));

  jest.mocked(engine.api.me).mockImplementation(async () => ({
    signed: signedMe(),
    serverTime: NOW_S,
    daily: null,
    cancelsAtPeriodEnd: false,
    withdrawalUntil: null,
  }));

  const service = new AccountService({
    engine: options.engine === false ? null : engine,
    bypass: options.bypass ?? false,
    store: store as unknown as AccountServiceOptions['store'],
    now: () => clock.nowMs,
    publish: (state) => published.push(state),
    openExternal,
    siteUrl: 'https://homelab.test/',
    timers,
  });

  return {
    service,
    store,
    engine,
    clock,
    timers,
    published,
    signedMe,
    signer,
    login,
    openExternal,
  };
}

describe('AccountService.start', () => {
  it('when login is not configured, should lock with the not-configured reason', async () => {
    const { service } = setup({ engine: false });

    await service.start();

    expect(service.state()).toMatchObject({ access: 'locked', lockReason: 'not-configured' });
  });

  it('when the bypass is on (development), should open the app without a login', async () => {
    const { service } = setup({ bypass: true, engine: false });

    await service.start();

    expect(service.state()).toMatchObject({ access: 'full', plan: 'pro' });
  });

  it('when there is no saved session, should ask for the login', async () => {
    const { service } = setup();

    await service.start();

    expect(service.state()).toMatchObject({ access: 'locked', lockReason: 'signed-out' });
  });

  it('when a session exists, should confirm the plan with the server and open', async () => {
    const { service, store, engine } = setup();

    store.refreshTokenValue = 'saved';
    await service.start();
    await service.refresh();

    expect(engine.tokens.refresh).toHaveBeenCalledWith('saved');
    expect(store.refreshTokenValue).toBe('rotated');
    expect(service.state()).toMatchObject({
      access: 'full',
      plan: 'trial',
      email: 'ana@exemplo.com',
      offline: false,
      validUntil: (NOW_S + DAY_S) * 1000,
    });
  });

  it('when a session exists and the cache is valid, should open at once, before the server answers', async () => {
    const { service, store, engine, signedMe } = setup();

    store.refreshTokenValue = 'saved';
    store.signedValue = signedMe();
    jest.mocked(engine.api.me).mockReturnValue(new Promise(() => undefined));

    await service.start();

    expect(service.state()).toMatchObject({ access: 'full', offline: false });
  });
});

describe('AccountService.refresh (plans)', () => {
  it('when the plan is pro, should unlock with the pro permissions', async () => {
    const { service, store, engine, signedMe } = setup();

    store.refreshTokenValue = 'saved';
    jest.mocked(engine.api.me).mockResolvedValue({
      signed: signedMe({
        plan: 'pro',
        proValidUntil: NOW_S + 5 * DAY_S,
        permissions: ['books.access'],
      }),
      serverTime: NOW_S,
      daily: null,
      cancelsAtPeriodEnd: false,
      withdrawalUntil: null,
    });

    await service.refresh();

    expect(service.state()).toMatchObject({
      access: 'full',
      plan: 'pro',
      permissions: ['books.access'],
      proValidUntil: (NOW_S + 5 * DAY_S) * 1000,
    });
  });

  it('when the plan expired, should keep only read access', async () => {
    const { service, store, engine, signedMe } = setup();

    store.refreshTokenValue = 'saved';
    jest.mocked(engine.api.me).mockResolvedValue({
      signed: signedMe({ plan: 'expired', permissions: [] }),
      serverTime: NOW_S,
      daily: null,
      cancelsAtPeriodEnd: false,
      withdrawalUntil: null,
    });

    await service.refresh();

    expect(service.state()).toMatchObject({ access: 'readonly', plan: 'expired', permissions: [] });
  });

  it('when the server returns an unsigned or forged plan, should not trust it and fall back to the cache', async () => {
    const { service, store, engine } = setup();
    const attacker = createTestSigner();

    store.refreshTokenValue = 'saved';
    jest.mocked(engine.api.me).mockResolvedValue({
      signed: attacker.sign(entitlementPayload({ plan: 'pro', iat: NOW_S, exp: NOW_S + DAY_S })),
      serverTime: NOW_S,
      daily: null,
      cancelsAtPeriodEnd: false,
      withdrawalUntil: null,
    });

    await service.refresh();

    expect(store.signedValue).toBeNull();
    expect(service.state()).toMatchObject({ access: 'locked', lockReason: 'needs-internet' });
  });

  it('when several refreshes happen at once, should call the server only once', async () => {
    const { service, store, engine } = setup();

    store.refreshTokenValue = 'saved';
    await Promise.all([service.refresh(), service.refresh(), service.refresh()]);

    expect(engine.api.me).toHaveBeenCalledTimes(1);
  });
});

describe('AccountService.refresh (offline and revoked sessions)', () => {
  async function opened() {
    const ctx = setup();

    ctx.store.refreshTokenValue = 'saved';
    await ctx.service.refresh();

    return ctx;
  }

  it('when the server is unreachable and the last answer is still valid, should keep working offline', async () => {
    const { service, engine, clock } = await opened();

    jest.mocked(engine.api.me).mockRejectedValue(new ServerUnreachableError());
    clock.nowMs += 3_600_000;
    await service.refresh();

    expect(service.state()).toMatchObject({ access: 'full', offline: true, error: null });
  });

  it('when working offline on the last answer, should try again soon instead of waiting the normal pace', async () => {
    const { service, engine, timers, clock } = await opened();

    jest.mocked(engine.api.me).mockRejectedValue(new ServerUnreachableError());
    clock.nowMs += 3_600_000;
    await service.refresh();

    expect(timers.set).toHaveBeenLastCalledWith(expect.any(Function), RETRY_LOCKED_MS);
  });

  it('when the server is unreachable and the last answer expired, should lock asking for internet', async () => {
    const { service, engine, clock } = await opened();

    jest.mocked(engine.api.me).mockRejectedValue(new ServerUnreachableError());
    clock.nowMs += (DAY_S + 10) * 1000;
    await service.refresh();

    expect(service.state()).toMatchObject({
      access: 'locked',
      lockReason: 'needs-internet',
      error: AccountMessages.serverUnreachable,
    });
  });

  it('when Firebase rejects the session, should sign out and erase what was saved', async () => {
    const { service, store, engine, clock } = await opened();

    // O token de acesso guardado já venceu; o Firebase recusa o refresh token.
    clock.nowMs += 51 * 60_000;
    jest.mocked(engine.tokens.refresh).mockRejectedValue(new SessionRejectedError());
    await service.refresh();

    expect(store.refreshTokenValue).toBeNull();
    expect(store.signedValue).toBeNull();
    expect(service.state()).toMatchObject({
      lockReason: 'signed-out',
      error: AccountMessages.sessionExpired,
    });
  });

  it('when the answer is invalid but the cache is valid, should stay open without trusting the answer', async () => {
    const { service, engine } = await opened();

    jest.mocked(engine.api.me).mockRejectedValue(new InvalidResponseError());
    await service.refresh();

    expect(service.state()).toMatchObject({ access: 'full', offline: true });
  });

  it('when the clock goes back past the tolerance, should ignore the saved answer and lock', async () => {
    const { service, engine, clock } = await opened();

    jest.mocked(engine.api.me).mockRejectedValue(new ServerUnreachableError());
    clock.nowMs -= CLOCK_TOLERANCE_MS + 1000;
    await service.refresh();

    expect(service.state()).toMatchObject({
      access: 'locked',
      lockReason: 'needs-internet',
      error: AccountMessages.clockChanged,
    });
  });

  it('when the clock moves back only a little, should keep the saved answer', async () => {
    const { service, engine, clock } = await opened();

    jest.mocked(engine.api.me).mockRejectedValue(new ServerUnreachableError());
    clock.nowMs -= CLOCK_TOLERANCE_MS - 1000;
    await service.refresh();

    expect(service.state().access).toBe('full');
  });

  it('when the saved answer was edited on disk, should not use it', async () => {
    const { service, store, engine } = setup();

    store.refreshTokenValue = 'saved';
    store.signedValue = 'eyJwbGFuIjoicHJvIn0.AAAA';
    jest.mocked(engine.api.me).mockRejectedValue(new ServerUnreachableError());

    await service.refresh();

    expect(service.state().access).toBe('locked');
  });
});

describe('AccountService.signIn', () => {
  it('when the browser login succeeds, should save the session and open the app', async () => {
    const { service, store, engine } = setup();

    await service.signIn();

    expect(engine.login.begin).toHaveBeenCalledTimes(1);
    expect(store.refreshTokenValue).toBe('rotated');
    expect(service.state()).toMatchObject({ access: 'full', signingIn: false, error: null });
  });

  it('when the login is in progress, should publish the signingIn state first', async () => {
    const { service, published } = setup();

    await service.signIn();

    expect(published[0]).toMatchObject({ signingIn: true });
  });

  it('when the user cancels, should stay signed out without an error message', async () => {
    const { service, engine } = setup();

    jest.mocked(engine.login.begin).mockResolvedValue({
      done: Promise.reject(new LoginCancelledError()),
      cancel: jest.fn(),
    });
    await service.signIn();

    expect(service.state()).toMatchObject({
      lockReason: 'signed-out',
      signingIn: false,
      error: null,
    });
  });

  it('when the login times out, should explain it', async () => {
    const { service, engine } = setup();

    jest.mocked(engine.login.begin).mockResolvedValue({
      done: Promise.reject(new LoginTimeoutError()),
      cancel: jest.fn(),
    });
    await service.signIn();

    expect(service.state().error).toBe(AccountMessages.loginTimeout);
  });

  it('when the browser cannot be opened, should show a generic login failure', async () => {
    const { service, engine } = setup();

    jest.mocked(engine.login.begin).mockRejectedValue(new Error('no browser'));
    await service.signIn();

    expect(service.state()).toMatchObject({ signingIn: false, error: AccountMessages.loginFailed });
  });

  it('when the login works but the server is down, should keep the session and ask for internet', async () => {
    const { service, store, engine } = setup();

    jest.mocked(engine.api.me).mockRejectedValue(new ServerUnreachableError());
    await service.signIn();

    expect(store.refreshTokenValue).toBe('rotated');
    expect(service.state()).toMatchObject({ lockReason: 'needs-internet', signingIn: false });
  });

  it('when a login is already running, should not start another one', async () => {
    const { service, engine } = setup();
    const first = service.signIn();

    await service.signIn();
    await first;

    expect(engine.login.begin).toHaveBeenCalledTimes(1);
  });

  it('when cancelSignIn is called, should cancel the running attempt', async () => {
    const { service, login } = setup();
    const pending = service.signIn();

    await Promise.resolve();
    service.cancelSignIn();
    await pending;

    expect(login.cancel).toHaveBeenCalled();
  });
});

describe('AccountService.signOut', () => {
  it('when the user signs out, should erase the session and lock', async () => {
    const { service, store } = setup();

    store.refreshTokenValue = 'saved';
    await service.refresh();
    service.signOut();

    expect(store.refreshTokenValue).toBeNull();
    expect(store.signedValue).toBeNull();
    expect(service.state()).toMatchObject({ access: 'locked', lockReason: 'signed-out' });
  });
});

describe('AccountService scheduling', () => {
  it('when the plan is confirmed, should schedule the next check no later than 30 minutes', async () => {
    const { service, store, timers } = setup();

    store.refreshTokenValue = 'saved';
    await service.refresh();

    expect(timers.set).toHaveBeenLastCalledWith(expect.any(Function), REVALIDATE_MS);
  });

  it('when the answer expires sooner than 30 minutes, should schedule the check for the expiry', async () => {
    const { service, store, engine, signedMe, timers } = setup();

    store.refreshTokenValue = 'saved';
    jest.mocked(engine.api.me).mockResolvedValue({
      signed: signedMe({ exp: NOW_S + 600 }),
      serverTime: NOW_S,
      daily: null,
      cancelsAtPeriodEnd: false,
      withdrawalUntil: null,
    });
    await service.refresh();

    expect(timers.set).toHaveBeenLastCalledWith(expect.any(Function), 600_000);
  });

  it('when locked waiting for internet, should retry every minute', async () => {
    const { service, store, engine, timers } = setup();

    store.refreshTokenValue = 'saved';
    jest.mocked(engine.api.me).mockRejectedValue(new ServerUnreachableError());
    await service.refresh();

    expect(timers.set).toHaveBeenLastCalledWith(expect.any(Function), RETRY_LOCKED_MS);
  });

  it('when signed out, should not schedule anything', async () => {
    const { service, timers } = setup();

    await service.start();

    expect(timers.set).not.toHaveBeenCalled();
  });

  it('when the service stops, should clear the timer and cancel a running login', async () => {
    const { service, store, timers } = setup();

    store.refreshTokenValue = 'saved';
    await service.refresh();
    service.stop();

    expect(timers.clear).toHaveBeenCalledWith('timer');
  });
});

const NO_USE: AccountDaily['byFeature'] = {
  summary: 0,
  infographic: 0,
  mindmap: 0,
  videoTranscription: 0,
  videoSummary: 0,
};
const DAILY: AccountDaily = { limit: 1, used: 0, byFeature: NO_USE, inProgress: false };

describe('AccountService terms and age', () => {
  it.each([{ termsOk: false }, { ageOk: false }])(
    'when the signed answer has %j, should lock asking for the terms on the site',
    async (overrides) => {
      const { service, store, engine, signedMe } = setup();

      store.refreshTokenValue = 'saved';
      jest.mocked(engine.api.me).mockResolvedValue({
        signed: signedMe(overrides),
        serverTime: NOW_S,
        daily: null,
        cancelsAtPeriodEnd: false,
        withdrawalUntil: null,
      });
      await service.refresh();

      expect(service.state()).toMatchObject({
        access: 'locked',
        lockReason: 'terms-required',
        email: 'ana@exemplo.com',
      });
    },
  );
});

describe('AccountService extras from /me', () => {
  it('when the server sends the daily use and the cancellation, should show them in the state', async () => {
    const { service, store, engine, signedMe } = setup();

    store.refreshTokenValue = 'saved';
    jest.mocked(engine.api.me).mockResolvedValue({
      signed: signedMe({ plan: 'pro', proValidUntil: NOW_S + DAY_S }),
      serverTime: NOW_S,
      daily: DAILY,
      cancelsAtPeriodEnd: true,
      withdrawalUntil: NOW_S + 5 * DAY_S,
    });
    await service.refresh();

    expect(service.state()).toMatchObject({
      daily: DAILY,
      cancelsAtPeriodEnd: true,
      withdrawalUntil: (NOW_S + 5 * DAY_S) * 1000,
    });
  });
});

describe('AccountService.reserve', () => {
  async function trial() {
    const context = setup();

    context.store.refreshTokenValue = 'saved';
    jest.mocked(context.engine.api.me).mockResolvedValue({
      signed: context.signedMe(),
      serverTime: NOW_S,
      daily: DAILY,
      cancelsAtPeriodEnd: false,
      withdrawalUntil: null,
    });
    await context.service.refresh();

    return context;
  }

  it('when on the trial, should reserve the creation on the server with the access token', async () => {
    const { service, engine } = await trial();

    await service.reserve('summary');

    expect(engine.api.reserve).toHaveBeenCalledWith('id', 'summary');
  });

  it('when a creation is reserved, should show one used and in progress at once', async () => {
    const { service } = await trial();

    await service.reserve('summary');

    expect(service.state().daily).toEqual({
      limit: 1,
      used: 1,
      byFeature: { ...NO_USE, summary: 1 },
      inProgress: true,
    });
  });

  it('when the creation is completed, should confirm it on the server and stop being in progress', async () => {
    const { service, engine } = await trial();
    const reservation = await service.reserve('summary');

    reservation?.complete();
    await Promise.resolve();

    expect(engine.api.complete).toHaveBeenCalledWith('id', 'res-1');
    expect(service.state().daily).toEqual({
      limit: 1,
      used: 1,
      byFeature: { ...NO_USE, summary: 1 },
      inProgress: false,
    });
  });

  it('when the creation is released, should return it to the day on the server and in the state', async () => {
    const { service, engine } = await trial();
    const reservation = await service.reserve('summary');

    reservation?.release();
    await Promise.resolve();

    expect(engine.api.release).toHaveBeenCalledWith('id', 'res-1');
    expect(service.state().daily).toEqual(DAILY);
  });

  it('when a reservation is closed twice, should tell the server only once', async () => {
    const { service, engine } = await trial();
    const reservation = await service.reserve('summary');

    reservation?.release();
    reservation?.complete();
    await Promise.resolve();

    expect(engine.api.release).toHaveBeenCalledTimes(1);
    expect(engine.api.complete).not.toHaveBeenCalled();
  });

  it('when another creation starts while one is open, should refuse it without asking the server', async () => {
    const { service, engine } = await trial();

    await service.reserve('summary');

    await expect(service.reserve('mindmap')).rejects.toBeInstanceOf(JobInProgressError);
    expect(engine.api.reserve).toHaveBeenCalledTimes(1);
  });

  it('when the first creation was closed, should allow starting another one', async () => {
    const { service } = await trial();

    (await service.reserve('summary'))?.release();
    await Promise.resolve();

    await expect(service.reserve('summary')).resolves.not.toBeNull();
  });

  it('when the server says the day is used, should let the error through and not open anything', async () => {
    const { service, engine } = await trial();

    jest.mocked(engine.api.reserve).mockRejectedValue(new QuotaExceededError());

    await expect(service.reserve('summary')).rejects.toBeInstanceOf(QuotaExceededError);
    expect(service.state().daily).toEqual(DAILY);
  });

  it('when on Pro, should not call the server and give no reservation', async () => {
    const { service, store, engine, signedMe } = setup();

    store.refreshTokenValue = 'saved';
    jest.mocked(engine.api.me).mockResolvedValue({
      signed: signedMe({ plan: 'pro', proValidUntil: NOW_S + DAY_S }),
      serverTime: NOW_S,
      daily: null,
      cancelsAtPeriodEnd: false,
      withdrawalUntil: null,
    });
    await service.refresh();

    await expect(service.reserve('summary')).resolves.toBeNull();
    expect(engine.api.reserve).not.toHaveBeenCalled();
  });

  it('when the access token is still valid, should reuse it instead of asking Firebase again', async () => {
    const { service, engine } = await trial();

    (await service.reserve('summary'))?.release();
    await Promise.resolve();
    await service.reserve('mindmap');

    expect(engine.tokens.refresh).toHaveBeenCalledTimes(1);
  });

  it('when the server rejects the token once, should get a new one and try again', async () => {
    const { service, engine } = await trial();

    jest
      .mocked(engine.api.reserve)
      .mockRejectedValueOnce(new SessionRejectedError())
      .mockResolvedValueOnce('res-2');

    await expect(service.reserve('summary')).resolves.not.toBeNull();
    expect(engine.tokens.refresh).toHaveBeenCalledTimes(2);
  });

  it('when there is no internet, should fail as unreachable', async () => {
    const { service, engine } = await trial();

    jest.mocked(engine.api.reserve).mockRejectedValue(new ServerUnreachableError());

    await expect(service.reserve('summary')).rejects.toBeInstanceOf(ServerUnreachableError);
  });

  it('when the release cannot reach the server, should keep it on disk and send it on the next confirmation', async () => {
    const { service, store, engine } = await trial();
    const reservation = await service.reserve('summary');

    jest.mocked(engine.api.release).mockRejectedValueOnce(new ServerUnreachableError());
    reservation?.release();
    await new Promise((resolve) => setImmediate(resolve));

    expect(store.pending).toEqual([{ reservation: 'res-1', refund: true }]);

    await service.refresh();
    await new Promise((resolve) => setImmediate(resolve));

    expect(engine.api.release).toHaveBeenCalledTimes(2);
    expect(store.pending).toEqual([]);
  });
});

describe('AccountService checkout and portal', () => {
  it.each([
    ['openCheckout', 'checkoutUrl'],
    ['openPortal', 'portalUrl'],
  ] as const)(
    'when %s runs, should open the address the server gave in the browser',
    async (method, api) => {
      const { service, store, engine, openExternal } = setup();

      store.refreshTokenValue = 'saved';
      jest.mocked(engine.api[api]).mockResolvedValue('https://checkout.stripe.com/x');
      await service[method]();

      expect(engine.api[api]).toHaveBeenCalledWith('id');
      expect(openExternal).toHaveBeenCalledWith('https://checkout.stripe.com/x');
    },
  );
});

describe('AccountService.openSubscriptions', () => {
  it('when asked, should open the subscriptions page of the site in the browser', async () => {
    const { service, openExternal } = setup();

    await service.openSubscriptions();

    expect(openExternal).toHaveBeenCalledWith('https://homelab.test/assinaturas/');
  });
});

describe('AccountService profile', () => {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

  it('when the access token carries the name and photo, should show and keep them', async () => {
    const { service, store, engine } = setup();

    store.refreshTokenValue = 'saved';
    jest.mocked(engine.tokens.refresh).mockResolvedValue({
      idToken: `${part({})}.${part({ name: 'Ana Souza', picture: 'https://foto.test/a.jpg' })}.x`,
      refreshToken: 'rotated',
    });
    await service.refresh();

    expect(service.state()).toMatchObject({
      name: 'Ana Souza',
      photoUrl: 'https://foto.test/a.jpg',
    });
    expect(store.profileValue).toEqual({ name: 'Ana Souza', photoUrl: 'https://foto.test/a.jpg' });
  });

  it('when the server stops answering, should keep showing the saved name and photo', async () => {
    const { service, store, engine } = setup();

    store.refreshTokenValue = 'saved';
    store.profileValue = { name: 'Ana Souza', photoUrl: 'https://foto.test/a.jpg' };
    await service.refresh();
    jest.mocked(engine.api.me).mockRejectedValue(new ServerUnreachableError());
    await service.refresh();

    expect(service.state()).toMatchObject({
      offline: true,
      name: 'Ana Souza',
      photoUrl: 'https://foto.test/a.jpg',
    });
  });

  it('when a creation of one feature is released, should give back only that feature', async () => {
    const context = setup();

    context.store.refreshTokenValue = 'saved';
    jest.mocked(context.engine.api.me).mockResolvedValue({
      signed: context.signedMe(),
      serverTime: NOW_S,
      daily: DAILY,
      cancelsAtPeriodEnd: false,
      withdrawalUntil: null,
    });
    await context.service.refresh();

    (await context.service.reserve('summary'))?.complete();
    await Promise.resolve();
    (await context.service.reserve('mindmap'))?.release();
    await Promise.resolve();

    expect(context.service.state().daily?.byFeature).toEqual({ ...NO_USE, summary: 1 });
  });
});
