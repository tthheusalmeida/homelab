import type { ReactNode } from 'react';

import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AppearanceContext, type AppearanceApi } from '#hooks/use-appearance';
import { DEFAULT_APPEARANCE } from '#shared/contracts/appearance';
import type { LanguageId } from '#shared/contracts/language';

import { useLanguage, useT } from './use-language';

const withLanguage = (language: LanguageId | null) => {
  const api = { appearance: { ...DEFAULT_APPEARANCE, language } } as AppearanceApi;

  return function Wrapper({ children }: { children: ReactNode }) {
    return <AppearanceContext.Provider value={api}>{children}</AppearanceContext.Provider>;
  };
};

describe('useLanguage and useT', () => {
  it('when there is no provider, should use Portuguese', () => {
    expect(renderHook(() => useLanguage()).result.current).toBe('pt');
    expect(renderHook(() => useT()).result.current.nav.settings).toBe('Configurações');
  });

  it('when the language is not chosen yet, should use Portuguese', () => {
    const { result } = renderHook(() => useLanguage(), { wrapper: withLanguage(null) });

    expect(result.current).toBe('pt');
  });

  it('when English is chosen, should answer the English texts', () => {
    const { result } = renderHook(() => useT(), { wrapper: withLanguage('en') });

    expect(result.current.nav.settings).toBe('Settings');
  });
});
