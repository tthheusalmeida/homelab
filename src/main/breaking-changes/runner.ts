import * as fs from 'node:fs';
import * as path from 'node:path';

import type { BreakingChange, BreakingChangeContext, BreakingChangesState } from './types';

export const STATE_FILE = 'breaking-changes.json';

export interface RunBreakingChangesOptions {
  changes: BreakingChange[];
  appVersion: string;
  context: BreakingChangeContext;
  now?: () => Date;
}

export interface RunBreakingChangesResult {
  /** Pasta de `userData` que o app deve usar nesta abertura. */
  userDataDir: string;
  /** Raiz de dados que o app deve usar nesta abertura. */
  dataRootDir: string;
  /** Ids aplicados **agora** (não inclui os de aberturas anteriores). */
  applied: string[];
  warnings: string[];
}

export const RunnerMessages = {
  failed: (id: string, reason: string) =>
    `A atualização dos dados (${id}) não pôde ser concluída: ${reason}. O Zettel continua com os dados antigos e tenta de novo na próxima abertura.`,
} as const;

function readState(file: string): BreakingChangesState {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as BreakingChangesState;

    if (parsed?.version === 1 && Array.isArray(parsed.applied)) {
      return parsed;
    }
  } catch {
    // sem arquivo ou ilegível: começa do zero (as mudanças são idempotentes)
  }

  return { version: 1, applied: [] };
}

function writeState(file: string, state: BreakingChangesState): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });

  const tmp = `${file}.tmp`;

  fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

/**
 * Aplica, em ordem, as mudanças que ainda não foram aplicadas e guarda o que ficou feito em
 * `userData/breaking-changes.json`. Instalação nova (nada para migrar) também marca como aplicada,
 * então a verificação some depois da primeira abertura. Uma mudança que falha ou não consegue
 * terminar **não** é marcada e não derruba o app: ele segue com as pastas antigas.
 */
export function runBreakingChanges(options: RunBreakingChangesOptions): RunBreakingChangesResult {
  const now = options.now ?? (() => new Date());
  const context: BreakingChangeContext = { ...options.context };
  const state = readState(path.join(context.userDataDir, STATE_FILE));
  const known = new Set(state.applied.map((entry) => entry.id));
  const result: RunBreakingChangesResult = {
    userDataDir: context.userDataDir,
    dataRootDir: context.dataRootDir,
    applied: [],
    warnings: [],
  };

  for (const change of options.changes) {
    if (known.has(change.id)) {
      continue;
    }

    try {
      const outcome = change.run({
        ...context,
        userDataDir: result.userDataDir,
        dataRootDir: result.dataRootDir,
      });

      result.warnings.push(...outcome.warnings);
      result.userDataDir = outcome.useUserDataDir ?? result.userDataDir;
      result.dataRootDir = outcome.useDataRootDir ?? result.dataRootDir;

      if (outcome.applied) {
        result.applied.push(change.id);
        state.applied.push({
          id: change.id,
          at: now().toISOString(),
          appVersion: options.appVersion,
        });
      }
    } catch (error) {
      result.warnings.push(RunnerMessages.failed(change.id, (error as Error).message));
    }
  }

  if (result.applied.length > 0) {
    try {
      writeState(path.join(result.userDataDir, STATE_FILE), state);
    } catch (error) {
      result.warnings.push(RunnerMessages.failed('estado', (error as Error).message));
    }
  }

  return result;
}
