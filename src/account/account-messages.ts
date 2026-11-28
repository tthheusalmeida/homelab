/** Campos de texto do arquivo de configuração da conta. */
export type AccountConfigText = Record<
  'siteUrl' | 'apiUrl' | 'firebaseApiKey' | 'signingPublicKey',
  string
>;

/** Mensagens da conta mostradas ao usuário (em português). */
export const AccountMessages = {
  sessionExpired: 'Sua sessão expirou. Entre de novo para continuar.',
  serverUnreachable: 'Não foi possível falar com o servidor. Confira sua internet e tente de novo.',
  invalidResponse: 'O servidor respondeu algo que o app não reconhece. Tente de novo em instantes.',
  loginTimeout: 'O login demorou demais. Tente de novo.',
  loginFailed: 'Não foi possível concluir o login. Tente de novo.',
  notConfigured: 'O login ainda não está configurado nesta instalação.',
  clockChanged:
    'O relógio do computador foi alterado. Conecte-se à internet para confirmar seu plano.',
} as const;
