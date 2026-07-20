import type { UrlResult } from '@url-checker/shared';

import { config } from '../config';
import { JobRunnerService } from './job-runner.service';
import type { UrlCheckerService } from './url-checker.service';

function makeResults(count: number): UrlResult[] {
  return Array.from({ length: count }, (_, i) => ({
    url: `https://example.com/${i}`,
    status: 'pending' as const,
  }));
}

/** Stub checker: no network, just a measurable amount of time in flight. */
function makeChecker(durationMs: number, tracker: { active: number; peak: number; started: number }) {
  return {
    async check(item: UrlResult, signal: AbortSignal): Promise<void> {
      tracker.started += 1;
      tracker.active += 1;
      tracker.peak = Math.max(tracker.peak, tracker.active);
      item.status = 'in_progress';

      try {
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(resolve, durationMs);
          signal.addEventListener(
            'abort',
            () => {
              clearTimeout(timer);
              item.status = 'cancelled';
              reject(new Error('job cancelled'));
            },
            { once: true },
          );
        });
        item.status = 'done';
        item.httpCode = 200;
      } finally {
        tracker.active -= 1;
      }
    },
  } as unknown as UrlCheckerService;
}

describe('JobRunnerService', () => {
  it(`never runs more than ${config.concurrency} checks at the same time`, async () => {
    const tracker = { active: 0, peak: 0, started: 0 };
    const runner = new JobRunnerService(makeChecker(20, tracker));
    const results = makeResults(37);

    await runner.run(results, new AbortController().signal);

    expect(tracker.peak).toBe(config.concurrency);
    expect(results.every((item) => item.status === 'done')).toBe(true);
  });

  it('stops pulling new URLs once the job is aborted', async () => {
    const tracker = { active: 0, peak: 0, started: 0 };
    const runner = new JobRunnerService(makeChecker(50, tracker));
    const results = makeResults(100);
    const controller = new AbortController();

    const run = runner.run(results, controller.signal);
    setTimeout(() => controller.abort(), 60);
    await run;

    // Roughly two rounds of 5 workers got started; the other ~90 never began.
    expect(tracker.started).toBeLessThan(30);
    expect(tracker.active).toBe(0);
    expect(results.filter((item) => item.status === 'cancelled').length).toBeGreaterThan(50);
    expect(results.some((item) => item.status === 'pending')).toBe(false);
  });
});
