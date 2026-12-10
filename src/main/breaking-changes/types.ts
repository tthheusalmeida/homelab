/**
 * Mudanças que quebram a compatibilidade com o que o usuário já tem no disco (renomear pastas,
 * mudar formato de arquivo...). Cada uma é um `BreakingChange` registrado em `registry.ts`: roda
 * **uma vez**, na abertura, antes de qualquer outra parte do app ler os dados, e o `runner` guarda
 * quais já foram aplicadas. Ver `docs/migracoes.md`.
 */

/** O que uma mudança enxerga: as pastas de destino (as de hoje) e utilitários. Sem Electron. */
export interface BreakingChangeContext {
  /** Pasta de dados de aplicativos do sistema (`%APPDATA%`, `~/.config`). */
  appDataDir: string;
  /** Pasta Documentos do usuário. */
  documentsDir: string;
  /** `userData` em uso: o novo (nome atual) ou, se uma mudança anterior não conseguiu mover, o antigo. */
  userDataDir: string;
  /** Raiz de dados em uso: a nova (nome atual) ou, se uma mudança anterior não conseguiu mover, a antiga. */
  dataRootDir: string;
  platform: NodeJS.Platform;
  log: (message: string) => void;
}

export interface BreakingChangeResult {
  /**
   * `true` quando não há mais o que fazer (migrou, ou não havia nada para migrar). `false` quando
   * algo não pôde ser feito: a mudança **não** é marcada como aplicada e tenta de novo na próxima
   * abertura, e o app segue usando o que `useUserDataDir`/`useDataRootDir` indicarem.
   */
  applied: boolean;
  /** Avisos para o usuário (em português). */
  warnings: string[];
  /** Quando a pasta nova não pôde ser usada, a pasta antiga que o app deve continuar usando. */
  useUserDataDir?: string;
  useDataRootDir?: string;
}

export interface BreakingChange {
  /** Identificador estável e único (nunca muda depois de publicado): `AAAA-MM-nome`. */
  id: string;
  /** Primeira versão do app que traz esta mudança (SemVer). Só documentação e diagnóstico. */
  since: string;
  description: string;
  /** Síncrona de propósito: roda antes do app abrir, sem interface. Não pode lançar por rotina. */
  run: (context: BreakingChangeContext) => BreakingChangeResult;
}

/** Arquivo de estado (em `userData`): o que já foi aplicado e em qual versão. */
export interface BreakingChangesState {
  version: 1;
  applied: { id: string; at: string; appVersion: string }[];
}
