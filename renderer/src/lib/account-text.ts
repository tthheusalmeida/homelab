import type { AccountFeature, AccountState } from '#shared/contracts/account';

import { formatDate } from './format';

const DAY_MS = 86_400_000;
/** A faixa avisa que o teste está acabando a partir deste número de dias restantes. */
export const TRIAL_WARNING_DAYS = 2;

export const AccountStrings = {
  sectionTitle: 'Conta',
  email: 'Conta Google',
  plan: 'Plano',
  validity: 'Vale até',
  loading: 'Carregando',
  loadError: 'Não foi possível carregar a sua conta',
  today: 'Criações de hoje',
  todayHint: 'Contado no servidor; volta a zero à meia-noite de Brasília.',
  inProgress: 'Há uma criação em andamento.',
  profile: 'Perfil',
  dialogTitle: 'Minha conta',
  dialogDescription: 'Seus dados, o plano e o que você já criou hoje.',
  openAccount: 'Abrir a minha conta',
  signOut: 'Sair da conta',
  refresh: 'Atualizar plano',
  refreshFailed: 'Não foi possível atualizar o plano agora.',
  subscribe: 'Assinar o Pro',
  manage: 'Gerenciar assinatura',
  manageHint: 'Trocar cartão, ver faturas ou cancelar, no portal do meio de pagamento.',
  withdrawal: 'Desistir da compra',
  withdrawalHint: (until: string) =>
    `Você pode desistir da compra, sem justificar e com reembolso integral, até ${until}. Fica na área de assinaturas do site.`,
  trialHint:
    'No teste grátis dá para fazer 1 criação por dia de cada tipo (resumo, infográfico, mapa mental, transcrição e resumo de vídeo), uma de cada vez. Se ela falhar, você tenta de novo no mesmo dia. O Pro não tem limite e libera livros e o chat com IA.',
  expiredHint:
    'O seu teste grátis acabou. Dá para ver o que você já criou, mas não gerar nada novo.',
  offlineTitle: 'Sem conexão',
  offlineBanner: (until: string) => `Usando a última confirmação do plano, válida até ${until}.`,
  trialEnding: (days: number) =>
    days <= 1 ? 'O seu teste grátis acaba hoje.' : `O seu teste grátis acaba em ${days} dias.`,
  expiredBanner: 'O seu teste grátis acabou.',
  expiredBannerHint: 'Você só vê o que já criou.',
  seePlan: 'Ver plano',
  reconnect: 'Tentar reconectar',
  offlineHint:
    'Sem conexão com o servidor: o app está usando a última confirmação do plano. Assim que a internet voltar, tente reconectar.',
  openFailed: 'Não foi possível abrir o navegador.',
} as const;

export function planName(state: Pick<AccountState, 'plan'>): string {
  switch (state.plan) {
    case 'pro':
      return 'Pro';
    case 'trial':
      return 'Teste grátis';
    case 'expired':
      return 'Teste encerrado';
    default:
      return '—';
  }
}

/** Dias que faltam para o teste acabar (arredondado para cima); `null` fora do teste. */
export function trialDaysLeft(
  state: Pick<AccountState, 'plan' | 'trialEndsAt'>,
  now: number,
): number | null {
  if (state.plan !== 'trial' || state.trialEndsAt === null) {
    return null;
  }

  return Math.max(0, Math.ceil((state.trialEndsAt - now) / DAY_MS));
}

/** "Teste até 06/12/2026", "Pro até …" ou "Cancelada: vale até …"; vazio sem data. */
export function validityText(
  state: Pick<AccountState, 'plan' | 'trialEndsAt' | 'proValidUntil' | 'cancelsAtPeriodEnd'>,
): string | null {
  if (state.plan === 'trial' && state.trialEndsAt !== null) {
    return formatDate(new Date(state.trialEndsAt));
  }

  if (state.plan === 'pro' && state.proValidUntil !== null) {
    return state.cancelsAtPeriodEnd
      ? `Cancelada: vale até ${formatDate(new Date(state.proValidUntil))}`
      : formatDate(new Date(state.proValidUntil));
  }

  return null;
}

