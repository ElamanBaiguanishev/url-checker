import { Injectable, Logger } from '@nestjs/common';
import type { UrlResult } from '@url-checker/shared';

import { config } from '../config';
import { isAbortError, sleep } from '../common/sleep';

@Injectable()
export class UrlCheckerService {
  private readonly logger = new Logger(UrlCheckerService.name);

  /**
   * Runs one URL to a terminal state. Mutates `item` in place — the job holds the
   * same object, so `GET /api/jobs/:id` sees progress without extra bookkeeping.
   *
   * Never throws: a failed URL is a result, not a crashed worker. The only case
   * that propagates is job cancellation, which the pool uses to stop early.
   */
  async check(item: UrlResult, jobSignal: AbortSignal): Promise<void> {
    item.status = 'in_progress';

    try {
      // Requirement from the spec: emulate slow work with a 0-10s delay.
      await sleep(Math.floor(Math.random() * (config.maxDelayMs + 1)), jobSignal);
    } catch {
      item.status = 'cancelled';
      throw new Error('job cancelled');
    }

    const startedAt = Date.now();
    // Two independent reasons to abort: the user cancelled the job, or this single
    // request outlived its own timeout. Merging them keeps one signal for fetch.
    const timeout = AbortSignal.timeout(config.requestTimeoutMs);
    const signal = AbortSignal.any([jobSignal, timeout]);

    try {
      const response = await fetch(item.url, {
        method: 'HEAD',
        signal,
        redirect: 'follow',
      });

      item.httpCode = response.status;
      item.durationMs = Date.now() - startedAt;
      // 4xx/5xx are answers, not failures: a server replying 405 to HEAD is a
      // reachable server. Only transport-level problems become 'error'.
      item.status = 'done';
    } catch (error) {
      item.durationMs = Date.now() - startedAt;

      if (jobSignal.aborted) {
        // Cancellation is not the URL's fault — do not report it as an error.
        item.status = 'cancelled';
        throw new Error('job cancelled');
      }

      item.status = 'error';
      item.error = describeError(error, timeout.aborted);
      this.logger.debug(`HEAD ${item.url} failed: ${item.error}`);
    }
  }
}

function describeError(error: unknown, timedOut: boolean): string {
  if (timedOut) {
    return `Timeout after ${config.requestTimeoutMs} ms`;
  }
  if (isAbortError(error)) {
    return 'Request aborted';
  }

  // undici hides the useful part (ENOTFOUND, ECONNREFUSED, CERT_HAS_EXPIRED) in `cause`.
  const cause = (error as { cause?: unknown })?.cause;
  if (cause instanceof Error) {
    const code = (cause as Error & { code?: string }).code;
    return code ? `${code}: ${cause.message}` : cause.message;
  }

  return error instanceof Error ? error.message : String(error);
}
