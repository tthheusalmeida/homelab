import type {
  AccountFeature,
  AccountLockReason,
  AccountDaily,
  AccountState,
} from '../shared/contracts/account';

import type { MeResponse } from './account-api';
import {
  InvalidResponseError,
  JobInProgressError,
  LoginCancelledError,
  LoginTimeoutError,
  ServerUnreachableError,
  SessionRejectedError,
} from './account-errors';
import { AccountMessages } from './account-messages';
import type { AccountStore, PendingSettlement } from './account-store';
import type { VerifiedEntitlement } from './entitlement-verifier';
import type { FirebaseTokens } from './firebase-token-client';
import { profileFromIdToken } from './id-token-profile';
import type { LoginAttempt, LoginStarter } from './loopback-login';

/** De quanto em quanto tempo o app confirma o plano no servidor enquanto está aberto. */
export const REVALIDATE_MS = 30 * 60_000;
/** Enquanto está bloqueado esperando a internet, tenta de novo neste intervalo. */
export const RETRY_LOCKED_MS = 60_000;
/** Quanto o relógio pode "voltar" sem ser tratado como adulteração. */
export const CLOCK_TOLERANCE_MS = 5 * 60_000;

const SECOND_MS = 1000;
/** O token de acesso do Firebase vale 1 h; renova antes para não usar um vencido. */
const ID_TOKEN_TTL_MS = 50 * 60_000;
const DEV_EMAIL = 'dev@local';
const DEV_PERMISSIONS = ['*'];

/** Reserva de uma criação do dia, a fechar quando o pipeline termina. */
export interface Reservation {
  /** Terminou: a criação fica contada. */
  complete(): void;
  /** Falhou ou foi cancelado: a criação volta ao dia. */
  release(): void;
}

/** Peças que falam com o mundo de fora (tudo injetado, para testar sem rede). */
export interface AccountEngine {
  tokens: { refresh(refreshToken: string): Promise<FirebaseTokens> };
  api: {
    me(idToken: string): Promise<MeResponse>;
    reserve(idToken: string, feature: AccountFeature): Promise<string>;
    complete(idToken: string, reservation: string): Promise<void>;
    release(idToken: string, reservation: string): Promise<void>;
    checkoutUrl(idToken: string): Promise<string>;
    portalUrl(idToken: string): Promise<string>;
  };
  verifier: { verify(token: string): VerifiedEntitlement | null };
  login: LoginStarter;
}

export interface AccountTimers {
  set(run: () => void, ms: number): unknown;
  clear(handle: unknown): void;
}

export interface AccountServiceOptions {
  /** `null`: login não configurado nesta instalação (o app fica bloqueado). */
  engine: AccountEngine | null;
  /** Só em desenvolvimento: libera tudo sem login. */
  bypass: boolean;
  store: Pick<
    AccountStore,
    | 'refreshToken'
    | 'saveRefreshToken'
    | 'signed'
    | 'saveSigned'
    | 'settlements'
    | 'saveSettlements'
    | 'profile'
    | 'saveProfile'
    | 'lastSeenMs'
    | 'markSeen'
    | 'clear'
  >;
  now: () => number;
  publish: (state: AccountState) => void;
  /** Abre um endereço no navegador do sistema (pagamento, portal). */
  openExternal?: (url: string) => void | Promise<void>;
  /** Endereço do site (`https://…`), para abrir a área de assinaturas. */
  siteUrl?: string;
  timers?: AccountTimers;
}

const EMPTY: AccountState = {
  access: 'locked',
  lockReason: 'signed-out',
  email: null,
  name: null,
  photoUrl: null,
  plan: null,
  trialEndsAt: null,
  proValidUntil: null,
  cancelsAtPeriodEnd: false,
  withdrawalUntil: null,
  daily: null,
  permissions: [],
  validUntil: null,
  offline: false,
  signingIn: false,
  error: null,
};

/** O que só o `/me` traz fora da parte assinada (informativo; quem decide é o servidor). */
interface Extras {
  daily: AccountDaily | null;
  cancelsAtPeriodEnd: boolean;
  withdrawalUntil: number | null;
}

const NO_EXTRAS: Extras = { daily: null, cancelsAtPeriodEnd: false, withdrawalUntil: null };

type CacheReading =
  { entitlement: VerifiedEntitlement } | { entitlement: null; clockChanged: boolean };

/**
 * Quem pode usar o app agora. O plano vem **só** da resposta assinada pelo servidor (conferida com a
 * chave pública): sem internet vale a última resposta ainda dentro da validade que o servidor deu
 * (1 dia no teste, até 30 no Pro); passou disso, o app bloqueia até confirmar de novo. Relógio que
 * volta atrás invalida a resposta guardada. O app decide a tela; quem barra de verdade é o
 * `AccessPolicy` nos canais do IPC.
 */
