import { randomBytes, timingSafeEqual } from 'node:crypto';
import * as fs from 'node:fs';
import * as http from 'node:http';
import type { AddressInfo } from 'node:net';
import * as path from 'node:path';

import { LoginCancelledError, LoginTimeoutError } from './account-errors';
import { LOGIN_DONE_PAGE, LOGIN_PAGE_CSP } from './login-done-page';

export const LOGIN_TIMEOUT_MS = 5 * 60_000;
const LOOPBACK_HOST = '127.0.0.1';
const CALLBACK_PATH = '/callback';
const SCENE_PATH = '/login-scene.js';
/** Depois do retorno o servidor fica um instante no ar, só para a página buscar a cena 3D. */
const LINGER_MS = 15_000;
const STATE_BYTES = 32;
const MAX_TOKEN_LENGTH = 4096;

/** Uma tentativa de login: `done` entrega o refresh token; `cancel` encerra e libera a porta. */
export interface LoginAttempt {
  done: Promise<string>;
  cancel(): void;
}

export interface LoopbackLoginOptions {
  /** Site de login (`<siteUrl>/entrar/`). */
  siteUrl: string;
  openExternal: (url: string) => void | Promise<void>;
  timeoutMs?: number;
  /** Cena 3D da página de retorno (`npm run build:login-scene`); sem o arquivo a página fica sem o fundo 3D. */
  scenePath?: string;
  /** Quanto o servidor fica no ar depois do retorno, só para a página buscar a cena 3D. */
  lingerMs?: number;
}

/** Porta de quem começa um login (o serviço de conta depende só disto). */
export interface LoginStarter {
  begin(): Promise<LoginAttempt>;
}

function sameText(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);

  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * Login pelo navegador do sistema: o app abre `/entrar` no site passando uma porta local e um
 * `state` aleatório; depois do Google, o site devolve o refresh token para `127.0.0.1:<porta>`. O
 * servidor local vive só durante o login, aceita um retorno com o `state` certo e fecha. O Google
 * nunca abre dentro do app, então senha e 2FA ficam no navegador do usuário.
 */
export class LoopbackLogin implements LoginStarter {
  private readonly timeoutMs: number;

  constructor(private readonly options: LoopbackLoginOptions) {
    this.timeoutMs = options.timeoutMs ?? LOGIN_TIMEOUT_MS;
  }

  async begin(): Promise<LoginAttempt> {
    const state = randomBytes(STATE_BYTES).toString('base64url');
    let finish: (outcome: { token?: string; error?: Error }) => void = () => undefined;

    const done = new Promise<string>((resolve, reject) => {
      finish = ({ token, error }) =>
        token ? resolve(token) : reject(error ?? new Error('login failed'));
    });

    let port = 0;
    const server = http.createServer((request, response) => {
      const handled = this.handle(request, port, state);
      const body = handled.script ?? (handled.status === 200 ? LOGIN_DONE_PAGE : '');

      response.writeHead(handled.status, {
        'Content-Type': handled.script
          ? 'text/javascript; charset=utf-8'
          : 'text/html; charset=utf-8',
        Connection: 'close',
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy': LOGIN_PAGE_CSP,
      });
      response.end(body);

      if (handled.token) {
        finish({ token: handled.token });
      }
    });

    const stop = () => {
      clearTimeout(timer);
      server.close();
      server.closeAllConnections();
    };
    const stopSoon = () => {
      clearTimeout(timer);
      server.unref();
      setTimeout(stop, this.options.lingerMs ?? LINGER_MS).unref();
    };
    const timer = setTimeout(() => {
      finish({ error: new LoginTimeoutError() });
    }, this.timeoutMs);

    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, LOOPBACK_HOST, resolve);
    });
    port = (server.address() as AddressInfo).port;

    void done.then(stopSoon, stop);

    const url = new URL('/entrar/', this.options.siteUrl);

    url.searchParams.set('app', '1');
    url.searchParams.set('port', String(port));
    url.searchParams.set('state', state);

    try {
      await this.options.openExternal(url.toString());
    } catch (error) {
      finish({ error: error instanceof Error ? error : new Error(String(error)) });
    }

    return { done, cancel: () => finish({ error: new LoginCancelledError() }) };
  }

  private handle(
    request: http.IncomingMessage,
    port: number,
    state: string,
  ): { status: number; token?: string; script?: string } {
    // Só o navegador deste computador, falando com `127.0.0.1:<porta>` (barra DNS rebinding).
    if (request.headers.host !== `${LOOPBACK_HOST}:${port}` || request.method !== 'GET') {
      return { status: 400 };
    }

    const url = new URL(request.url ?? '/', `http://${LOOPBACK_HOST}:${port}`);

    if (url.pathname === SCENE_PATH) {
      return this.scene();
    }

    if (url.pathname !== CALLBACK_PATH) {
      return { status: 404 };
    }

    const received = url.searchParams.get('state') ?? '';
    const token = url.searchParams.get('refresh_token') ?? '';

    if (!sameText(received, state) || !token || token.length > MAX_TOKEN_LENGTH) {
      return { status: 400 };
    }

    return { status: 200, token };
  }

  /** O arquivo da cena 3D, lido do disco (fica ao lado deste módulo depois do build). */
  private scene(): { status: number; script?: string } {
    try {
      return {
        status: 200,
        script: fs.readFileSync(
          this.options.scenePath ?? path.join(__dirname, 'login-scene.js'),
          'utf8',
        ),
      };
    } catch {
      return { status: 404 };
    }
  }
}
