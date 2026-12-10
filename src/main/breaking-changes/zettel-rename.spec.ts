import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { rewritePaths } from './fs-sync';
import { runBreakingChanges, STATE_FILE } from './runner';
import { LegacyNames, zettelRename } from './zettel-rename';
import type { BreakingChangeContext } from './types';

describe('main/breaking-changes/zettel-rename', () => {
  let dir: string;
  let context: BreakingChangeContext;
  let legacyUserData: string;
  let legacyRoot: string;

  const write = (file: string, content: string) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content, 'utf8');
  };
  const read = (file: string) => fs.readFileSync(file, 'utf8');
  const run = () => runBreakingChanges({ changes: [zettelRename], appVersion: '0.3.0', context });

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zettel-rename-'));
    context = {
      appDataDir: path.join(dir, 'appdata'),
      documentsDir: path.join(dir, 'docs'),
      userDataDir: path.join(dir, 'appdata', 'zettel'),
      dataRootDir: path.join(dir, 'docs', 'Zettel'),
      platform: process.platform,
      log: () => undefined,
    };
    legacyUserData = path.join(context.appDataDir, LegacyNames.userDataFolder);
    legacyRoot = path.join(context.documentsDir, LegacyNames.dataRootFolder);
  });

  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('when the user had HomeLab data, should move both folders to the Zettel names', () => {
    write(path.join(legacyUserData, 'secrets.json'), '{"k":"v"}');
    write(path.join(legacyRoot, 'library', 'a.md'), '# a');
    write(path.join(legacyRoot, 'config', 'settings.json'), '{}');

    const result = run();

    expect(result.applied).toStrictEqual([zettelRename.id]);
    expect(result.warnings).toStrictEqual([]);
    expect(read(path.join(context.userDataDir, 'secrets.json'))).toBe('{"k":"v"}');
    expect(read(path.join(context.dataRootDir, 'library', 'a.md'))).toBe('# a');
    expect(fs.existsSync(legacyUserData)).toBe(false);
    expect(fs.existsSync(legacyRoot)).toBe(false);
  });

  it('when the settings point into the old root, should rewrite them to the new root (escaped and plain)', () => {
    const settings = path.join(legacyRoot, 'config', 'settings.json');
    const library = path.join(legacyRoot, 'library');

    write(settings, JSON.stringify({ paths: { libraryDir: library }, other: 'x' }));
    write(
      path.join(legacyRoot, 'data', 'jobs.json'),
      `{"file":"${library.replace(/\\/g, '/')}/a.md"}`,
    );

    run();

    const newLibrary = path.join(context.dataRootDir, 'library');

    expect(
      JSON.parse(read(path.join(context.dataRootDir, 'config', 'settings.json'))),
    ).toStrictEqual({
      paths: { libraryDir: newLibrary },
      other: 'x',
    });
    expect(read(path.join(context.dataRootDir, 'data', 'jobs.json'))).toBe(
      `{"file":"${newLibrary.replace(/\\/g, '/')}/a.md"}`,
    );
  });

  it('when the settings point to a library outside the old root, should leave that path alone', () => {
    const outside = path.join(dir, 'minha-biblioteca');

    write(
      path.join(legacyRoot, 'config', 'settings.json'),
      JSON.stringify({ paths: { libraryDir: outside } }),
    );

    run();

    expect(
      JSON.parse(read(path.join(context.dataRootDir, 'config', 'settings.json'))).paths.libraryDir,
    ).toBe(outside);
  });

  it('when a component state points into the old user data, should rewrite it', () => {
    write(
      path.join(legacyUserData, 'components.json'),
      JSON.stringify({ model: path.join(legacyUserData, 'components', 'models', 'm.bin') }),
    );

    run();

    expect(JSON.parse(read(path.join(context.userDataDir, 'components.json'))).model).toBe(
      path.join(context.userDataDir, 'components', 'models', 'm.bin'),
    );
  });

  it('when it is a fresh install, should do nothing and still record the change as applied', () => {
    const result = run();

    expect(result.applied).toStrictEqual([zettelRename.id]);
    expect(fs.existsSync(context.dataRootDir)).toBe(false);
    expect(fs.existsSync(path.join(context.userDataDir, STATE_FILE))).toBe(true);
  });

  it('when run again after migrating, should not touch anything', () => {
    write(path.join(legacyRoot, 'library', 'a.md'), '# a');
    run();
    write(path.join(context.dataRootDir, 'library', 'b.md'), '# b');

    const second = run();

    expect(second.applied).toStrictEqual([]);
    expect(read(path.join(context.dataRootDir, 'library', 'b.md'))).toBe('# b');
  });

  it('when the new folder is only an empty skeleton, should replace it with the old data', () => {
    write(path.join(legacyRoot, 'library', 'a.md'), '# a');
    fs.mkdirSync(path.join(context.dataRootDir, 'library'), { recursive: true });
    fs.mkdirSync(path.join(context.dataRootDir, 'inbox'), { recursive: true });

    const result = run();

    expect(result.warnings).toStrictEqual([]);
    expect(read(path.join(context.dataRootDir, 'library', 'a.md'))).toBe('# a');
  });

  it('when the new folder already has files, should keep using the old one, warn, and not record the change', () => {
    write(path.join(legacyRoot, 'library', 'a.md'), '# antigo');
    write(path.join(context.dataRootDir, 'library', 'b.md'), '# novo');

    const result = run();

    expect(result.dataRootDir).toBe(legacyRoot);
    expect(result.applied).toStrictEqual([]);
    expect(result.warnings).toHaveLength(1);
    expect(read(path.join(legacyRoot, 'library', 'a.md'))).toBe('# antigo');
    expect(read(path.join(context.dataRootDir, 'library', 'b.md'))).toBe('# novo');
  });

  it('when the system refuses the move (destination not writable), should keep the old folder and retry next time', () => {
    const blocker = path.join(dir, 'blocker');

    write(path.join(legacyUserData, 'settings.json'), '{}');
    // um arquivo onde deveria haver a pasta-pai do destino: criar o destino falha de verdade
    write(blocker, 'x');
    context.userDataDir = path.join(blocker, 'zettel');

    const result = run();

    expect(result.userDataDir).toBe(legacyUserData);
    expect(result.applied).toStrictEqual([]);
    expect(result.warnings).toHaveLength(1);
    expect(fs.existsSync(path.join(legacyUserData, 'settings.json'))).toBe(true);

    fs.rmSync(blocker);

    expect(run().applied).toStrictEqual([zettelRename.id]);
    expect(fs.existsSync(path.join(context.userDataDir, 'settings.json'))).toBe(true);
  });
});

describe('main/breaking-changes/rewritePaths', () => {
  it('when the old path is only a prefix of another name, should not rewrite it', () => {
    const text = '{"a":"C:\\\\Docs\\\\HomeLabX\\\\a","b":"C:\\\\Docs\\\\HomeLab\\\\a"}';

    expect(
      rewritePaths(text, [{ from: 'C:\\Docs\\HomeLab', to: 'C:\\Docs\\Zettel' }], 'win32'),
    ).toBe('{"a":"C:\\\\Docs\\\\HomeLabX\\\\a","b":"C:\\\\Docs\\\\Zettel\\\\a"}');
  });

  it('when on Windows, should match the old path ignoring letter case', () => {
    expect(
      rewritePaths(
        '"c:/docs/homelab/x"',
        [{ from: 'C:\\Docs\\HomeLab', to: 'C:\\Docs\\Zettel' }],
        'win32',
      ),
    ).toBe('"C:/Docs/Zettel/x"');
  });
});