export class AccountService {
  private current: AccountState = EMPTY;
  private attempt: LoginAttempt | null = null;
  private inflight: Promise<AccountState> | null = null;
  private timer: unknown = null;
  /** Reservas de criação abertas neste computador (o teste só roda uma de cada vez). */
  /** Reservas abertas e o recurso de cada uma. */
  private readonly open = new Map<string, AccountFeature>();
  private idToken: { token: string; expiresAt: number } | null = null;
  /** O que só o `/me` traz (a parte não assinada) e vale enquanto a resposta assinada for a mesma. */
  private extras: Extras = NO_EXTRAS;

  constructor(private readonly options: AccountServiceOptions) {}

  state(): AccountState {
    return this.current;
  }

  /** Lê a sessão guardada e mostra o estado sem esperar a rede; a confirmação segue em segundo plano. */
  async start(): Promise<void> {
    const { engine, bypass } = this.options;

    if (bypass) {
      this.set({ ...EMPTY, ...this.devAccess() });
      return;
    }

    if (!engine) {
      this.set(this.locked('not-configured', AccountMessages.notConfigured));
      return;
    }

    if (!(await this.options.store.refreshToken())) {
      this.set(this.locked('signed-out'));
      return;
    }

    this.set(this.fromCache(false, null));
    void this.refresh();
  }

  stop(): void {
    this.disarm();
    this.attempt?.cancel();
  }

  /** Confirma o plano no servidor agora (junta chamadas simultâneas numa só). */
  refresh(): Promise<AccountState> {
    this.inflight ??= this.confirm().finally(() => {
      this.inflight = null;
    });

    return this.inflight;
  }

  /** Abre o login no navegador e espera o retorno. */
  async signIn(): Promise<AccountState> {
    const { engine, store } = this.options;

    if (!engine || this.current.signingIn) {
      return this.current;
    }

    this.set({ ...this.current, signingIn: true, error: null });

    try {
      this.attempt = await engine.login.begin();

      await store.saveRefreshToken(await this.attempt.done);
      this.attempt = null;
      await this.refresh();
      this.set({ ...this.current, signingIn: false });
    } catch (error) {
      this.attempt = null;
      this.set({ ...this.current, signingIn: false, error: this.loginError(error) });
    }

    return this.current;
  }

  cancelSignIn(): AccountState {
    this.attempt?.cancel();

    return this.current;
  }

  signOut(): AccountState {
    this.attempt?.cancel();
    this.idToken = null;
    this.extras = NO_EXTRAS;
    this.options.store.clear();
    this.set(this.locked('signed-out'));

    return this.current;
  }

  private async confirm(): Promise<AccountState> {
    const { engine, store } = this.options;

    if (!engine || !(await store.refreshToken())) {
      return this.current;
    }

    try {
      const me = await this.withIdToken((idToken) => engine.api.me(idToken));
      const entitlement = engine.verifier.verify(me.signed);

      if (!entitlement || entitlement.expiresAt <= entitlement.issuedAt) {
        throw new InvalidResponseError();
      }

      store.saveSigned(me.signed);
      store.markSeen(this.options.now());
      this.rememberProfile();
      this.extras = {
        daily: me.daily,
        cancelsAtPeriodEnd: me.cancelsAtPeriodEnd,
        withdrawalUntil: me.withdrawalUntil === null ? null : me.withdrawalUntil * SECOND_MS,
      };
      this.set(this.fromEntitlement(entitlement, false));
      void this.flushSettlements();
    } catch (error) {
      this.set(this.afterFailure(error));
    }

    return this.current;
  }

  /**
   * Reserva 1 criação do dia, no servidor. No teste (1 por dia, uma de cada vez) o servidor conta e
   * precisa de internet; no Pro não há limite e nada é pedido (devolve `null`). Lança
   * `QuotaExceededError` (429), `JobInProgressError` (409), `PlanRequiredError` (403) ou
   * `ServerUnreachableError` (sem internet). Quem recebe a reserva a **fecha**: `complete()` quando o
   * pipeline termina (a criação fica contada) ou `release()` se ele falha ou é cancelado (o usuário
   * tenta de novo no mesmo dia).
   */
  async reserve(feature: AccountFeature): Promise<Reservation | null> {
    const { engine } = this.options;

    if (this.options.bypass || this.current.plan === 'pro') {
      return null;
    }

    if (!engine) {
      throw new ServerUnreachableError();
    }

    if (this.open.size > 0) {
      throw new JobInProgressError();
    }

    const id = await this.withIdToken((idToken) => engine.api.reserve(idToken, feature));
    let closed = false;
    const close = (refund: boolean): void => {
      if (!closed) {
        closed = true;
        void this.settle({ reservation: id, refund });
      }
    };

    this.open.set(id, feature);
    this.showDaily((daily) => ({
      ...daily,
      used: daily.used + 1,
      byFeature: { ...daily.byFeature, [feature]: daily.byFeature[feature] + 1 },
      inProgress: true,
    }));

    return { complete: () => close(false), release: () => close(true) };
  }

