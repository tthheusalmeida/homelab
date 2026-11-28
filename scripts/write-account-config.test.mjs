// `npm run test:release` também cobre o gerador da configuração da conta.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { buildAccountConfig, ENV_NAMES, OUTPUT, writeAccountConfig } from './write-account-config.mjs';

const KEY = Buffer.alloc(32, 9).toString('base64');
const VALID = {
  [ENV_NAMES.siteUrl]: 'https://homelab.exemplo/',
  [ENV_NAMES.firebaseApiKey]: 'AIza-web-key',
  [ENV_NAMES.signingPublicKey]: KEY,
};
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'account-config-'));
const read = (root) => JSON.parse(fs.readFileSync(path.join(root, OUTPUT), 'utf8'));

test('when every variable is valid, should build the config without the trailing slash', () => {
  const { config, errors } = buildAccountConfig(VALID);

  assert.deepEqual(errors, []);
  assert.deepEqual(config, {
    siteUrl: 'https://homelab.exemplo',
    firebaseApiKey: 'AIza-web-key',
    signingPublicKey: KEY,
  });
});

test('when a required variable is missing, should name it in the errors', () => {
  const { errors } = buildAccountConfig({ ...VALID, [ENV_NAMES.firebaseApiKey]: '' });

  assert.equal(errors.length, 1);
  assert.match(errors[0], /HOMELAB_FIREBASE_API_KEY/);
});

test('when the site is plain http, should refuse it', () => {
  const { errors } = buildAccountConfig({ ...VALID, [ENV_NAMES.siteUrl]: 'http://homelab.exemplo' });

  assert.match(errors.join(), /https/);
});

test('when the public key has the wrong size or is not base64, should refuse it', () => {
  for (const key of ['AAAA', '***', Buffer.alloc(64).toString('base64')]) {
    const { errors } = buildAccountConfig({ ...VALID, [ENV_NAMES.signingPublicKey]: key });

    assert.match(errors.join(), /Ed25519/, key);
  }
});

test('when strict and valid, should write the file', () => {
  const root = tmp();

  assert.equal(writeAccountConfig({ env: VALID, root, optional: false }).written, true);
  assert.equal(read(root).siteUrl, 'https://homelab.exemplo');
});

test('when strict and something is missing, should fail without writing', () => {
  const root = tmp();

  assert.throws(() => writeAccountConfig({ env: {}, root, optional: false }), /não está definida/);
  assert.equal(fs.existsSync(path.join(root, OUTPUT)), false);
});

test('when optional and nothing is set, should write an empty config so the build still works', () => {
  const root = tmp();

  assert.equal(writeAccountConfig({ env: {}, root, optional: true }).written, false);
  assert.deepEqual(read(root), {});
});

test('when optional, nothing is set and a config exists, should keep it', () => {
  const root = tmp();

  writeAccountConfig({ env: VALID, root, optional: false });
  writeAccountConfig({ env: {}, root, optional: true });

  assert.equal(read(root).firebaseApiKey, 'AIza-web-key');
});

test('when optional but a value is invalid, should still fail', () => {
  const root = tmp();
  const env = { ...VALID, [ENV_NAMES.signingPublicKey]: 'AAAA' };

  assert.throws(() => writeAccountConfig({ env, root, optional: true }), /Ed25519/);
});
