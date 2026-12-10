import { describe, expect, it } from 'vitest';

import { LANGUAGE_IDS } from '#shared/contracts/language';

import { dictionaries, languageNames } from './index';

/** Caminhos de todas as folhas de um dicionário (`settings.language.label`...). */
function leaves(value: unknown, prefix = ''): string[] {
  if (typeof value === 'string') {
    return [prefix];
  }

  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    leaves(child, prefix ? `${prefix}.${key}` : key),
  );
}

function textAt(value: unknown, path: string): string {
  return path
    .split('.')
    .reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], value) as string;
}

describe('locales', () => {
  it('when listing the dictionaries, should have one for every language id', () => {
    expect(Object.keys(dictionaries).sort()).toEqual([...LANGUAGE_IDS].sort());
    expect(Object.keys(languageNames).sort()).toEqual([...LANGUAGE_IDS].sort());
  });

  it.each(LANGUAGE_IDS)(
    'when reading the %s dictionary, should have the same keys as Portuguese',
    (id) => {
      expect(leaves(dictionaries[id]).sort()).toEqual(leaves(dictionaries.pt).sort());
    },
  );

  it.each(LANGUAGE_IDS)('when reading the %s dictionary, should have no empty text', (id) => {
    for (const path of leaves(dictionaries[id])) {
      expect(textAt(dictionaries[id], path).trim(), path).not.toBe('');
    }
  });
});
