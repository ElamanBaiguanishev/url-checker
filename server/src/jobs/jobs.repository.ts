import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { JobDetails, JobStats, JobStatus, JobSummary, UrlResult } from '@url-checker/shared';

/** Internal record. `results` objects are mutated in place by the workers. */
export interface JobRecord {
  id: string;
  status: JobStatus;
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
  results: UrlResult[];
}

/**
 * In-memory storage, as required by the task. It is a separate class rather than a
 * field on the controller so that swapping it for a real database would be a
 * one-file change: nothing outside this class knows that a `Map` is involved.
 */
@Injectable()
export class JobsRepository {
  private readonly jobs = new Map<string, JobRecord>();

  create(urls: string[]): JobRecord {
    const job: JobRecord = {
      id: randomUUID(),
      status: 'pending',
      createdAt: new Date().toISOString(),
      results: urls.map((url) => ({ url, status: 'pending' })),
    };

    this.jobs.set(job.id, job);
    return job;
  }

  findById(id: string): JobRecord | undefined {
    return this.jobs.get(id);
  }

  /** Newest first — the client renders the list as-is. */
  findAll(): JobRecord[] {
    return [...this.jobs.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
}

/**
 * Stats are derived from `results` on every read instead of being incremented
 * alongside them. One source of truth means the counters cannot drift, and the
 * sum over statuses always equals `total`.
 */
export function buildStats(results: UrlResult[]): JobStats {
  const stats: JobStats = { total: results.length, pending: 0, inProgress: 0, done: 0, error: 0, cancelled: 0 };

  for (const item of results) {
    switch (item.status) {
      case 'pending':
        stats.pending += 1;
        break;
      case 'in_progress':
        stats.inProgress += 1;
        break;
      case 'done':
        stats.done += 1;
        break;
      case 'error':
        stats.error += 1;
        break;
      case 'cancelled':
        stats.cancelled += 1;
        break;
    }
  }

  return stats;
}

export function toSummary(job: JobRecord): JobSummary {
  return {
    id: job.id,
    status: job.status,
    createdAt: job.createdAt,
    startedAt: job.startedAt,
    finishedAt: job.finishedAt,
    stats: buildStats(job.results),
  };
}

export function toDetails(job: JobRecord): JobDetails {
  return { ...toSummary(job), results: job.results.map((item) => ({ ...item })) };
}
