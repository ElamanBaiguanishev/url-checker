import { useState } from 'react';
import { isTerminal, type JobDetails } from '@url-checker/shared';

import { api } from '../api';
import { ProgressBar } from './ProgressBar';
import { StatusBadge } from './StatusBadge';

interface Props {
  jobId: string | null;
  job: JobDetails | null;
  error: string | null;
  isLoading: boolean;
  onCancelled: (job: JobDetails) => void;
}

export function JobDetailsPanel({ jobId, job, error, isLoading, onCancelled }: Props) {
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  if (!jobId) return <section className="card"><h2>Details</h2><p className="hint">Pick a job from the list.</p></section>;
  if (error && !job) return <section className="card"><h2>Details</h2><p className="alert">{error}</p></section>;
  if (!job || isLoading) return <section className="card"><h2>Details</h2><p className="hint">Loading…</p></section>;

  const cancel = async () => {
    setIsCancelling(true);
    setCancelError(null);
    try {
      onCancelled(await api.cancelJob(job.id));
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : 'Failed to cancel the job');
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <section className="card">
      <div className="details__head">
        <h2>Details</h2>
        {/* Cancelling a finished job answers 409, so the button is gone by then. */}
        {!isTerminal(job.status) && (
          <button type="button" className="button--danger" onClick={cancel} disabled={isCancelling}>
            {isCancelling ? 'Cancelling…' : 'Cancel job'}
          </button>
        )}
      </div>

      <div className="details__meta">
        <code>{job.id}</code>
        <StatusBadge status={job.status} />
      </div>

      <ProgressBar stats={job.stats} />

      <div className="hint">
        created {new Date(job.createdAt).toLocaleTimeString()}
        {job.finishedAt && ` · finished ${new Date(job.finishedAt).toLocaleTimeString()}`}
        {' · '}
        {job.stats.done} done · {job.stats.error} error · {job.stats.inProgress} in progress ·{' '}
        {job.stats.pending} pending · {job.stats.cancelled} cancelled
      </div>

      {error && <p className="alert">{error}</p>}
      {cancelError && <p className="alert">{cancelError}</p>}

      <table className="results">
        <thead>
          <tr>
            <th>URL</th>
            <th>Status</th>
            <th>Result</th>
            <th>Time</th>
          </tr>
        </thead>
        <tbody>
          {job.results.map((item, index) => (
            <tr key={`${item.url}-${index}`}>
              <td className="results__url" title={item.url}>{item.url}</td>
              <td><StatusBadge status={item.status} /></td>
              <td className={item.status === 'error' ? 'results__error' : ''}>
                {item.httpCode ?? item.error ?? '—'}
              </td>
              <td>{item.durationMs !== undefined ? `${item.durationMs} ms` : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
