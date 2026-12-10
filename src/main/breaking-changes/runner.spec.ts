import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { runBreakingChanges, STATE_FILE } from './runner';
import type { BreakingChange, BreakingChangeContext, BreakingChangesState } from './types';

describe('main/breaking-changes/runner', () => {
  let dir: string;
  let context: BreakingChangeContext;

  const change = (id: string, run: BreakingChange['run']): BreakingChange => ({
    id,
    since: '0.3.0',
    description: id,
    run,
  });
  const ok = (): ReturnType<BreakingChange['run']> => ({ applied: true, warnings: [] });
  const readState = (): BreakingChangesState =>
    JSON.parse(
      fs.readFileSync(path.join(context.userDataDir, STATE_FILE), 'utf8'),
    ) as BreakingChangesState;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zettel-bc-'));
    context = {
      appDataDir: path.join(dir, 'appdata'),
      documentsDir: path.join(dir, 'docs'),
      userDataDir: path.join(dir, 'appdata', 'Zettel'),
      dataRootDir: path.join(dir, 'docs', 'Zettel'),
      platform: process.platform,
      log: () => undefined,
    };
  });

  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('when a change is new, should run it once and record id, date and app version', () => {
    const run = jest.fn(ok);

    const result = runBreakingChanges({
      changes: [change('a', run)],
      appVersion: '0.3.0',
      context,
      now: () => new Date('2026-12-10T12:00:00.000Z'),
    });

    expect(run).toHaveBeenCalledTimes(1);
    expect(result.applied).toStrictEqual(['a']);
    expect(readState().applied).toStrictEqual([
      { id: 'a', at: '2026-12-10T12:00:00.000Z', appVersion: '0.3.0' },
    ]);
  });

  it('when the change was already applied, should not run it again', () => {
    const run = jest.fn(ok);
    const options = { changes: [change('a', run)], appVersion: '0.3.0', context };

    runBreakingChanges(options);
    const second = runBreakingChanges(options);

    expect(run).toHaveBeenCalledTimes(1);
    expect(second.applied).toStrictEqual([]);
  });

  it('when a later version adds another change, should run only the new one', () => {
    const first = jest.fn(ok);
    const second = jest.fn(ok);

    runBreakingChanges({ changes: [change('a', first)], appVersion: '0.3.0', context });
    runBreakingChanges({
      changes: [change('a', first), change('b', second)],
      appVersion: '0.4.0',
      context,
    });

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    expect(readState().applied.map((entry) => entry.id)).toStrictEqual(['a', 'b']);
  });

  it('when changes are listed, should run them in the listed order', () => {
    const order: string[] = [];

    runBreakingChanges({
      changes: [
        change('a', () => (order.push('a'), ok())),
        change('b', () => (order.push('b'), ok())),
      ],
      appVersion: '0.3.0',
      context,
    });

    expect(order).toStrictEqual(['a', 'b']);
  });

  it('when a change could not finish, should not record it, keep the old folders and retry next time', () => {
    const old = { userData: path.join(dir, 'old-user'), root: path.join(dir, 'old-root') };
    const run = jest.fn<ReturnType<BreakingChange['run']>, []>(() => ({
      applied: false,
      warnings: ['sem permissão'],
      useUserDataDir: old.userData,
      useDataRootDir: old.root,
    }));
    const options = { changes: [change('a', run)], appVersion: '0.3.0', context };

    const first = runBreakingChanges(options);
    const second = runBreakingChanges(options);

    expect(first).toMatchObject({
      userDataDir: old.userData,
      dataRootDir: old.root,
      applied: [],
      warnings: ['sem permissão'],
    });
    expect(run).toHaveBeenCalledTimes(2);
    expect(second.applied).toStrictEqual([]);
  });

  it('when a change throws, should not break the app, warn, and still run the next change', () => {
    const next = jest.fn(ok);

    const result = runBreakingChanges({
      changes: [
        change('a', () => {
          throw new Error('disco cheio');
        }),
        change('b', next),
      ],
      appVersion: '0.3.0',
      context,
    });

    expect(next).toHaveBeenCalledTimes(1);
    expect(result.applied).toStrictEqual(['b']);
    expect(result.warnings.join(' ')).toContain('disco cheio');
  });

  it('when the state file is unreadable, should start over instead of failing', () => {
    fs.mkdirSync(context.userDataDir, { recursive: true });
    fs.writeFileSync(path.join(context.userDataDir, STATE_FILE), '{ não é json');

    const result = runBreakingChanges({ changes: [change('a', ok)], appVersion: '0.3.0', context });

    expect(result.applied).toStrictEqual(['a']);
  });
});
