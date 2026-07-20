import type { CreateJobResponse, JobDetails, JobSummary } from '@url-checker/shared';

/**
 * Empty by default: the page calls /api on its own origin (Vite proxy in dev,
 * nginx proxy in Docker). VITE_API_URL is the escape hatch for a split deployment.
 */
const BASE_URL = import.meta.env.VITE_API_URL ?? '';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      ...init,
    });
  } catch {
    throw new ApiError('Server is unreachable', 0);
  }

  if (!response.ok) {
    throw new ApiError(await extractMessage(response), response.status);
  }

  return (await response.json()) as T;
}

/** Nest returns `{ message: string | string[] }` — validation errors come as a list. */
async function extractMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { message?: string | string[] };
    if (Array.isArray(body.message)) return body.message.join('\n');
    if (body.message) return body.message;
  } catch {
    /* non-JSON error body */
  }
  return `Request failed with status ${response.status}`;
}

export const api = {
  createJob: (urls: string) =>
    request<CreateJobResponse>('/api/jobs', { method: 'POST', body: JSON.stringify({ urls }) }),

  listJobs: (signal?: AbortSignal) => request<JobSummary[]>('/api/jobs', { signal }),

  getJob: (id: string, signal?: AbortSignal) => request<JobDetails>(`/api/jobs/${id}`, { signal }),

  cancelJob: (id: string) => request<JobDetails>(`/api/jobs/${id}`, { method: 'DELETE' }),
};
