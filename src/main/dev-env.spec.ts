import { loadDevEnv } from './dev-env';

describe('loadDevEnv', () => {
  it('when the file has HOMELAB variables, should put them in the environment', () => {
    const env: NodeJS.ProcessEnv = {};

    const loaded = loadDevEnv(
      'HOMELAB_SITE_URL=http://localhost:8080\nHOMELAB_FIREBASE_API_KEY="abc"\n',
      env,
    );

    expect(env).toEqual({
      HOMELAB_SITE_URL: 'http://localhost:8080',
      HOMELAB_FIREBASE_API_KEY: 'abc',
    });
    expect(loaded).toEqual(['HOMELAB_SITE_URL', 'HOMELAB_FIREBASE_API_KEY']);
  });

  it('when the file has other variables (site secrets), should not load them', () => {
    const env: NodeJS.ProcessEnv = {};

    loadDevEnv(
      'SIGNING_SECRET_KEY=segredo\nFIREBASE_PROJECT_ID=x\nHOMELAB_SITE_URL=http://localhost:8080',
      env,
    );

    expect(Object.keys(env)).toEqual(['HOMELAB_SITE_URL']);
  });

  it('when a variable is already set, should keep the existing value', () => {
    const env: NodeJS.ProcessEnv = { HOMELAB_SITE_URL: 'https://real.example' };

    loadDevEnv('HOMELAB_SITE_URL=http://localhost:8080', env);

    expect(env.HOMELAB_SITE_URL).toBe('https://real.example');
  });

  it('when lines are comments, blank or have no value, should ignore them', () => {
    const env: NodeJS.ProcessEnv = {};

    loadDevEnv('# HOMELAB_SITE_URL=x\n\nHOMELAB_API_URL=\r\nlixo sem igual', env);

    expect(env).toEqual({});
  });
});
