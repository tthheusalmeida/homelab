import { IpcChannels } from '../shared/channels';
import type { AccountFeature, AccountState } from '../shared/contracts/account';
import { IpcError, IpcErrorCode } from '../shared/errors';
import type { GuardTicket, RouteOutcome } from '../ipc/ipc-guard';

import {
  JobInProgressError,
  PaymentUnavailableError,
  PlanRequiredError,
  QuotaExceededError,
  ServerUnreachableError,
  SessionRejectedError,
} from './account-errors';

export const AccessMessages = {
  accountRequired: 'Entre na sua conta para continuar.',
  needsInternet: 'Sem internet para confirmar o seu uso de hoje. Conecte-se e tente de novo.',
  trialOnlyPro: 'Este recurso faz parte do plano Pro.',
  booksOnlyPro: 'Livros fazem parte do plano Pro.',
  chatOnlyPro: 'O chat com IA faz parte do plano Pro.',
  expired: 'O seu teste grátis acabou. Assine o Pro para continuar criando.',
  termsRequired: 'Aceite os Termos de Uso no site para continuar.',
  /** `what` é o artigo e o nome da criação ("um mapa mental"). */
  quotaExceeded: (what: string) => `Você já criou ${what} hoje. Assine o Pro ou espere até amanhã.`,
  quotaExceededAny: 'Você já fez esta criação hoje. Assine o Pro ou espere até amanhã.',
  jobInProgress: 'Já há uma criação em andamento. Termine uma antes de começar outra.',
  paymentUnavailable: 'Não foi possível abrir o pagamento agora. Tente de novo em instantes.',
  paymentNeedsInternet: 'Sem conexão com o servidor. Confira a internet e tente de novo.',
} as const;

/** Como a criação aparece na mensagem de "já fez hoje". */
const FEATURE_PHRASES: Readonly<Record<AccountFeature, string>> = {
  summary: 'um resumo',
  infographic: 'um infográfico',
  mindmap: 'um mapa mental',
  videoTranscription: 'uma transcrição de vídeo',
  videoSummary: 'um resumo de vídeo',
};

/** Mensagem de cada permissão que falta no plano (o resto cai em `trialOnlyPro`). */
const PERMISSION_MESSAGES: Readonly<Record<string, string>> = {
  'books.access': AccessMessages.booksOnlyPro,
  'ai.chat': AccessMessages.chatOnlyPro,
};

/** Canais que qualquer conta logada usa, mesmo sem o recurso (ex.: a prévia dos livros da tela bloqueada). */
const PLAN_FREE_CHANNELS = new Set<string>([IpcChannels.library.books.preview]);

/**
 * Canais que funcionam mesmo sem acesso: a própria conta, o básico do app (versão, reiniciar), a
 * atualização do app e o tema. O resto só responde com conta válida.
 */
const OPEN_PREFIXES = ['account:', 'app:', 'updates:'];
const OPEN_CHANNELS = new Set(['appearance:get']);

/** O que um canal exige do plano: uma permissão do servidor e, no teste, 1 criação do dia. */
interface PlanRule {
  permission?: string;
  feature?: AccountFeature;
  /** Retoma um job que falhou: o recurso vem do tipo do job (`payload.id`). Também reserva a criação. */
  resumesJob?: true;
  /** A rota devolve um job que roda depois dela: a reserva só fecha quando o job termina. */
  startsJob?: true;
}

const CHANNEL_RULES: Readonly<Record<string, PlanRule>> = {
  [IpcChannels.jobs.createPdfToSummary]: {
    permission: 'summary.create',
    feature: 'summary',
    startsJob: true,
  },
  [IpcChannels.jobs.createVideoToTranscript]: {
    permission: 'video.transcribe',
    feature: 'videoTranscription',
    startsJob: true,
  },
  [IpcChannels.jobs.createVideoToSummary]: {
    permission: 'video.summarize',
    feature: 'videoSummary',
    startsJob: true,
  },
  [IpcChannels.library.mindMap.generate]: { permission: 'mindmap.create', feature: 'mindmap' },
  [IpcChannels.library.infographic.generate]: {
    permission: 'infographic.create',
    feature: 'infographic',
  },
  [IpcChannels.chat.send]: { permission: 'ai.chat' },
  // Tentar de novo um job que falhou reserva a criação outra vez (a falha devolveu a anterior).
  [IpcChannels.jobs.retry]: { resumesJob: true, startsJob: true },
};

