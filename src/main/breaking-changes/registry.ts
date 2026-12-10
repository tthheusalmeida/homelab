import { zettelRename } from './zettel-rename';
import type { BreakingChange } from './types';

/**
 * Todas as mudanças que quebram a compatibilidade, **em ordem** (da mais antiga para a mais nova).
 * Para uma nova: crie o arquivo ao lado, com um `id` estável e o `since` da versão que a traz,
 * e acrescente aqui no fim. Nunca remova nem renomeie uma já publicada.
 */
export const BREAKING_CHANGES: BreakingChange[] = [zettelRename];
