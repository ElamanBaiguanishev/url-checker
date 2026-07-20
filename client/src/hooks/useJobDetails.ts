import { useCallback, useEffect, useState } from 'react';
import { isTerminal, type JobDetails } from '@url-checker/shared';

import { ApiError, api } from '../api';

const POLL_INTERVAL_MS = 1_500;

/**
 * Polls `GET /api/jobs/:id` until the job reaches a terminal status.
 *
 * A `setTimeout` chain, not `setInterval`: the next request is scheduled only after
 * the previous one settled, so a slow server cannot pile requests on top of each
 * other. The cleanup clears the timer and aborts the in-flight request, which is
 * what keeps a closed detail view from updating unmounted state.
 */
export function useJobDetails(jobId: string | null) {
  const [job, setJob] = useState<JobDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!jobId) {
      setJob(null);
      setError(null);
      return;
    }

    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();

    setJob(null);
    setIsLoading(true);

    const tick = async (): Promise<void> => {
      try {
        const fresh = await api.getJob(jobId, controller.signal);
        if (stopped) return;

        setJob(fresh);
        setError(null);
        // Terminal status — nothing will change any more, stop polling for good.
        if (isTerminal(fresh.status)) return;
      } catch (err) {
        if (stopped) return;
        setError(err instanceof Error ? err.message : 'Unknown error');
        // A missing job will never appear again; a network blip is worth retrying.
        if (err instanceof ApiError && err.status === 404) return;
      } finally {
        if (!stopped) setIsLoading(false);
      }

      if (!stopped) timer = setTimeout(() => void tick(), POLL_INTERVAL_MS);
    };

    void tick();

    return () => {
      stopped = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [jobId]);

  const patch = useCallback((fresh: JobDetails) => setJob(fresh), []);

  return { job, error, isLoading, patch };
}
