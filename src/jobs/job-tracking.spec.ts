import type { JobStatusId } from '../shared/contracts/jobs';

import { JobTracking, type JobLookup } from './job-tracking';

function setup() {
  const jobs = new Map<string, { type: string; status: JobStatusId }>();
  const lookup: JobLookup = { find: (id) => jobs.get(id) ?? null };
  let tick: (() => void) | null = null;
  const timers = {
    set: jest.fn((run: () => void) => {
      tick = run;

      return 'timer';
    }),
    clear: jest.fn(() => {
      tick = null;
    }),
  };

  return {
    jobs,
    timers,
    tracking: new JobTracking(lookup, timers, 1000),
    advance: () => tick?.(),
  };
}

describe('JobTracking.featureOf', () => {
  it.each([
    ['pdf-to-summary', 'summary'],
    ['video-to-transcript', 'videoTranscription'],
    ['video-to-summary', 'videoSummary'],
  ])('when the job is %s, should map it to the %s quota feature', (type, feature) => {
    const { jobs, tracking } = setup();

    jobs.set('j', { type, status: 'failed' });

    expect(tracking.featureOf('j')).toBe(feature);
  });

  it('when the job does not exist or has an unknown type, should answer null', () => {
    const { jobs, tracking } = setup();

    jobs.set('x', { type: 'other', status: 'failed' });

    expect(tracking.featureOf('x')).toBeNull();
    expect(tracking.featureOf('missing')).toBeNull();
  });
});

describe('JobTracking.watch', () => {
  it('when the job completes, should report completed and stop polling', () => {
    const { jobs, tracking, advance, timers } = setup();
    const onEnd = jest.fn();

    jobs.set('j', { type: 'pdf-to-summary', status: 'running' });
    tracking.watch('j', onEnd);
    expect(onEnd).not.toHaveBeenCalled();

    jobs.get('j')!.status = 'completed';
    advance();

    expect(onEnd).toHaveBeenCalledWith(true);
    expect(timers.clear).toHaveBeenCalledTimes(1);
  });

  it.each([['failed' as const], [null]])(
    'when the job ends as %s (failed, canceled or gone), should report not completed',
    (status) => {
      const { jobs, tracking, advance } = setup();
      const onEnd = jest.fn();

      jobs.set('j', { type: 'pdf-to-summary', status: 'running' });
      tracking.watch('j', onEnd);

      if (status === null) {
        jobs.delete('j');
      } else {
        jobs.get('j')!.status = status;
      }

      advance();

      expect(onEnd).toHaveBeenCalledWith(false);
    },
  );

  it('when the job already ended before watching, should report right away', () => {
    const { jobs, tracking } = setup();
    const onEnd = jest.fn();

    jobs.set('j', { type: 'pdf-to-summary', status: 'completed' });
    tracking.watch('j', onEnd);

    expect(onEnd).toHaveBeenCalledWith(true);
  });

  it('when the job is still pending, should keep polling and report only once', () => {
    const { jobs, tracking, advance } = setup();
    const onEnd = jest.fn();

    jobs.set('j', { type: 'pdf-to-summary', status: 'pending' });
    tracking.watch('j', onEnd);
    advance();
    advance();
    jobs.get('j')!.status = 'completed';
    advance();
    advance();

    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});
