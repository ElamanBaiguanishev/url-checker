import { CONCURRENCY_PER_JOB, MAX_URLS_PER_JOB } from '@url-checker/shared';

function intFromEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export const config = {
  port: intFromEnv('PORT', 3000),
  /** Hard cap of simultaneous HEAD requests inside a single job. */
  concurrency: intFromEnv('CONCURRENCY', CONCURRENCY_PER_JOB),
  /** Artificial delay before each URL, uniform in [0, maxDelayMs]. Set to 0 in tests. */
  maxDelayMs: intFromEnv('MAX_DELAY_MS', 10_000),
  /** Own timeout on top of the HEAD request, so a hanging host cannot stall a worker. */
  requestTimeoutMs: intFromEnv('REQUEST_TIMEOUT_MS', 10_000),
  maxUrlsPerJob: intFromEnv('MAX_URLS_PER_JOB', MAX_URLS_PER_JOB),
};
