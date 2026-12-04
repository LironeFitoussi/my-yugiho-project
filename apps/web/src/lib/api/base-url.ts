/** Base URL of the API. Only public values may come from VITE_ variables. */
export const API_URL =
  (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:3001';

/**
 * Image URLs from the API are paths on the API (it mirrors catalog images); absolute URLs
 * (a storage bucket later) pass through unchanged.
 */
export function assetUrl(url: string | null): string | null {
  return url === null ? null : new URL(url, API_URL).href;
}