/** Todos os canais de livros pedem a permissão `books.access` (só no Pro). */
const PREFIX_RULES: ReadonlyArray<readonly [string, PlanRule]> = [
  ['library:books:', { permission: 'books.access' }],
];

/** Texto de cada recusa do servidor que não é falha de rede (`error` da resposta). */
const PLAN_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  terms_required: AccessMessages.termsRequired,
  age_required: AccessMessages.termsRequired,
  already_pro: 'Você já é Pro.',
  no_subscription: 'Você ainda não tem uma assinatura.',
  plan_expired: AccessMessages.expired,
};

/** Traduz a falha de uma chamada ao servidor no erro do IPC que a tela entende. */
export function toAccountIpcError(
  error: unknown,
  feature?: AccountFeature,
  context: 'usage' | 'payment' = 'usage',
): unknown {
  if (error instanceof PaymentUnavailableError) {
    return new IpcError(IpcErrorCode.INTERNAL, AccessMessages.paymentUnavailable);
  }

  if (error instanceof JobInProgressError) {
    return new IpcError(IpcErrorCode.JOB_IN_PROGRESS, AccessMessages.jobInProgress);
  }

  if (error instanceof QuotaExceededError) {
    return new IpcError(
      IpcErrorCode.QUOTA_EXCEEDED,
      feature
        ? AccessMessages.quotaExceeded(FEATURE_PHRASES[feature])
        : AccessMessages.quotaExceededAny,
    );
  }

  if (error instanceof PlanRequiredError) {
    return new IpcError(
      IpcErrorCode.PLAN_REQUIRED,
      PLAN_ERROR_MESSAGES[error.code ?? ''] ?? AccessMessages.expired,
    );
  }

  if (error instanceof SessionRejectedError) {
    return new IpcError(IpcErrorCode.ACCOUNT_REQUIRED, AccessMessages.accountRequired);
  }

  if (error instanceof ServerUnreachableError) {
    return new IpcError(
      IpcErrorCode.ACCOUNT_REQUIRED,
      context === 'payment' ? AccessMessages.paymentNeedsInternet : AccessMessages.needsInternet,
    );
  }

  return error;
}

/** Reserva de uma criação do dia (ver `AccountService.reserve`). */
export interface AccessReservation {
  complete(): void;
  release(): void;
}

/** O que o `AccessPolicy` precisa da conta (fatia do `AccountService`). */
export interface AccessAccount {
  state(): Pick<AccountState, 'access' | 'plan' | 'permissions'>;
  reserve(feature: AccountFeature): Promise<AccessReservation | null>;
}

/** O que o `AccessPolicy` precisa dos jobs: de que recurso é um job e quando ele termina. */
export interface AccessJobs {
  /** Recurso do job (para tentar de novo); `null` se o job não existe. */
  featureOf(jobId: string): AccountFeature | null;
  /** Chama `onEnd(true)` quando o job conclui e `onEnd(false)` quando falha, é cancelado ou some. */
  watch(jobId: string, onEnd: (completed: boolean) => void): void;
}

/**
 * A barreira de verdade fica no main: mesmo que alguém mexa na tela, os canais respondem
 * `ACCOUNT_REQUIRED` enquanto a conta está bloqueada, `PLAN_REQUIRED` quando o plano não inclui o
 * recurso, `QUOTA_EXCEEDED` quando a criação do dia do teste já foi feita e `JOB_IN_PROGRESS` quando
 * já há uma em andamento (contado no servidor). A criação é uma **reserva**: confirmada quando o
 * pipeline termina e devolvida se ele falha ou é cancelado, para tentar de novo no mesmo dia.
 */
