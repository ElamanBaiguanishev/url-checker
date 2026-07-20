import { useCallback, useEffect, useRef, useState } from 'react';
import { isTerminal, type JobSummary } from '@url-checker/shared';

import { api } from '../api';

const POLL_INTERVAL_MS = 2_000;

/**
 * Keeps the job list fresh while something is still running, and goes quiet once
 * every job is finished — an idle tab should not generate traffic forever.
 */
export function useJobList() {
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);

  const hasActive = useRef(true);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();

    const tick = async (): Promise<void> => {
      try {
        const fresh = await api.listJobs(controller.signal);
        if (stopped) return;

        setJobs(fresh);
        setError(null);
        hasActive.current = fresh.some((job) => !isTerminal(job.status));
        if (!hasActive.current) return;
      } catch (err) {
        if (stopped) return;
        setError(err instanceof Error ? err.message : 'Unknown error');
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
  }, [reloadToken]);

  /** Restarts polling after a mutation (create / cancel) so the list reacts at once. */
  const refresh = useCallback(() => setReloadToken((token) => token + 1), []);

  return { jobs, error, isLoading, refresh };
}
