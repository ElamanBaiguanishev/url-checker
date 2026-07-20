import { Injectable, Logger } from '@nestjs/common';
import type { UrlResult } from '@url-checker/shared';

import { config } from '../config';
import { UrlCheckerService } from './url-checker.service';

@Injectable()
export class JobRunnerService {
  private readonly logger = new Logger(JobRunnerService.name);

  constructor(private readonly urlChecker: UrlCheckerService) {}

  /**
   * Fixed pool of `config.concurrency` workers pulling from a shared cursor.
   *
   * Deliberately not `Promise.all(urls.map(check))`: that fires every request at
   * once. Here at most N checks are in flight at any moment, and a worker that
   * finishes early immediately picks up the next URL instead of waiting for the
   * slowest member of a batch (which is what a naive chunked loop would do).
   */
  async run(results: UrlResult[], signal: AbortSignal): Promise<void> {
    let cursor = 0;
    const next = (): UrlResult | null => (cursor < results.length ? results[cursor++] : null);

    let active = 0;
    let peak = 0;

    const worker = async (): Promise<void> => {
      for (let item = next(); item !== null; item = next()) {
        if (signal.aborted) {
          // Drain the queue without starting new work: everything left is cancelled.
          item.status = 'cancelled';
          continue;
        }

        active += 1;
        peak = Math.max(peak, active);
        try {
          await this.urlChecker.check(item, signal);
        } catch {
          // check() only throws on cancellation; the item already carries its status.
        } finally {
          active -= 1;
        }
      }
    };

    await Promise.all(Array.from({ length: config.concurrency }, () => worker()));

    this.logger.log(
      `Processed ${results.length} url(s), peak concurrency ${peak}/${config.concurrency}`,
    );
  }
}
