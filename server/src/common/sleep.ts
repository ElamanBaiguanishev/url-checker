/**
 * Delay that actually reacts to cancellation.
 *
 * `await new Promise(r => setTimeout(r, ms))` cannot be interrupted: a cancelled
 * job would keep its workers parked for up to 10 seconds before noticing. Here the
 * abort listener clears the timer and rejects immediately, so `DELETE /api/jobs/:id`
 * frees the workers on the same tick.
 */
export function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(abortError());
      return;
    }

    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    function onAbort() {
      clearTimeout(timer);
      reject(abortError());
    }

    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export function abortError(): Error {
  const error = new Error('Aborted');
  error.name = 'AbortError';
  return error;
}

export function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}
