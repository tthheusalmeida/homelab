/** Códigos de erro que atravessam o IPC. */
export const IpcErrorCode = {
  NOT_FOUND: 'NOT_FOUND',
  VALIDATION: 'VALIDATION',
  NOT_CONFIGURED: 'NOT_CONFIGURED',
  UNSUPPORTED_PLATFORM: 'UNSUPPORTED_PLATFORM',
  PROVIDER_FAILED: 'PROVIDER_FAILED',
  /** Falha ao gravar, copiar ou apagar arquivos do usuário (disco cheio, arquivo em uso, permissão). */
  PERSIST_FAILED: 'PERSIST_FAILED',
  /** A conta está bloqueada (sem login, sem internet para confirmar o plano). */
  ACCOUNT_REQUIRED: 'ACCOUNT_REQUIRED',
  /** O plano não inclui isto (teste acabou ou recurso só do Pro). */
  PLAN_REQUIRED: 'PLAN_REQUIRED',
  /** A cota do dia do teste grátis acabou. */
  QUOTA_EXCEEDED: 'QUOTA_EXCEEDED',
  /** O teste só roda uma criação de cada vez e já há uma em andamento. */
  JOB_IN_PROGRESS: 'JOB_IN_PROGRESS',
  INTERNAL: 'INTERNAL',
} as const;

export type IpcErrorCode = (typeof IpcErrorCode)[keyof typeof IpcErrorCode];

/** Mensagens padrão (usadas quando a exceção original não traz mensagem). */
export const IpcDefaultMessages: Record<IpcErrorCode, string> = {
  NOT_FOUND: 'Recurso não encontrado.',
  VALIDATION: 'Dados inválidos.',
  NOT_CONFIGURED: 'Configuração pendente.',
  UNSUPPORTED_PLATFORM: 'Plataforma não suportada.',
  PROVIDER_FAILED: 'Falha ao consultar o provider.',
  PERSIST_FAILED: 'Não foi possível gravar os arquivos.',
  ACCOUNT_REQUIRED: 'Entre na sua conta para continuar.',
  PLAN_REQUIRED: 'Este recurso não está disponível no seu plano.',
  QUOTA_EXCEEDED:
    'Você já usou este recurso hoje no teste grátis. Assine o Pro ou espere até amanhã.',
  JOB_IN_PROGRESS:
    'Já há uma criação em andamento. No teste grátis, termine uma antes de começar outra.',
  INTERNAL: 'Erro interno.',
};

export const IpcMessages = {
  channelNotAllowed: 'Canal IPC não permitido',
  eventNotAllowed: 'Evento IPC não permitido',
  channelNotDeclared: 'Canal IPC não declarado em IpcChannels',
  channelAlreadyRegistered: 'Canal IPC já registrado',
} as const;

/** Erro com código. Lançado por services/handlers e pelo cliente do renderer. */
export class IpcError extends Error {
  constructor(
    readonly code: IpcErrorCode,
    message?: string,
  ) {
    super(message?.trim() ? message : IpcDefaultMessages[code]);
    this.name = 'IpcError';
  }
}
