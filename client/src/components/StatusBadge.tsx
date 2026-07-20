import type { JobStatus, UrlStatus } from '@url-checker/shared';

const LABELS: Record<JobStatus | UrlStatus, string> = {
  pending: 'pending',
  running: 'running',
  completed: 'completed',
  cancelled: 'cancelled',
  in_progress: 'in progress',
  done: 'done',
  error: 'error',
};

export function StatusBadge({ status }: { status: JobStatus | UrlStatus }) {
  return <span className={`badge badge--${status}`}>{LABELS[status]}</span>;
}
