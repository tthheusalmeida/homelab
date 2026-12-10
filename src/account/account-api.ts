import {
  ACCOUNT_FEATURES,
  type AccountDaily,
  type AccountFeature,
} from '../shared/contracts/account';

import {
  InvalidResponseError,
  JobInProgressError,
  PaymentUnavailableError,
  PlanRequiredError,
  QuotaExceededError,
  ServerUnreachableError,
  SessionRejectedError,
} from './account-errors';
import { callServer, readJson, type HttpFetch, type HttpResponse } from './http';

export interface MeResponse {
  /** Plano assinado pelo servidor (a única parte em que o app confia). */
  signed: string;
  /** Hora do servidor, em segundos desde 1970. */
  serverTime: number;
  /** Criações de hoje (só para mostrar; quem limita é o `/api/usage`). */
  daily: AccountDaily | null;
  /** O Pro termina no fim do período (só para mostrar). */
  cancelsAtPeriodEnd: boolean;
  /** Fim do prazo de arrependimento, em segundos desde 1970 (só para mostrar). */
  withdrawalUntil: number | null;
}

function readDaily(value: unknown): AccountDaily | null {
  const daily = value as {
    limit?: unknown;
    used?: unknown;
    byFeature?: Record<string, unknown> | null;
    inProgress?: unknown;
  } | null;

  if (
    typeof daily?.used !== 'number' ||
    (daily.limit !== null && typeof daily.limit !== 'number') ||
    typeof daily.inProgress !== 'boolean'
  ) {
    return null;
  }

  const byFeature = Object.fromEntries(
    ACCOUNT_FEATURES.map((feature) => {
      const count = daily.byFeature?.[feature];

      return [feature, typeof count === 'number' ? count : 0];
    }),
  ) as AccountDaily['byFeature'];

  return { limit: daily.limit, used: daily.used, byFeature, inProgress: daily.inProgress };
}

/** Chamadas à API do site. Só a parte assinada de `/me` vale como plano. */
export class AccountApi {
  constructor(
    private readonly apiUrl: string,
    private readonly fetchFn: HttpFetch,
  ) {}

  async me(idToken: string): Promise<MeResponse> {
    const response = await this.call('GET', '/me', idToken);

    if (response.status === 403) {
      throw new SessionRejectedError();
    }

    this.rejectIfUnauthorized(response);

    if (response.status !== 200) {
      throw new ServerUnreachableError(response.status);
    }

    const body = (await readJson(response)) as Record<string, unknown> | null;

    if (typeof body?.signed !== 'string' || typeof body.serverTime !== 'number') {
      throw new InvalidResponseError();
    }

    return {
      signed: body.signed,
      serverTime: body.serverTime,
      daily: readDaily(body.daily),
      cancelsAtPeriodEnd: body.cancelsAtPeriodEnd === true,
      withdrawalUntil: typeof body.withdrawalUntil === 'number' ? body.withdrawalUntil : null,
    };
  }

  /**
   * Reserva 1 criação do dia no servidor (o limite do teste só vale se for contado lá) e devolve o
   * código da reserva, que depois é confirmado (`complete`) ou devolvido (`release`). 429 = cota do
   * dia acabou; 409 = já há uma criação em andamento; 403 = plano vencido ou Termos/idade pendentes.
   */
  async reserve(idToken: string, feature: AccountFeature): Promise<string> {
    const response = await this.call('POST', '/usage', idToken, { feature });

    if (response.status === 200) {
      const body = (await readJson(response)) as { reservation?: unknown } | null;

      if (typeof body?.reservation !== 'string' || !body.reservation) {
        throw new InvalidResponseError();
      }

      return body.reservation;
    }

    if (response.status === 429) {
      throw new QuotaExceededError();
    }

    if (response.status === 409) {
      throw new JobInProgressError();
    }

    if (response.status === 403) {
      throw new PlanRequiredError(await this.errorCode(response));
    }

    this.rejectIfUnauthorized(response);
    throw new ServerUnreachableError(response.status);
  }

  /** O pipeline terminou: a criação fica contada no dia. */
  complete(idToken: string, reservation: string): Promise<void> {
    return this.close('/usage/complete', idToken, reservation);
  }

  /** O pipeline falhou ou foi cancelado: o servidor devolve a criação ao dia. */
  release(idToken: string, reservation: string): Promise<void> {
    return this.close('/usage/release', idToken, reservation);
  }

  /** Endereço do pagamento (Stripe). Preço e usuário são decididos no servidor. */
  checkoutUrl(idToken: string): Promise<string> {
    return this.stripeUrl('/checkout', idToken);
  }

  /** Endereço do portal do Stripe (cartão, faturas, cancelar). */
  portalUrl(idToken: string): Promise<string> {
    return this.stripeUrl('/portal', idToken);
  }

  private async close(path: string, idToken: string, reservation: string): Promise<void> {
    const response = await this.call('POST', path, idToken, { reservation });

    this.rejectIfUnauthorized(response);

    if (response.status !== 200) {
      throw new ServerUnreachableError(response.status);
    }
  }

  private async stripeUrl(path: string, idToken: string): Promise<string> {
    const response = await this.call('POST', path, idToken);

    if (response.status === 403 || response.status === 404 || response.status === 409) {
      throw new PlanRequiredError(await this.errorCode(response));
    }

    this.rejectIfUnauthorized(response);

    if (response.status !== 200) {
      throw new PaymentUnavailableError(response.status);
    }

    const body = (await readJson(response)) as { url?: unknown } | null;

    if (typeof body?.url !== 'string' || !body.url.startsWith('https://')) {
      throw new InvalidResponseError();
    }

    return body.url;
  }

  private call(
    method: string,
    path: string,
    idToken: string,
    body?: object,
  ): Promise<HttpResponse> {
    return callServer(this.fetchFn, `${this.apiUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${idToken}`,
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  }

  private rejectIfUnauthorized(response: HttpResponse): void {
    if (response.status === 401) {
      throw new SessionRejectedError();
    }
  }

  private async errorCode(response: HttpResponse): Promise<string | null> {
    const body = (await readJson(response)) as { error?: unknown } | null;

    return typeof body?.error === 'string' ? body.error : null;
  }
}
