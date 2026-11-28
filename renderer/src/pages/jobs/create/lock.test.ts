import { describe, expect, it } from 'vitest';

import type { AccountDaily } from '#shared/contracts/account';

import { jobTypeLock } from './lock';

const NO_USE: AccountDaily['byFeature'] = {
  summary: 0,
  infographic: 0,
  mindmap: 0,
  videoTranscription: 0,
  videoSummary: 0,
};

const trial = (overrides: Partial<AccountDaily> = {}): AccountDaily => ({
  limit: 1,
  used: 0,
  byFeature: NO_USE,
  inProgress: false,
  ...overrides,
});

describe('jobTypeLock', () => {
  it('when nothing was used and nothing is running, should not lock any card', () => {
    expect(jobTypeLock('pdf-to-summary', trial())).toBeNull();
    expect(jobTypeLock('video-to-transcript', trial())).toBeNull();
    expect(jobTypeLock('video-to-summary', trial())).toBeNull();
  });

  it('when a creation is running, should lock every card as in progress', () => {
    const daily = trial({ inProgress: true });

    expect(jobTypeLock('pdf-to-summary', daily)).toBe('in-progress');
    expect(jobTypeLock('video-to-transcript', daily)).toBe('in-progress');
  });

  it('when the quota of one kind was used, should lock only that card', () => {
    const daily = trial({ used: 1, byFeature: { ...NO_USE, summary: 1 } });

    expect(jobTypeLock('pdf-to-summary', daily)).toBe('quota');
    expect(jobTypeLock('video-to-summary', daily)).toBeNull();
  });

  it('when a creation runs and the quota is also used, should say in progress first', () => {
    const daily = trial({ inProgress: true, byFeature: { ...NO_USE, summary: 1 } });

    expect(jobTypeLock('pdf-to-summary', daily)).toBe('in-progress');
  });

  it('when on Pro (no limit), should never lock', () => {
    const daily = trial({ limit: null, inProgress: true, byFeature: { ...NO_USE, summary: 9 } });

    expect(jobTypeLock('pdf-to-summary', daily)).toBeNull();
  });

  it('when the count is unknown or the type has no quota, should not lock', () => {
    expect(jobTypeLock('pdf-to-summary', null)).toBeNull();
    expect(jobTypeLock('pdf-to-summary', undefined)).toBeNull();
    expect(jobTypeLock('other-type', trial({ inProgress: true }))).toBeNull();
  });
});
