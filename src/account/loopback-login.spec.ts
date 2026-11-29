import * as fs from 'node:fs';
import * as http from 'node:http';
import * as os from 'node:os';
import * as path from 'node:path';

import { LoginCancelledError, LoginTimeoutError } from './account-errors';
import { LoopbackLogin, type LoginAttempt } from './loopback-login';

/** Faz a chamada como o navegador faria, para `127.0.0.1:<porta>`. */
function get(port: number, path: string, headers: http.OutgoingHttpHeaders = {}) {
  return new Promise<{ status: number; body: string }>((resolve, reject) => {
    http
      .get({ host: '127.0.0.1', port, path, headers }, (response) => {
        let body = '';

        response.on('data', (chunk) => (body += chunk));
        response.on('end', () => resolve({ status: response.statusCode ?? 0, body }));
      })
      .on('error', reject);
  });
}

async function start(timeoutMs?: number, extra: { scenePath?: string; lingerMs?: number } = {}) {
  const opened: string[] = [];
  const login = new LoopbackLogin({
    siteUrl: 'https://homelab.exemplo',
    openExternal: (url) => void opened.push(url),
    timeoutMs,
    ...extra,
  });
  const attempt = await login.begin();
  const url = new URL(opened[0]);

  return {
    attempt,
    url,
    port: Number(url.searchParams.get('port')),
    state: url.searchParams.get('state') ?? '',
  };
}

const settled = (attempt: LoginAttempt): Promise<{ value?: string; error?: unknown }> =>
  attempt.done.then(
    (value) => ({ value }),
    (error: unknown) => ({ error }),
  );

describe('LoopbackLogin', () => {
  it('when the login starts, should open the site with the port and a random state', async () => {
    const { attempt, url, port, state } = await start();

    expect(url.origin + url.pathname).toBe('https://homelab.exemplo/entrar/');
    expect(url.searchParams.get('app')).toBe('1');
    expect(port).toBeGreaterThanOrEqual(1024);
    expect(state).toMatch(/^[A-Za-z0-9_-]{16,128}$/);
    attempt.cancel();
    await settled(attempt);
  });

  it('when two logins start, should use different states', async () => {
    const first = await start();
    const second = await start();

    expect(first.state).not.toBe(second.state);
    first.attempt.cancel();
    second.attempt.cancel();
    await Promise.all([settled(first.attempt), settled(second.attempt)]);
  });

  it('when the site returns with the right state, should deliver the refresh token', async () => {
    const { attempt, port, state } = await start();
    const response = await get(port, `/callback?state=${state}&refresh_token=tok-123`);

    expect(response.status).toBe(200);
    expect(response.body).toContain('Pronto');
    await expect(attempt.done).resolves.toBe('tok-123');
  });

  it('when the state is wrong, should refuse and keep waiting for the real return', async () => {
    const { attempt, port, state } = await start();

    expect((await get(port, '/callback?state=wrong&refresh_token=evil')).status).toBe(400);
    expect((await get(port, `/callback?state=${state}&refresh_token=good`)).status).toBe(200);
    await expect(attempt.done).resolves.toBe('good');
  });

  it('when the state is missing, should refuse', async () => {
    const { attempt, port } = await start();

    expect((await get(port, '/callback?refresh_token=evil')).status).toBe(400);
    attempt.cancel();
    await settled(attempt);
  });

  it('when the token is missing or too long, should refuse', async () => {
    const { attempt, port, state } = await start();

    expect((await get(port, `/callback?state=${state}`)).status).toBe(400);
    expect(
      (await get(port, `/callback?state=${state}&refresh_token=${'a'.repeat(5000)}`)).status,
    ).toBe(400);
    attempt.cancel();
    await settled(attempt);
  });

  it('when another path is requested, should answer 404', async () => {
    const { attempt, port } = await start();

    expect((await get(port, '/')).status).toBe(404);
    attempt.cancel();
    await settled(attempt);
  });

  it('when the Host header is not the loopback address, should refuse (DNS rebinding)', async () => {
    const { attempt, port, state } = await start();
    const response = await get(port, `/callback?state=${state}&refresh_token=t`, {
      Host: 'evil.example',
    });

    expect(response.status).toBe(400);
    attempt.cancel();
    await settled(attempt);
  });

  it('when the login succeeds, should keep the server up only briefly and then close it', async () => {
    const { attempt, port, state } = await start(undefined, { lingerMs: 60 });

    await get(port, `/callback?state=${state}&refresh_token=t`);
    await attempt.done;

    expect((await get(port, '/')).status).toBe(404);
    await new Promise((resolve) => setTimeout(resolve, 150));
    await expect(get(port, '/')).rejects.toThrow();
  });

  it('when the page asks for the 3D scene, should serve the built file as javascript', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'login-scene-'));
    const scenePath = path.join(dir, 'login-scene.js');

    fs.writeFileSync(scenePath, 'window.scene=1;');

    const { attempt, port } = await start(undefined, { scenePath });
    const response = await get(port, '/login-scene.js');

    expect(response).toMatchObject({ status: 200, body: 'window.scene=1;' });
    attempt.cancel();
    await settled(attempt);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('when the 3D scene file does not exist, should answer 404 so the page keeps the SVG logo', async () => {
    const { attempt, port } = await start(undefined, {
      scenePath: path.join(os.tmpdir(), 'nope.js'),
    });

    expect((await get(port, '/login-scene.js')).status).toBe(404);
    attempt.cancel();
    await settled(attempt);
  });

  it('when the 3D scene is requested from a foreign Host, should refuse', async () => {
    const { attempt, port } = await start();

    expect((await get(port, '/login-scene.js', { Host: 'evil.example' })).status).toBe(400);
    attempt.cancel();
    await settled(attempt);
  });

  it('when the user cancels, should reject with LoginCancelledError and close the server', async () => {
    const { attempt, port } = await start();

    attempt.cancel();

    expect((await settled(attempt)).error).toBeInstanceOf(LoginCancelledError);
    await expect(get(port, '/')).rejects.toThrow();
  });

  it('when nobody returns in time, should reject with LoginTimeoutError', async () => {
    const { attempt } = await start(30);

    expect((await settled(attempt)).error).toBeInstanceOf(LoginTimeoutError);
  });

  it('when the system browser cannot be opened, should reject the attempt', async () => {
    const login = new LoopbackLogin({
      siteUrl: 'https://homelab.exemplo',
      openExternal: () => {
        throw new Error('no browser');
      },
    });
    const attempt = await login.begin();

    await expect(attempt.done).rejects.toThrow('no browser');
  });
});
