// Gera `resources/account-config.json`, lido pelo app para falar com o site (login e plano).
// Os valores vêm de variáveis de ambiente (na CI: Variables do GitHub) e são PÚBLICOS por natureza:
// endereço do site, chave web do Firebase e chave pública Ed25519. Nenhum segredo entra aqui.
//
//   node scripts/write-account-config.mjs             # estrito: falta valor -> erro (CI)
//   node scripts/write-account-config.mjs --optional  # build local: falta valor -> app "não configurado"
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

export const OUTPUT = path.join('resources', 'account-config.json');

/** Variável de ambiente de cada campo do arquivo (iguais às do app em desenvolvimento). */
export const ENV_NAMES = {
  siteUrl: 'HOMELAB_SITE_URL',
  apiUrl: 'HOMELAB_API_URL',
  firebaseApiKey: 'HOMELAB_FIREBASE_API_KEY',
  signingPublicKey: 'HOMELAB_SIGNING_PUBLIC_KEY',
};

const REQUIRED = ['siteUrl', 'firebaseApiKey', 'signingPublicKey'];
const ED25519_PUBLIC_KEY_BYTES = 32;

const clean = (value) => (typeof value === 'string' ? value.trim() : '');

/** Valida as variáveis e devolve `{ config, errors }` (o app instalado só aceita `https`). */
export function buildAccountConfig(env) {
  const config = {};
  const errors = [];

  for (const [field, name] of Object.entries(ENV_NAMES)) {
    const value = clean(env[name]);

    if (value) {
      config[field] = value.replace(/\/+$/, '');
    } else if (REQUIRED.includes(field)) {
      errors.push(`${name} não está definida.`);
    }
  }

  for (const field of ['siteUrl', 'apiUrl']) {
    if (config[field] && !/^https:\/\/[^\s/]+/.test(config[field])) {
      errors.push(`${ENV_NAMES[field]} precisa começar com https:// (o app instalado recusa http).`);
    }
  }

  const key = config.signingPublicKey;

  if (key && (!/^[A-Za-z0-9+/]+={0,2}$/.test(key) || Buffer.from(key, 'base64').length !== ED25519_PUBLIC_KEY_BYTES)) {
    errors.push(`${ENV_NAMES.signingPublicKey} precisa ser a chave PÚBLICA Ed25519 em base64 (32 bytes).`);
  }

  return { config, errors };
}

/**
 * Escreve o arquivo. Estrito: qualquer problema vira erro. Opcional: sem valores, mantém o arquivo
 * que já existe ou grava um vazio (o app fica em "login não configurado"); valor inválido continua erro.
 */
export function writeAccountConfig({ env, root, optional }) {
  const target = path.join(root, OUTPUT);
  const { config, errors } = buildAccountConfig(env);
  const nothingSet = Object.values(ENV_NAMES).every((name) => !clean(env[name]));

  if (optional && nothingSet) {
    if (!fs.existsSync(target)) {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, '{}\n');
    }

    return { written: false, target };
  }

  if (errors.length > 0) {
    throw new Error(`Configuração da conta inválida:\n- ${errors.join('\n- ')}`);
  }

  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, `${JSON.stringify(config, null, 2)}\n`);

  return { written: true, target };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const { written, target } = writeAccountConfig({
      env: process.env,
      root,
      optional: process.argv.includes('--optional'),
    });

    console.log(written ? `Configuração da conta gravada em ${target}.` : `Configuração da conta mantida em ${target}.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
