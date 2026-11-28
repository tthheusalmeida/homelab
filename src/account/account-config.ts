import type { AccountConfigText } from './account-messages';

/** Endereços e chaves públicas que ligam o app ao site (nenhuma delas é segredo). */
export interface AccountConfig {
  /** Site onde o usuário entra e assina (ex.: `https://homelab.exemplo`). */
  siteUrl: string;
  /** API que confirma o plano (por padrão, `<siteUrl>/api`). */
  apiUrl: string;
  /** Chave web do Firebase, usada para trocar o refresh token por um token de acesso. */
  firebaseApiKey: string;
  /** Chave pública Ed25519 (base64, 32 bytes) que confere a assinatura da resposta do servidor. */
  signingPublicKey: string;
}

/** Arquivo gerado no build (`scripts/write-account-config.mjs`), ao lado dos binários. */
export const ACCOUNT_CONFIG_FILE = 'account-config.json';

/** Variáveis de ambiente (só valem fora do app instalado: nunca redirecionam o app publicado). */
export const AccountEnv = {
  SITE_URL: 'HOMELAB_SITE_URL',
  API_URL: 'HOMELAB_API_URL',
  FIREBASE_API_KEY: 'HOMELAB_FIREBASE_API_KEY',
  SIGNING_PUBLIC_KEY: 'HOMELAB_SIGNING_PUBLIC_KEY',
  /** `1` liberta o app sem login (só desenvolvimento e testes; ignorado no app instalado). */
  BYPASS: 'HOMELAB_ACCOUNT_BYPASS',
} as const;

const ED25519_PUBLIC_KEY_BYTES = 32;
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);

function isAllowedUrl(value: string, allowLocal: boolean): boolean {
  try {
    const url = new URL(value);

    if (url.protocol === 'https:') {
      return true;
    }

    return allowLocal && url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname);
  } catch {
    return false;
  }
}

function isPublicKey(value: string): boolean {
  return (
    /^[A-Za-z0-9+/]+={0,2}$/.test(value) &&
    Buffer.from(value, 'base64').length === ED25519_PUBLIC_KEY_BYTES
  );
}

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
const withoutSlash = (value: string): string => value.replace(/\/+$/, '');

export interface ParseAccountConfigOptions {
  /** App instalado: só `https` e nada de variável de ambiente. Em dev, `http://localhost` vale. */
  packaged: boolean;
  env: NodeJS.ProcessEnv;
}

/**
 * Junta o arquivo do build com as variáveis de ambiente (estas só fora do app instalado) e valida.
 * `null` quando falta algo ou algum endereço não é seguro: o app então não deixa entrar.
 */
export function parseAccountConfig(
  file: unknown,
  { packaged, env }: ParseAccountConfigOptions,
): AccountConfig | null {
  const raw = (typeof file === 'object' && file !== null ? file : {}) as Record<string, unknown>;
  const pick = (key: keyof AccountConfigText, envName: string): string =>
    (!packaged && text(env[envName])) || text(raw[key]);

  const siteUrl = withoutSlash(pick('siteUrl', AccountEnv.SITE_URL));
  const apiUrl = withoutSlash(pick('apiUrl', AccountEnv.API_URL) || `${siteUrl}/api`);
  const firebaseApiKey = pick('firebaseApiKey', AccountEnv.FIREBASE_API_KEY);
  const signingPublicKey = pick('signingPublicKey', AccountEnv.SIGNING_PUBLIC_KEY);

  const valid =
    isAllowedUrl(siteUrl, !packaged) &&
    isAllowedUrl(apiUrl, !packaged) &&
    firebaseApiKey !== '' &&
    isPublicKey(signingPublicKey);

  return valid ? { siteUrl, apiUrl, firebaseApiKey, signingPublicKey } : null;
}

/** O bypass só existe no app não instalado. */
export function isBypassEnabled(env: NodeJS.ProcessEnv, packaged: boolean): boolean {
  return !packaged && env[AccountEnv.BYPASS] === '1';
}
