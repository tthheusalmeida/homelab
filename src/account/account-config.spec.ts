import { AccountEnv, isBypassEnabled, parseAccountConfig } from './account-config';

const KEY = Buffer.alloc(32, 7).toString('base64');
const FILE = {
  siteUrl: 'https://homelab.exemplo/',
  firebaseApiKey: 'AIza-public-web-key',
  signingPublicKey: KEY,
};

describe('parseAccountConfig', () => {
  it('when the file is complete, should derive the API address from the site', () => {
    expect(parseAccountConfig(FILE, { packaged: true, env: {} })).toEqual({
      siteUrl: 'https://homelab.exemplo',
      apiUrl: 'https://homelab.exemplo/api',
      firebaseApiKey: 'AIza-public-web-key',
      signingPublicKey: KEY,
    });
  });

  it('when the app is installed, should ignore environment variables', () => {
    const env = { [AccountEnv.SITE_URL]: 'https://evil.example' };

    expect(parseAccountConfig(FILE, { packaged: true, env })?.siteUrl).toBe(
      'https://homelab.exemplo',
    );
  });

  it('when running unpackaged, should let the environment override the file', () => {
    const env = { [AccountEnv.SITE_URL]: 'http://localhost:8080' };

    expect(parseAccountConfig(FILE, { packaged: false, env })?.apiUrl).toBe(
      'http://localhost:8080/api',
    );
  });

  it('when the installed app points to plain http, should refuse the configuration', () => {
    expect(
      parseAccountConfig(
        { ...FILE, siteUrl: 'http://localhost:8080' },
        { packaged: true, env: {} },
      ),
    ).toBeNull();
  });

  it('when unpackaged points to http on a remote host, should refuse the configuration', () => {
    expect(
      parseAccountConfig(
        { ...FILE, siteUrl: 'http://homelab.exemplo' },
        { packaged: false, env: {} },
      ),
    ).toBeNull();
  });

  it.each([
    ['no file', null],
    ['no Firebase key', { ...FILE, firebaseApiKey: '' }],
    ['a public key with the wrong size', { ...FILE, signingPublicKey: 'AAAA' }],
    ['a public key that is not base64', { ...FILE, signingPublicKey: '***' }],
  ])('when there is %s, should return null', (_name, file) => {
    expect(parseAccountConfig(file, { packaged: true, env: {} })).toBeNull();
  });
});

describe('isBypassEnabled', () => {
  const env = { [AccountEnv.BYPASS]: '1' };

  it('when unpackaged and the flag is set, should enable the bypass', () => {
    expect(isBypassEnabled(env, false)).toBe(true);
  });

  it('when the app is installed, should never enable the bypass', () => {
    expect(isBypassEnabled(env, true)).toBe(false);
  });

  it('when the flag is not "1", should keep it disabled', () => {
    expect(isBypassEnabled({ [AccountEnv.BYPASS]: 'true' }, false)).toBe(false);
  });
});