  /** Fecha a reserva: anota no disco (para não perder se faltar internet) e avisa o servidor. */
  private async settle(settlement: PendingSettlement): Promise<void> {
    const { store } = this.options;

    const feature = this.open.get(settlement.reservation);

    this.open.delete(settlement.reservation);
    this.showDaily((daily) => ({
      ...daily,
      used: settlement.refund ? Math.max(0, daily.used - 1) : daily.used,
      byFeature:
        settlement.refund && feature
          ? { ...daily.byFeature, [feature]: Math.max(0, daily.byFeature[feature] - 1) }
          : daily.byFeature,
      inProgress: this.open.size > 0,
    }));
    store.saveSettlements([...store.settlements(), settlement]);
    await this.flushSettlements();
  }

  /** Manda ao servidor os fechamentos que ficaram pendentes (sem internet, sessão trocando…). */
  private async flushSettlements(): Promise<void> {
    const { engine, store } = this.options;
    const pending = store.settlements();

    if (!engine || pending.length === 0) {
      return;
    }

    try {
      for (const item of pending) {
        await this.withIdToken((idToken) =>
          item.refund
            ? engine.api.release(idToken, item.reservation)
            : engine.api.complete(idToken, item.reservation),
        );
        store.saveSettlements(
          store.settlements().filter(({ reservation }) => reservation !== item.reservation),
        );
      }
    } catch {
      // fica no disco; a próxima confirmação do plano tenta de novo (e o servidor expira a reserva em 2 h)
    }
  }

  /** Abre o pagamento do Pro no navegador. */
  async openCheckout(): Promise<void> {
    await this.openStripe((api, idToken) => api.checkoutUrl(idToken));
  }

  /** Abre a área de assinaturas do site (inclui desistir da compra em até 7 dias). */
  async openSubscriptions(): Promise<void> {
    const { siteUrl, openExternal } = this.options;

    if (!siteUrl || !openExternal) {
      throw new ServerUnreachableError();
    }

    await openExternal(`${siteUrl.replace(/\/+$/, '')}/assinaturas/`);
  }

  /** Abre o portal do Stripe (cartão, faturas, cancelar) no navegador. */
  async openPortal(): Promise<void> {
    await this.openStripe((api, idToken) => api.portalUrl(idToken));
  }

  private async openStripe(
    getUrl: (api: AccountEngine['api'], idToken: string) => Promise<string>,
  ): Promise<void> {
    const { engine, openExternal } = this.options;

    if (!engine || !openExternal) {
      throw new ServerUnreachableError();
    }

    const url = await this.withIdToken((idToken) => getUrl(engine.api, idToken));

    await openExternal(url);
  }

  /** Atualiza o contador mostrado, sem esperar a próxima confirmação. */
  private showDaily(update: (daily: AccountDaily) => AccountDaily): void {
    const daily = this.extras.daily;

    if (!daily) {
      return;
    }

    const next = update(daily);

    this.extras = { ...this.extras, daily: next };
    this.set({ ...this.current, daily: next });
  }

  /**
   * Roda uma chamada autenticada com o token de acesso (guardado por 50 min). Se o servidor recusar o
   * token, pede outro e tenta uma vez; recusando de novo, a sessão acabou.
   */
  private async withIdToken<T>(call: (idToken: string) => Promise<T>): Promise<T> {
    try {
      return await call(await this.accessToken());
    } catch (error) {
      if (!(error instanceof SessionRejectedError) || !this.idToken) {
        throw error;
      }

      this.idToken = null;

      return call(await this.accessToken());
    }
  }

  private async accessToken(): Promise<string> {
    const { engine, store, now } = this.options;

    if (this.idToken && this.idToken.expiresAt > now()) {
      return this.idToken.token;
    }

    const refreshToken = await store.refreshToken();

    if (!engine || !refreshToken) {
      throw new SessionRejectedError();
    }

    const tokens = await engine.tokens.refresh(refreshToken);

    await store.saveRefreshToken(tokens.refreshToken).catch(() => undefined);
    this.idToken = { token: tokens.idToken, expiresAt: now() + ID_TOKEN_TTL_MS };

    return tokens.idToken;
  }

