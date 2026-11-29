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

let getAccessToken: () => Promise<string | null> = async () => null;
let onUnauthorized: () => void = () => {};

/** Wired once by the app: where the bearer token comes from and what a 401 does. */
export function configureApiAuth(options: {
  getAccessToken: () => Promise<string | null>;
  onUnauthorized: () => void;
}) {
  getAccessToken = options.getAccessToken;
  onUnauthorized = options.onUnauthorized;
}

async function request<T extends z.ZodType>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  schema: T | null,
  options: { params?: QueryParams; body?: unknown; signal?: AbortSignal },
): Promise<z.infer<T>> {
  const url = new URL(path, API_URL);
  for (const [key, value] of Object.entries(options.params ?? {})) {
    if (value !== undefined && value !== '') url.searchParams.set(key, String(value));
  }

  const headers: Record<string, string> = { Accept: 'application/json' };
  const token = await getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers,
      signal: options.signal,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiRequestError(0, 'Could not reach the server');
  }

  if (res.status === 401) {
    onUnauthorized();
    throw new ApiRequestError(401, 'Your session has ended. Please sign in again.');
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new ApiRequestError(res.status, body?.message ?? `Request failed (${res.status})`);
  }
  if (schema === null || res.status === 204) return undefined as z.infer<T>;

  // Every response is checked against the shared contract, so API drift fails loudly.
  const parsed = schema.safeParse(await res.json());
  if (!parsed.success) throw new ApiRequestError(res.status, 'Unexpected response from the server');
  return parsed.data;
}

export function apiGet<T extends z.ZodType>(
  path: string,
  schema: T,
  options: { params?: QueryParams; signal?: AbortSignal } = {},
): Promise<z.infer<T>> {
  return request('GET', path, schema, options);
}

export function apiSend<T extends z.ZodType>(
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  schema: T | null,
  body?: unknown,
): Promise<z.infer<T>> {
  return request(method, path, schema, { body });
}
