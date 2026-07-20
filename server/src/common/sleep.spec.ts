import { isAbortError, sleep } from './sleep';

describe('sleep', () => {
  it('resolves after the delay when nothing aborts it', async () => {
    const startedAt = Date.now();
    await sleep(50, new AbortController().signal);
    expect(Date.now() - startedAt).toBeGreaterThanOrEqual(45);
  });

  it('rejects immediately when the signal is aborted mid-wait', async () => {
    const controller = new AbortController();
    const startedAt = Date.now();
    const pending = sleep(5_000, controller.signal);

    setTimeout(() => controller.abort(), 20);

    const error = await pending.then(
      () => null,
      (reason: unknown) => reason,
    );

    expect(isAbortError(error)).toBe(true);
    // The point of the whole helper: we do not wait out the remaining 5 seconds.
    expect(Date.now() - startedAt).toBeLessThan(500);
  });

  it('rejects synchronously when the signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(sleep(1_000, controller.signal)).rejects.toThrow('Aborted');
  });
});
