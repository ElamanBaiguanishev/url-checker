import type { JobStats } from '@url-checker/shared';

/** Settled = everything that will not change again (done + error + cancelled). */
export function ProgressBar({ stats }: { stats: JobStats }) {
  const settled = stats.done + stats.error + stats.cancelled;
  const percent = stats.total === 0 ? 0 : Math.round((settled / stats.total) * 100);

  return (
    <div className="progress" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
      <div className="progress__fill" style={{ width: `${percent}%` }} />
      <span className="progress__label">
        {settled} / {stats.total}
      </span>
    </div>
  );
}
