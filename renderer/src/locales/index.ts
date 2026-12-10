import type { LanguageId } from '#shared/contracts/language';

import { en } from './en';
import { pt, type Dictionary } from './pt';

/** Um dicionário por idioma: incluir um id em `LANGUAGE_IDS` sem a entrada aqui não compila. */
export const dictionaries: Record<LanguageId, Dictionary> = { pt, en };

/** Cada idioma escrito na própria língua, igual em todos os idiomas do app. */
export const languageNames: Record<LanguageId, string> = {
  pt: 'Português',
  en: 'English',
};

export type { Dictionary };
