import * as path from 'node:path';

import { moveDir, rewriteJsonTree, type MoveOutcome, type PathPair } from './fs-sync';
import type { BreakingChange, BreakingChangeContext, BreakingChangeResult } from './types';

/** Nomes que o app usava quando se chamava HomeLab. */
export const LegacyNames = {
  /** `userData`: vinha do `name` do package.json. */
  userDataFolder: 'homelab-desktop',
  /** Raiz de dados em Documentos. */
  dataRootFolder: 'HomeLab',
} as const;

export const ZettelRenameMessages = {
  blocked: (what: string, reason: string) =>
    `Não foi possível mover ${what} para o Zettel (${reason}). Ele continua usando a pasta antiga e tenta de novo na próxima abertura.`,
} as const;

/**
 * HomeLab -> Zettel: leva a pasta de dados do usuário (`homelab-desktop` -> `Zettel`) e a raiz em
 * Documentos (`HomeLab` -> `Zettel`) para os nomes novos e acerta, nos JSONs, os caminhos absolutos
 * que apontavam para as pastas antigas. Move com `rename` (nada é copiado nem apagado), então ou
 * o usuário tem tudo no lugar novo ou tudo no antigo; nunca no meio.
 *
 * O que fica de fora de propósito: a biblioteca escolhida pelo usuário fora da raiz (o caminho
 * dela não muda) e o formato de backup (`homelab-backup`), que continua legível.
 */
export const zettelRename: BreakingChange = {
  id: '2026-12-zettel-rename',
  since: '0.3.0',
  description: 'Renomeia as pastas de dados de HomeLab para Zettel e acerta os caminhos gravados.',
  run: (context: BreakingChangeContext): BreakingChangeResult => {
    const warnings: string[] = [];
    const moved: PathPair[] = [];
    const result: BreakingChangeResult = { applied: true, warnings };

    const legacyUserData = path.join(context.appDataDir, LegacyNames.userDataFolder);
    const legacyRoot = path.join(context.documentsDir, LegacyNames.dataRootFolder);

    const handle = (
      outcome: MoveOutcome,
      what: string,
      pair: PathPair,
      keep: 'useUserDataDir' | 'useDataRootDir',
    ) => {
      if (outcome.status === 'moved') {
        moved.push(pair);
        context.log(`${what}: ${pair.from} -> ${pair.to}`);
      } else if (outcome.status === 'blocked') {
        result.applied = false;
        result[keep] = pair.from;
        warnings.push(ZettelRenameMessages.blocked(what, outcome.reason));
      }
    };

    handle(
      moveDir(legacyUserData, context.userDataDir, context.platform),
      'a pasta de dados do app',
      { from: legacyUserData, to: context.userDataDir },
      'useUserDataDir',
    );
    handle(
      moveDir(legacyRoot, context.dataRootDir, context.platform),
      'a pasta de documentos do app',
      { from: legacyRoot, to: context.dataRootDir },
      'useDataRootDir',
    );

    if (moved.length > 0) {
      const userDataInUse = result.useUserDataDir ?? context.userDataDir;
      const rootInUse = result.useDataRootDir ?? context.dataRootDir;

      // userData: arquivos da raiz da pasta e o estado dos componentes (um nível dentro de `components`).
      rewriteJsonTree(userDataInUse, moved, context.platform, 1);
      // raiz: só as pastas que guardam estado (a biblioteca fica como está).
      rewriteJsonTree(path.join(rootInUse, 'config'), moved, context.platform, 1);
      rewriteJsonTree(path.join(rootInUse, 'data'), moved, context.platform, 1);
    }

    return result;
  },
};
