import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { JsonFile } from '../storage/json-file';

import { AccountStore, type SessionSecrets } from './account-store';

function fakeSecrets(): SessionSecrets & { saved: string | null } {
  const secrets = {
    saved: null as string | null,
    get: async () => secrets.saved,
    set: async (_key: 'account.refreshToken', value: string) => {
      secrets.saved = value;
    },
    remove: () => {
      secrets.saved = null;
    },
  };

  return secrets;
}

describe('AccountStore', () => {
  let dir: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'account-store-'));
  });

  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  const create = (secrets = fakeSecrets()) => ({
    secrets,
    store: new AccountStore(new JsonFile(path.join(dir, 'account.json')), secrets),
  });

  it('when a profile is saved, should return it and forget it on sign out', () => {
    const { store } = create();

    store.saveProfile({ name: 'Ana', photoUrl: 'https://foto.test/a.jpg' });
    expect(store.profile()).toEqual({ name: 'Ana', photoUrl: 'https://foto.test/a.jpg' });

    store.clear();
    expect(store.profile()).toBeNull();
  });

  it('when nothing was saved, should return empty values', () => {
    const { store } = create();

    expect(store.signed()).toBeNull();
    expect(store.lastSeenMs()).toBe(0);
  });

  it('when the signed answer is saved, should read it back in a new instance', () => {
    create().store.saveSigned('a.b');

    expect(create().store.signed()).toBe('a.b');
  });

  it('when the refresh token is saved, should keep it only in the secrets (never in the JSON)', async () => {
    const { store, secrets } = create();

    await store.saveRefreshToken('secret-token');

    expect(await store.refreshToken()).toBe('secret-token');
    expect(fs.existsSync(path.join(dir, 'account.json'))).toBe(false);
    expect(secrets.saved).toBe('secret-token');
  });

  it('when markSeen receives an earlier time, should never move the clock back', () => {
    const { store } = create();

    store.markSeen(5000);
    store.markSeen(1000);

    expect(store.lastSeenMs()).toBe(5000);
  });

  it('when clearing the session, should erase token and answer but keep the clock', async () => {
    const { store, secrets } = create();

    await store.saveRefreshToken('t');
    store.saveSigned('a.b');
    store.markSeen(7000);
    store.clear();

    expect(secrets.saved).toBeNull();
    expect(store.signed()).toBeNull();
    expect(store.lastSeenMs()).toBe(7000);
  });

  it('when the JSON file is corrupt, should behave as if it were empty', () => {
    fs.writeFileSync(path.join(dir, 'account.json'), '{not json');

    expect(create().store.signed()).toBeNull();
  });
});
