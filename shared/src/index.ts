/**
 * Contract between the API and the web client.
 * Both workspaces import these types, so a change in the API shape breaks the
 * client build instead of breaking at runtime.
 */

export type JobStatus = 'pending' | 'running' | 'completed' | 'cancelled';

export type UrlStatus = 'pending' | 'in_progress' | 'done' | 'error' | 'cancelled';

export interface UrlResult {
  url: string;
  status: UrlStatus;
  /** HTTP status code of the HEAD response, present when status is 'done'. */
  httpCode?: number;
  /** Human readable failure reason, present when status is 'error'. */
  error?: string;
  /** Wall time of the HEAD request itself, artificial delay excluded. */
  durationMs?: number;
}

export interface JobStats {
  total: number;
  pending: number;
  inProgress: number;
  done: number;
  error: number;
  cancelled: number;
}

/** Shape returned by `GET /api/jobs` — no per-URL results. */
export interface JobSummary {
  id: string;
  status: JobStatus;
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
  stats: JobStats;
}

/** Shape returned by `GET /api/jobs/:id` and `POST /api/jobs`. */
export interface JobDetails extends JobSummary {
  results: UrlResult[];
}

export interface CreateJobResponse {
  jobId: string;
  job: JobDetails;
}

export const TERMINAL_JOB_STATUSES: readonly JobStatus[] = ['completed', 'cancelled'];

export function isTerminal(status: JobStatus): boolean {
  return TERMINAL_JOB_STATUSES.includes(status);
}

/** Mirrors the server-side validation limits so the UI can fail fast. */
export const MAX_URLS_PER_JOB = 100;
export const CONCURRENCY_PER_JOB = 5;
