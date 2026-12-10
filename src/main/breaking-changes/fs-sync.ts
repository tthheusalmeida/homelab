import * as fs from 'node:fs';
import * as path from 'node:path';

/** Chromium e caches: nunca têm caminhos nossos e podem ser enormes. */
const SKIPPED_DIRS = new Set([
  'cache',
  'code cache',
  'gpucache',
  'local storage',
  'indexeddb',
  'session storage',
  'service worker',
  'blob_storage',
  'network',
  'partitions',
  'bin',
  'temp',
]);

const MAX_JSON_BYTES = 50 * 1024 * 1024;

export const exists = (target: string): boolean => fs.existsSync(target);

/** `true` se há ao menos um arquivo (de verdade) em qualquer nível. Pastas vazias não contam. */
export function hasAnyFile(dir: string): boolean {
  let entries: fs.Dirent[];

  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return false;
  }

  return entries.some((entry) =>
    entry.isDirectory() ? hasAnyFile(path.join(dir, entry.name)) : entry.isFile(),
  );
}

export const samePath = (a: string, b: string, platform: NodeJS.Platform): boolean => {
  const norm = (value: string) =>
    platform === 'win32' ? path.resolve(value).toLowerCase() : path.resolve(value);

  return norm(a) === norm(b);
};

export type MoveOutcome =
  { status: 'none' } | { status: 'moved' } | { status: 'blocked'; reason: string };

/**
 * Move uma pasta inteira com `rename` (instantâneo e atômico no mesmo disco; nada é copiado nem
 * apagado). Não mexe em nada se o destino já tem arquivos: nunca mistura nem sobrescreve.
 */
export function moveDir(from: string, to: string, platform: NodeJS.Platform): MoveOutcome {
  if (samePath(from, to, platform) || !exists(from) || !hasAnyFile(from)) {
    return { status: 'none' };
  }

  if (exists(to) && hasAnyFile(to)) {
    return { status: 'blocked', reason: `a pasta ${to} já tem arquivos` };
  }

  try {
    // Esqueleto vazio (pastas criadas por uma abertura anterior): sai do caminho.
    fs.rmSync(to, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.renameSync(from, to);

    return { status: 'moved' };
  } catch (error) {
    return { status: 'blocked', reason: (error as Error).message };
  }
}

export interface PathPair {
  from: string;
  to: string;
}

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** O mesmo caminho como aparece em JSON: normal, com `/` e com `\` escapado (`\\`). */
const variantsOf = (value: string): string[] => [
  value,
  value.replace(/\\/g, '/'),
  value.replace(/\\/g, '\\\\'),
];

/** Troca, no texto, cada caminho antigo pelo novo (só quando o caminho termina ali). */
export function rewritePaths(text: string, pairs: PathPair[], platform: NodeJS.Platform): string {
  let result = text;

  for (const pair of pairs) {
    const from = variantsOf(pair.from);
    const to = variantsOf(pair.to);

    from.forEach((variant, index) => {
      const pattern = new RegExp(
        `${escapeRegExp(variant)}(?=[\\\\/"']|$)`,
        platform === 'win32' ? 'gi' : 'g',
      );

      result = result.replace(pattern, () => to[index]);
    });
  }

  return result;
}

function rewriteFile(file: string, pairs: PathPair[], platform: NodeJS.Platform): boolean {
  if (fs.statSync(file).size > MAX_JSON_BYTES) {
    return false;
  }

  const before = fs.readFileSync(file, 'utf8');
  const after = rewritePaths(before, pairs, platform);

  if (after === before) {
    return false;
  }

  const tmp = `${file}.tmp`;

  fs.writeFileSync(tmp, after, 'utf8');
  fs.renameSync(tmp, file);

  return true;
}

const isJsonLike = (name: string): boolean => /\.json(\.bak)?$/i.test(name);

/**
 * Reescreve os caminhos antigos nos `.json` (e `.json.bak`) de uma pasta, até `depth` níveis.
 * Ignora caches do Chromium, binários e temporários. Devolve os arquivos que mudaram.
 */
export function rewriteJsonTree(
  dir: string,
  pairs: PathPair[],
  platform: NodeJS.Platform,
  depth = 3,
): string[] {
  const changed: string[] = [];

  let entries: fs.Dirent[];

  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return changed;
  }

  for (const entry of entries) {
    const full = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      if (depth > 0 && !SKIPPED_DIRS.has(entry.name.toLowerCase())) {
        changed.push(...rewriteJsonTree(full, pairs, platform, depth - 1));
      }
    } else if (entry.isFile() && isJsonLike(entry.name) && rewriteFile(full, pairs, platform)) {
      changed.push(full);
    }
  }

  return changed;
}
