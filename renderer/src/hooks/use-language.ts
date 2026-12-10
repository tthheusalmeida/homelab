import { useContext } from 'react';

import { dictionaries, type Dictionary } from '#locales/index';
import { AppearanceContext } from '#hooks/use-appearance';
import { FALLBACK_LANGUAGE, type LanguageId } from '#shared/contracts/language';

/**
 * Idioma da interface: o gravado nas configurações. O main grava o padrão no primeiro uso, então
 * sem escolha (cópia antiga, fora de um `AppearanceProvider`) vale o idioma de reserva.
 */
export function useLanguage(): LanguageId {
  return useContext(AppearanceContext)?.appearance.language ?? FALLBACK_LANGUAGE;
}

/** Textos da interface no idioma atual. */
export function useT(): Dictionary {
  return dictionaries[useLanguage()];
}