export class AccessPolicy {
  private jobs: AccessJobs | undefined;

  constructor(private readonly account: AccessAccount) {}

  /** Liga os jobs depois de criados (a conta sobe antes do back). */
  attachJobs(jobs: AccessJobs): void {
    this.jobs = jobs;
  }

  /**
   * Lança o erro do IPC se o canal não pode ser usado agora. Nos canais de criação do teste reserva
   * a criação do dia e devolve o `GuardTicket` que a fecha quando a rota (ou o job) termina.
   */
  async check(channel: string, payload?: unknown): Promise<GuardTicket | undefined> {
    const { access, plan, permissions } = this.account.state();

    if (access === 'locked') {
      if (this.isOpen(channel)) {
        return undefined;
      }

      throw new IpcError(IpcErrorCode.ACCOUNT_REQUIRED, AccessMessages.accountRequired);
    }

    const rule = PLAN_FREE_CHANNELS.has(channel) ? undefined : this.ruleFor(channel);

    if (!rule) {
      return undefined;
    }

    if (plan === 'expired') {
      throw new IpcError(IpcErrorCode.PLAN_REQUIRED, AccessMessages.expired);
    }

    if (rule.permission && !this.allows(permissions, rule.permission)) {
      throw new IpcError(
        IpcErrorCode.PLAN_REQUIRED,
        PERMISSION_MESSAGES[rule.permission] ?? AccessMessages.trialOnlyPro,
      );
    }

    const feature = rule.resumesJob ? this.featureOfJob(payload) : rule.feature;

    return feature ? this.reserve(feature, rule, payload) : undefined;
  }

  private featureOfJob(payload: unknown): AccountFeature | null {
    const id = (payload as { id?: unknown } | null)?.id;

    return typeof id === 'string' ? (this.jobs?.featureOf(id) ?? null) : null;
  }

  private async reserve(
    feature: AccountFeature,
    rule: PlanRule,
    payload: unknown,
  ): Promise<GuardTicket | undefined> {
    let reservation: AccessReservation | null;

    try {
      reservation = await this.account.reserve(feature);
    } catch (error) {
      throw toAccountIpcError(error, feature);
    }

    if (!reservation) {
      return undefined;
    }

    return { settle: (outcome) => this.settle(reservation, rule, payload, outcome) };
  }

  /** A rota terminou: sem job, fecha já; com job, fecha quando o job terminar. */
  private settle(
    reservation: AccessReservation,
    rule: PlanRule,
    payload: unknown,
    outcome: RouteOutcome,
  ): void {
    const close = (completed: boolean): void =>
      completed ? reservation.complete() : reservation.release();

    if (!outcome.ok || !rule.startsJob) {
      close(outcome.ok);

      return;
    }

    const jobId = this.startedJobId(rule, payload, outcome.data);

    if (!jobId || !this.jobs) {
      close(false);

      return;
    }

    this.jobs.watch(jobId, close);
  }

  private startedJobId(rule: PlanRule, payload: unknown, data: unknown): string | null {
    const id = (rule.resumesJob ? payload : data) as { id?: unknown } | null;

    return typeof id?.id === 'string' ? id.id : null;
  }

  private allows(permissions: readonly string[], permission: string): boolean {
    return permissions.includes('*') || permissions.includes(permission);
  }

  private ruleFor(channel: string): PlanRule | undefined {
    return (
      CHANNEL_RULES[channel] ?? PREFIX_RULES.find(([prefix]) => channel.startsWith(prefix))?.[1]
    );
  }

  private isOpen(channel: string): boolean {
    return OPEN_CHANNELS.has(channel) || OPEN_PREFIXES.some((prefix) => channel.startsWith(prefix));
  }
}
