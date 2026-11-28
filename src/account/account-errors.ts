/** O servidor (ou o Firebase) recusou a sessão: o usuário precisa entrar de novo. */
export class SessionRejectedError extends Error {
  constructor() {
    super('session rejected');
    this.name = 'SessionRejectedError';
  }
}

/** Sem rede, timeout ou servidor fora do ar: a sessão pode continuar válida. */
export class ServerUnreachableError extends Error {
  constructor(cause?: unknown) {
    super('server unreachable', { cause });
    this.name = 'ServerUnreachableError';
  }
}

/** O servidor está no ar, mas não conseguiu abrir o pagamento (erro do lado dele ou do Stripe). */
export class PaymentUnavailableError extends Error {
  constructor(readonly status?: number) {
    super('payment unavailable');
    this.name = 'PaymentUnavailableError';
  }
}

/** A resposta não tem o formato esperado ou a assinatura não confere. */
export class InvalidResponseError extends Error {
  constructor() {
    super('invalid response');
    this.name = 'InvalidResponseError';
  }
}

export class LoginCancelledError extends Error {
  constructor() {
    super('login cancelled');
    this.name = 'LoginCancelledError';
  }
}

export class LoginTimeoutError extends Error {
  constructor() {
    super('login timeout');
    this.name = 'LoginTimeoutError';
  }
}

/** A cota do dia do teste grátis acabou (429 do servidor). */
export class QuotaExceededError extends Error {
  constructor() {
    super('quota exceeded');
    this.name = 'QuotaExceededError';
  }
}

/** O servidor recusou por causa do plano (403/404/409); `code` é o `error` da resposta. */
export class PlanRequiredError extends Error {
  constructor(readonly code: string | null) {
    super(code ?? 'plan required');
    this.name = 'PlanRequiredError';
  }
}

/** O teste só roda uma criação de cada vez e já há uma em andamento (409 do servidor). */
export class JobInProgressError extends Error {
  constructor() {
    super('job in progress');
    this.name = 'JobInProgressError';
  }
}