  /** Guarda nome e foto lidos do token de acesso atual, para aparecerem também sem internet. */
  private rememberProfile(): void {
    const profile = profileFromIdToken(this.idToken?.token ?? '');

    if (profile.name || profile.photoUrl) {
      this.options.store.saveProfile(profile);
    }
  }

  private profile(): Pick<AccountState, 'name' | 'photoUrl'> {
    return this.options.store.profile() ?? { name: null, photoUrl: null };
  }

  private afterFailure(error: unknown): AccountState {
    if (error instanceof SessionRejectedError) {
      this.idToken = null;
      this.options.store.clear();

      return this.locked('signed-out', AccountMessages.sessionExpired);
    }

    const message =
      error instanceof InvalidResponseError
        ? AccountMessages.invalidResponse
        : error instanceof ServerUnreachableError
          ? AccountMessages.serverUnreachable
          : AccountMessages.loginFailed;

    return this.fromCache(true, message);
  }

  /** Estado a partir da última resposta guardada; sem resposta válida, bloqueia pedindo internet. */
  private fromCache(offline: boolean, failure: string | null): AccountState {
    const reading = this.readCache();

    if (reading.entitlement) {
      return this.fromEntitlement(reading.entitlement, offline);
    }

    return this.locked(
      'needs-internet',
      reading.clockChanged ? AccountMessages.clockChanged : failure,
    );
  }

  private readCache(): CacheReading {
    const { store, engine, now } = this.options;
    const current = now();

    if (current + CLOCK_TOLERANCE_MS < store.lastSeenMs()) {
      return { entitlement: null, clockChanged: true };
    }

    store.markSeen(current);

    const signed = store.signed();
    const entitlement = signed && engine ? engine.verifier.verify(signed) : null;

    return entitlement && entitlement.expiresAt * SECOND_MS > current
      ? { entitlement }
      : { entitlement: null, clockChanged: false };
  }

  private fromEntitlement(entitlement: VerifiedEntitlement, offline: boolean): AccountState {
    if (!entitlement.termsOk || !entitlement.ageOk) {
      return { ...this.locked('terms-required'), email: entitlement.email, ...this.profile() };
    }

    return {
      ...EMPTY,
      access: entitlement.plan === 'expired' ? 'readonly' : 'full',
      lockReason: null,
      email: entitlement.email,
      ...this.profile(),
      plan: entitlement.plan,
      trialEndsAt: entitlement.trialEndsAt * SECOND_MS,
      proValidUntil:
        entitlement.proValidUntil === null ? null : entitlement.proValidUntil * SECOND_MS,
      permissions: entitlement.permissions,
      cancelsAtPeriodEnd: this.extras.cancelsAtPeriodEnd,
      withdrawalUntil: this.extras.withdrawalUntil,
      daily: this.extras.daily,
      validUntil: entitlement.expiresAt * SECOND_MS,
      offline,
    };
  }

  private devAccess(): Partial<AccountState> {
    return {
      access: 'full',
      lockReason: null,
      email: DEV_EMAIL,
      plan: 'pro',
      permissions: DEV_PERMISSIONS,
    };
  }

  private locked(reason: AccountLockReason, error: string | null = null): AccountState {
    return { ...EMPTY, lockReason: reason, error };
  }

  private loginError(error: unknown): string | null {
    if (error instanceof LoginCancelledError) {
      return null;
    }

    return error instanceof LoginTimeoutError
      ? AccountMessages.loginTimeout
      : AccountMessages.loginFailed;
  }

  private set(next: AccountState): void {
    this.current = next;
    this.options.publish(next);
    this.arm(next);
  }

  /** Agenda a próxima confirmação: no ritmo normal, ou no fim da validade, o que vier antes. */
  private arm(state: AccountState): void {
    this.disarm();

    const { timers, engine, now } = this.options;

    if (!timers || !engine || state.lockReason === 'signed-out') {
      return;
    }

    const untilExpiry = state.validUntil === null ? REVALIDATE_MS : state.validUntil - now();
    // Sem conexão (bloqueado ou usando a última confirmação) tenta de novo logo, para o aviso sumir assim
    // que o servidor voltar; online, confirma no ritmo normal.
    const pace = state.access === 'locked' || state.offline ? RETRY_LOCKED_MS : REVALIDATE_MS;
    const delay =
      state.access === 'locked'
        ? RETRY_LOCKED_MS
        : Math.max(SECOND_MS, Math.min(pace, untilExpiry));

    this.timer = timers.set(() => void this.refresh(), delay);
  }

  private disarm(): void {
    if (this.timer !== null) {
      this.options.timers?.clear(this.timer);
      this.timer = null;
    }
  }
}
