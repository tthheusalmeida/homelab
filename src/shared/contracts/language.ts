/** Idiomas da interface. Para somar um, basta incluir o id aqui e o dicionário em `renderer/src/locales`. */
export const LANGUAGE_IDS = ['pt', 'en'] as const;
export type LanguageId = (typeof LANGUAGE_IDS)[number];

/** Idioma de reserva: o do app antes de existir qualquer escolha ou dado do sistema. */
export const FALLBACK_LANGUAGE: LanguageId = 'pt';

export function isLanguageId(value: unknown): value is LanguageId {
  return LANGUAGE_IDS.includes(value as LanguageId);
}

/**
 * Idioma de uma etiqueta de localidade (`pt-BR`, `en_US`, `fr`): vale o primeiro trecho, em minúsculas.
 * Localidade sem tradução (ou vazia) devolve `null`, e quem chama decide o que fazer.
 */
export function languageFromLocale(locale: string | null | undefined): LanguageId | null {
  const base = locale?.trim().split(/[-_]/)[0]?.toLowerCase();

  return isLanguageId(base) ? base : null;
}

/**
 * Idioma padrão do primeiro uso: o do perfil da conta (quando existir), depois o do sistema e,
 * por último, o de reserva. Localidade de fora de `pt` e `en` cai em `en`, a língua franca.
 */
export function resolveDefaultLanguage(
  candidates: readonly (string | null | undefined)[],
): LanguageId {
  const known = candidates.filter((locale): locale is string => Boolean(locale?.trim()));

  for (const locale of known) {
    const language = languageFromLocale(locale);

    if (language) {
      return language;
    }
  }

  return known.length > 0 ? 'en' : FALLBACK_LANGUAGE;
}
