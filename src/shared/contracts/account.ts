/** Plano da conta, como o servidor o calcula (`trial`, `pro` ou `expired`). */
export type AccountPlan = 'trial' | 'pro' | 'expired';

/**
 * O que o app libera agora. `full`: tudo do plano. `readonly`: só o que o usuário já criou (plano
 * vencido). `locked`: nada além da tela de login/conexão (`lockReason` diz por quê).
 */
export type AccountAccess = 'full' | 'readonly' | 'locked';

/** O que o servidor limita por dia no teste grátis (mesmos nomes de `/api/usage`), na ordem em que o app os mostra. */
export const ACCOUNT_FEATURES = [
  'summary',
  'infographic',
  'mindmap',
  'videoTranscription',
  'videoSummary',
] as const;

export type AccountFeature = (typeof ACCOUNT_FEATURES)[number];

/**
 * Criações de hoje. `limit` vale para **cada** recurso (no teste, 1 de cada por dia) e `byFeature` diz quantas
 * já foram feitas de cada um; `limit` `null` = sem limite (Pro). `used` é o total do dia.
 */
export interface AccountDaily {
  limit: number | null;
  used: number;
  byFeature: Record<AccountFeature, number>;
  /** Há uma criação em andamento (o teste só roda uma de cada vez). */
  inProgress: boolean;
}

/** `terms-required`: Termos novos ou idade ainda não confirmados; o aceite é feito no site. */
export type AccountLockReason =
  'signed-out' | 'needs-internet' | 'not-configured' | 'terms-required';

export interface AccountState {
  access: AccountAccess;
  lockReason: AccountLockReason | null;
  email: string | null;
  /** Nome da conta Google (para mostrar); `null` se o login não trouxe. */
  name: string | null;
  /** Endereço (https) da foto da conta Google; `null` se não há. */
  photoUrl: string | null;
  plan: AccountPlan | null;
  /** Fim do teste grátis (ms desde 1970); `null` sem conta. */
  trialEndsAt: number | null;
  /** Até quando o Pro vale (ms), com a tolerância de pagamento; `null` se não é Pro. */
  proValidUntil: number | null;
  /** O Pro termina no fim do período já pago (cancelado, mas ainda ativo). */
  cancelsAtPeriodEnd: boolean;
  /** Até quando dá para desistir da compra, com reembolso (ms); `null` se não pode. Só informativo. */
  withdrawalUntil: number | null;
  /** Uso de hoje, como o servidor contou; `null` sem confirmação recente. Só informativo. */
  daily: AccountDaily | null;
  /** Permissões do plano (ex.: `summary.create`); vazio sem acesso. */
  permissions: string[];
  /** Até quando a última confirmação do servidor vale sem internet (ms); `null` sem conta. */
  validUntil: number | null;
  /** O estado vem da última confirmação guardada, porque o servidor não respondeu agora. */
  offline: boolean;
  /** Há um login em andamento no navegador. */
  signingIn: boolean;
  /** Mensagem em português do último problema (login recusado, servidor fora do ar). */
  error: string | null;
}
