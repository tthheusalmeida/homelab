import * as path from 'node:path';

import {
  resolveBinDir,
  resolveDataRoot,
  resolveFrontDist,
  resolveResourcesDir,
  resolveUserDataDir,
} from './paths';

const root = path.resolve('/projects/desktop');

describe('resolveFrontDist', () => {
  it('when HOMELAB_FRONT_DIST_DIR is not set, should use dist-renderer inside the project', () => {
    expect(resolveFrontDist(root, {})).toBe(path.join(root, 'dist-renderer'));
  });

  it('when HOMELAB_FRONT_DIST_DIR is set, should use it', () => {
    expect(resolveFrontDist(root, { HOMELAB_FRONT_DIST_DIR: '/x/dist' })).toBe('/x/dist');
  });
});

describe('resolveBinDir', () => {
  it('when on Windows in development, should point to resources/bin/<platform>-<arch>', () => {
    expect(resolveBinDir(path.join(root, 'resources'), 'win32', 'x64', '/user', false)).toBe(
      path.join(root, 'resources', 'bin', 'win32-x64'),
    );
  });
});

describe('resolveBinDir outside Windows', () => {
  it('when on Linux, should point to the user data folder, which is writable (the AppImage is not)', () => {
    expect(resolveBinDir('/app/resources', 'linux', 'x64', '/home/u/.config/homelab')).toBe(
      path.join('/home/u/.config/homelab', 'bin', 'linux-x64'),
    );
  });
});

describe('resolveResourcesDir', () => {
  it('when running in development, should use the resources folder of the project', () => {
    expect(resolveResourcesDir(root, false, '/app/resources')).toBe(path.join(root, 'resources'));
  });

  it('when running packaged, should use the resources path next to the executable', () => {
    expect(resolveResourcesDir(root, true, '/app/resources')).toBe('/app/resources');
  });
});

describe('resolveBinDir packaged', () => {
  it('when installed on Windows, should point to the user data folder so updates keep the components', () => {
    const resources = path.resolve('/app/resources');

    expect(resolveBinDir(resources, 'win32', 'x64', '/user')).toBe(
      path.join('/user', 'bin', 'win32-x64'),
    );
  });
});

describe('resolveUserDataDir', () => {
  it('when HOMELAB_USER_DATA_DIR is not set, should use the Zettel folder inside the app data folder', () => {
    expect(resolveUserDataDir('/home/u/.config', {})).toBe(path.join('/home/u/.config', 'zettel'));
  });

  it('when HOMELAB_USER_DATA_DIR is set, should use it', () => {
    expect(resolveUserDataDir('/home/u/.config', { HOMELAB_USER_DATA_DIR: '/x/user' })).toBe(
      '/x/user',
    );
  });
});

describe('resolveDataRoot', () => {
  it('when HOMELAB_DATA_ROOT_DIR is not set, should use Zettel inside Documents', () => {
    expect(resolveDataRoot('/docs', {})).toBe(path.join('/docs', 'Zettel'));
  });

  it('when HOMELAB_DATA_ROOT_DIR is set, should use it', () => {
    expect(resolveDataRoot('/docs', { HOMELAB_DATA_ROOT_DIR: '/x/root' })).toBe('/x/root');
  });
});
