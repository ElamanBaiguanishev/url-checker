import { setMaxListeners } from 'node:events';
import { ConflictException, Injectable, Logger, NotFoundException, OnModuleDestroy } from '@nestjs/common';
import { isTerminal, type JobDetails, type JobSummary } from '@url-checker/shared';

import { JobRunnerService } from './job-runner.service';
import { JobsRepository, toDetails, toSummary, type JobRecord } from './jobs.repository';

@Injectable()
export class JobsService implements OnModuleDestroy {
  private readonly logger = new Logger(JobsService.name);

  /** One controller per running job — the handle `DELETE` pulls to stop the work. */
  private readonly controllers = new Map<string, AbortController>();

  constructor(
    private readonly repository: JobsRepository,
    private readonly runner: JobRunnerService,
  ) {}

  /**
   * Registers the job and returns immediately; the pool keeps running in the
   * background. The HTTP response must not wait for ~10s delays to play out.
   */
  create(urls: string[]): JobDetails {
    const job = this.repository.create(urls);
    const controller = new AbortController();
    // Every worker attaches its own abort listeners (sleep + the merged fetch signal),
    // which trips Node's default limit of 10 and prints a false "memory leak" warning.
    setMaxListeners(0, controller.signal);
    this.controllers.set(job.id, controller);

    void this.execute(job, controller.signal);

    this.logger.log(`Job ${job.id} accepted with ${urls.length} url(s)`);
    return toDetails(job);
  }

  findAll(): JobSummary[] {
    return this.repository.findAll().map(toSummary);
  }

  findOne(id: string): JobDetails {
    return toDetails(this.getOrThrow(id));
  }

  /**
   * Cancels a job for real: aborting the signal interrupts the artificial delay and
   * the in-flight HEAD requests, and the workers stop pulling new URLs. Everything
   * that has not finished is marked `cancelled` (not `error` — it did not fail).
   *
   * An already finished job answers 409: the request cannot be honoured, and silently
   * returning 200 would hide a client-side bug.
   */
  cancel(id: string): JobDetails {
    const job = this.getOrThrow(id);

    if (isTerminal(job.status)) {
      throw new ConflictException(`Job is already ${job.status}`);
    }

    this.controllers.get(id)?.abort();
    this.finish(job, 'cancelled');

    this.logger.log(`Job ${job.id} cancelled`);
    return toDetails(job);
  }

  onModuleDestroy(): void {
    // Do not leave detached workers hammering the network while the process exits.
    for (const controller of this.controllers.values()) controller.abort();
  }

  private async execute(job: JobRecord, signal: AbortSignal): Promise<void> {
    job.status = 'running';
    job.startedAt = new Date().toISOString();

    try {
      await this.runner.run(job.results, signal);
    } catch (error) {
      this.logger.error(`Job ${job.id} crashed: ${String(error)}`);
    } finally {
      this.controllers.delete(job.id);
      if (job.status === 'running') this.finish(job, 'completed');
    }
  }

  /** Terminal transition: freeze the status, stamp the time, settle leftover URLs. */
  private finish(job: JobRecord, status: 'completed' | 'cancelled'): void {
    job.status = status;
    job.finishedAt = new Date().toISOString();

    if (status === 'cancelled') {
      for (const item of job.results) {
        if (item.status === 'pending' || item.status === 'in_progress') item.status = 'cancelled';
      }
    }
  }

  private getOrThrow(id: string): JobRecord {
    const job = this.repository.findById(id);
    if (!job) throw new NotFoundException(`Job ${id} not found`);
    return job;
  }
}
