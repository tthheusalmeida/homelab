import * as path from 'node:path';

import { AccessPolicy } from '../account/access-policy';
import { AccountApi } from '../account/account-api';
import {
  ACCOUNT_CONFIG_FILE,
  isBypassEnabled,
  parseAccountConfig,
  type AccountConfig,
} from '../account/account-config';
import { AccountService, type AccountEngine } from '../account/account.service';
import { AccountStore, type SessionSecrets } from '../account/account-store';
import { EntitlementVerifier } from '../account/entitlement-verifier';
import { FirebaseTokenClient } from '../account/firebase-token-client';
import type { HttpFetch } from '../account/http';
import { LoopbackLogin } from '../account/loopback-login';
import type { AccountState } from '../shared/contracts/account';
import { JsonFile } from '../storage/json-file';

import { DataFiles } from './constants';

export interface AccountCompositionOptions {
  userDataDir: string;
  /** Pasta `resources` (do projeto em dev; ao lado do executável no instalador). */
  resourcesDir: string;
  packaged: boolean;
  env: NodeJS.ProcessEnv;
  /** Lê um arquivo de texto; `null` se não existe. */
  readText: (file: string) => string | null;
  secrets: SessionSecrets;
  fetchFn: HttpFetch;
  openExternal: (url: string) => void | Promise<void>;
  publish: (state: AccountState) => void;
  now?: () => number;
}

function readConfig(options: AccountCompositionOptions): AccountConfig | null {
  let file: unknown = null;

  try {
    const text = options.readText(path.join(options.resourcesDir, ACCOUNT_CONFIG_FILE));

    file = text ? JSON.parse(text) : null;
  } catch {
    file = null;
  }

  return parseAccountConfig(file, { packaged: options.packaged, env: options.env });
}

function createEngine(config: AccountConfig, options: AccountCompositionOptions): AccountEngine {
  return {
    tokens: new FirebaseTokenClient(config.firebaseApiKey, options.fetchFn),
    api: new AccountApi(config.apiUrl, options.fetchFn),
    verifier: new EntitlementVerifier(config.signingPublicKey),
    login: new LoopbackLogin({ siteUrl: config.siteUrl, openExternal: options.openExternal }),
  };
}

/** Monta a conta (login, plano) e a política que bloqueia os canais do IPC sem acesso. */
export function createAccount(options: AccountCompositionOptions) {
  const config = readConfig(options);
  const account = new AccountService({
    engine: config ? createEngine(config, options) : null,
    bypass: isBypassEnabled(options.env, options.packaged),
    store: new AccountStore(
      new JsonFile(path.join(options.userDataDir, DataFiles.account)),
      options.secrets,
    ),
    now: options.now ?? Date.now,
    publish: options.publish,
    openExternal: options.openExternal,
    siteUrl: config?.siteUrl,
    timers: {
      set: (run, ms) => setTimeout(run, ms),
      clear: (handle) => clearTimeout(handle as NodeJS.Timeout),
    },
  });

  return { account, policy: new AccessPolicy(account) };
}
