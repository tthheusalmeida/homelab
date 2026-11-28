/** Só variáveis do app entram: o `.env.local` pode guardar outras coisas (ex.: chaves do site) que o app não deve ver. */
const APP_PREFIX = 'HOMELAB_';

/**
 * Lê o texto de um `.env.local` (`NOME=valor`, `#` comenta, aspas opcionais) e põe no ambiente as
 * variáveis `HOMELAB_*` que ainda não existem. Só para desenvolvimento (`npm run dev`): o app
 * instalado nunca chama isto.
 */
export function loadDevEnv(text: string, env: NodeJS.ProcessEnv): string[] {
  const loaded: string[] = [];

  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);

    if (!match || !match[1].startsWith(APP_PREFIX) || env[match[1]] !== undefined) {
      continue;
    }

    const value = match[2].replace(/^(['"])(.*)\1$/, '$2');

    if (value !== '') {
      env[match[1]] = value;
      loaded.push(match[1]);
    }
  }

  return loaded;
}
