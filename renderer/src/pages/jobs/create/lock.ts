import type { AccountDaily, AccountFeature } from '#shared/contracts/account';

import { JobNameOptions } from '../types/job.types';

/** Por que um tipo de tarefa não pode começar agora: já há uma criação rodando ou a cota do dia dele acabou. */
export type JobTypeLock = 'in-progress' | 'quota';

/**
 * Qual criação do plano cada tipo de tarefa consome (a mesma regra do main, `FEATURE_BY_JOB_TYPE`). Tipo que
 * não está aqui não tem limite.
 */
export const FEATURE_BY_JOB_TYPE: Readonly<Record<string, AccountFeature>> = {
  [JobNameOptions.PDF_TO_SUMMARY]: 'summary',
  [JobNameOptions.VIDEO_TO_TRANSCRIPT]: 'videoTranscription',
  [JobNameOptions.VIDEO_TO_SUMMARY]: 'videoSummary',
};

/**
 * O que trava o cartão de um tipo de tarefa. Só o teste grátis tem limite (`daily.limit`); no Pro, ou sem a
 * contagem do servidor, nada trava. Uma criação em andamento trava todos os cartões (o teste roda uma de cada
 * vez); senão, trava o cartão cuja cota do dia já foi usada.
 */
export function jobTypeLock(
  type: string,
  daily: AccountDaily | null | undefined,
): JobTypeLock | null {
  const feature = FEATURE_BY_JOB_TYPE[type];

  if (!daily || daily.limit === null || !feature) {
    return null;
  }

  if (daily.inProgress) {
    return 'in-progress';
  }

  return daily.byFeature[feature] >= daily.limit ? 'quota' : null;
}
