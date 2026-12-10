import {
  FALLBACK_LANGUAGE,
  isLanguageId,
  languageFromLocale,
  LANGUAGE_IDS,
  resolveDefaultLanguage,
} from './language';

describe('language contract', () => {
  it('when listing the languages, should offer Portuguese and English', () => {
    expect([...LANGUAGE_IDS]).toEqual(['pt', 'en']);
  });

  it.each(['pt', 'en'])('when the id is %s, should be a language id', (id) => {
    expect(isLanguageId(id)).toBe(true);
  });

  it.each(['fr', '', null, 5])('when the value is %p, should not be a language id', (value) => {
    expect(isLanguageId(value)).toBe(false);
  });

  it.each([
    ['pt-BR', 'pt'],
    ['pt_PT', 'pt'],
    ['en-US', 'en'],
    ['EN', 'en'],
    [' en-GB ', 'en'],
  ])('when the locale is %s, should map to %s', (locale, expected) => {
    expect(languageFromLocale(locale)).toBe(expected);
  });

  it.each(['fr-FR', '', undefined, null])(
    'when the locale is %p, should have no match',
    (locale) => {
      expect(languageFromLocale(locale)).toBeNull();
    },
  );

  it('when the profile has a supported locale, should prefer it over the system one', () => {
    expect(resolveDefaultLanguage(['en-US', 'pt-BR'])).toBe('en');
  });

  it('when the profile locale is missing, should use the system one', () => {
    expect(resolveDefaultLanguage([null, 'pt-BR'])).toBe('pt');
  });

  it('when the first locale is unsupported, should try the next one', () => {
    expect(resolveDefaultLanguage(['fr-FR', 'pt-BR'])).toBe('pt');
  });

  it('when only unsupported locales are known, should use English', () => {
    expect(resolveDefaultLanguage(['fr-FR', 'de'])).toBe('en');
  });

  it('when no locale is known, should use the fallback language', () => {
    expect(resolveDefaultLanguage([undefined, ''])).toBe(FALLBACK_LANGUAGE);
  });
});