/** Nome de cada criação que o plano limita, como o usuário a conhece. */
export const FEATURE_LABELS: Record<AccountFeature, string> = {
  summary: 'Resumo de PDF',
  infographic: 'Infográfico',
  mindmap: 'Mapa mental',
  videoTranscription: 'Transcrição de vídeo',
  videoSummary: 'Resumo de vídeo',
};

/** "1 de 1", "0 de 1" ou "3 (sem limite)": o que já foi criado hoje de um tipo e o limite dele. */
export function usageText(used: number, limit: number | null): string {
  return limit === null ? `${used} (sem limite)` : `${used} de ${limit}`;
}

/** Iniciais do nome (primeira e última palavra) ou a primeira letra do e-mail, para o avatar sem foto. */
export function initialsOf(name: string | null, email: string | null): string {
  const words = (name ?? '').split(/\s+/).filter(Boolean);

  if (words.length === 0) {
    return (email?.trim()[0] ?? '?').toUpperCase();
  }

  const first = words[0]?.[0] ?? '';
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? '') : '';

  return (first + last).toUpperCase();
}

/** Parede de um recurso do Pro (`ProWall`): o botão é o mesmo em todo o app. */
export const ProWallStrings = {
  subscribe: 'Assinar o Pro',
  tag: 'Plano Pro',
} as const;

/** Tela de Livros num plano que não os inclui (teste grátis ou vencido). */
export const LockedBooksStrings = {
  description: 'Reúna páginas em ordem para ler como um livro e pesquisar dentro dele.',
  title: (count: number) =>
    count > 0 ? 'Os seus livros estão guardados' : 'Livros fazem parte do plano Pro',
  message: (count: number) =>
    count > 0
      ? `Encontramos ${count === 1 ? '1 livro salvo' : `${count} livros salvos`} neste computador, mas Livros é um recurso do plano Pro. Você não perde nada: as suas páginas continuam na biblioteca e os livros voltam assim que você assinar.`
      : 'Assine o Pro para reunir os seus resumos em livros, na ordem que quiser. Os seus resumos e páginas continuam disponíveis na biblioteca.',
  toLibrary: 'Ir para páginas',
  dialogMessage:
    'Livros fazem parte do plano Pro. Assine para reunir as suas páginas em livros; elas continuam na biblioteca.',
} as const;

/** Chat com IA num plano que não o inclui. */
export const LockedChatStrings = {
  description:
    'Converse com as suas páginas: a IA busca nos seus resumos e responde com as referências.',
  title: 'O chat com IA faz parte do plano Pro',
  message:
    'Converse com as suas páginas: o chat busca nos seus resumos e responde com as referências. Assine o Pro para liberar. Tudo o que você já criou continua na biblioteca.',
  toLibrary: 'Ir para páginas',
} as const;

/** Cartão de "Nova tarefa" travado: criação em andamento ou cota do dia usada (teste grátis). */
export const JobLockStrings = {
  inProgressTitle: 'Criação em andamento',
  inProgressHint: 'No teste grátis, uma de cada vez. Espere terminar para começar outra.',
  inProgressAction: 'Ver andamento',
  quotaTitle: 'Já criou hoje',
  quotaHint: 'Assine o Pro ou espere até amanhã.',
} as const;

/** O que o usuário vê depois de assinar o Pro. */
export const ProPlanStrings = {
  title: 'Você é Pro!',
  thanks: 'Obrigado por apoiar o HomeLab.',
  welcome: 'Plano Pro ativado! Obrigado por assinar o HomeLab.',
} as const;

/** Etiqueta do plano na modal da conta. */
export const PlanTagStrings = {
  trial: 'Teste grátis',
  pro: 'Plano Pro',
  expired: 'Teste encerrado',
} as const;
