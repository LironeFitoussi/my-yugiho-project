import type { z } from 'zod';

const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:3001';

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }

  get isNotFound() {
    return this.status === 404;
  }
}

type QueryParams = Record<string, string | number | undefined>;

/**
 * The single REST entry point for the web app. Every response is validated against the
 * shared Zod contract, so a drifted API fails loudly instead of rendering wrong data.
 */
export async function apiGet<T extends z.ZodType>(
  path: string,
  schema: T,
  options: { params?: QueryParams; signal?: AbortSignal } = {},
): Promise<z.infer<T>> {
  const url = new URL(path, API_URL);
  for (const [key, value] of Object.entries(options.params ?? {})) {
    if (value !== undefined && value !== '') url.searchParams.set(key, String(value));
  }

  let res: Response;
  try {
    res = await fetch(url, { signal: options.signal, headers: { Accept: 'application/json' } });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiRequestError(0, 'Could not reach the server');
  }

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new ApiRequestError(res.status, body?.message ?? `Request failed (${res.status})`);
  }

  const parsed = schema.safeParse(await res.json());
  if (!parsed.success) throw new ApiRequestError(res.status, 'Unexpected response from the server');
  return parsed.data;
}
