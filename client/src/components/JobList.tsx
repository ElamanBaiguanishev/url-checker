import type { JobSummary } from '@url-checker/shared';

import { ProgressBar } from './ProgressBar';
import { StatusBadge } from './StatusBadge';

interface Props {
  jobs: JobSummary[];
  selectedId: string | null;
  isLoading: boolean;
  error: string | null;
  onSelect: (jobId: string) => void;
}

export function JobList({ jobs, selectedId, isLoading, error, onSelect }: Props) {
  return (
    <section className="card">
      <h2>Jobs</h2>

      {error && <p className="alert">{error}</p>}
      {isLoading && jobs.length === 0 && <p className="hint">Loading…</p>}
      {!isLoading && jobs.length === 0 && <p className="hint">No jobs yet — submit a list of URLs.</p>}

      <ul className="job-list">
        {jobs.map((job) => (
          <li key={job.id}>
            <button
              type="button"
              className={`job-list__item ${job.id === selectedId ? 'is-selected' : ''}`}
              onClick={() => onSelect(job.id)}
            >
              <div className="job-list__head">
                <code>{job.id.slice(0, 8)}</code>
                <StatusBadge status={job.status} />
              </div>
              <ProgressBar stats={job.stats} />
              <div className="hint">
                {new Date(job.createdAt).toLocaleTimeString()} · {job.stats.done} ok · {job.stats.error} failed
                {job.stats.cancelled > 0 && ` · ${job.stats.cancelled} cancelled`}
              </div>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
