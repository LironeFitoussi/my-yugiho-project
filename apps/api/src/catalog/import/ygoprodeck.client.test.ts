import { describe, expect, it } from 'vitest';
import { SourceError, YgoprodeckClient } from './ygoprodeck.client.js';

type Call = { url: string; userAgent: string | null };

function fakeFetch(responses: Array<() => Response>) {
  const calls: Call[] = [];
  const fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(input),
      userAgent: new Headers(init?.headers).get('user-agent'),
    });
    const next = responses.shift();
    if (!next) throw new Error('unexpected request');
    return next();
  }) as typeof globalThis.fetch;
  return { fetch, calls };
}

const json =
  (body: unknown, status = 200) =>
  () =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const client = (fetch: typeof globalThis.fetch) =>
  new YgoprodeckClient({
    fetch,
    baseUrl: 'https://example.test/api',
    minIntervalMs: 0,
    retryDelayMs: 1,
  });

describe('YgoprodeckClient', () => {
  it('reads the database version and identifies itself', async () => {
    const { fetch, calls } = fakeFetch([
      json([{ database_version: 148.13, last_update: '2026-12-03 00:00:31' }]),
    ]);
    expect(await client(fetch).databaseVersion()).toBe('148.13');
    expect(calls[0]).toEqual({
      url: 'https://example.test/api/checkDBVer.php',
      userAgent: 'ygo-collection-app (catalog sync)',
    });
  });

  it('asks for one set by name', async () => {
    const { fetch, calls } = fakeFetch([json({ data: [] })]);
    await client(fetch).cards("Yu-Gi-Oh! 5D's Tag Force 5 Promotional Cards");
    expect(new URL(calls[0]!.url).searchParams.get('cardset')).toBe(
      "Yu-Gi-Oh! 5D's Tag Force 5 Promotional Cards",
    );
  });

  it('retries server errors and rate limits, then succeeds', async () => {
    const { fetch, calls } = fakeFetch([
      json({}, 503),
      json({}, 429),
      () => {
        throw new TypeError('network down');
      },
      json([]),
    ]);
    expect(await client(fetch).sets()).toEqual([]);
    expect(calls).toHaveLength(4);
  });

  it('gives up after the retry budget', async () => {
    const { fetch } = fakeFetch(Array.from({ length: 4 }, () => json({}, 500)));
    await expect(client(fetch).sets()).rejects.toThrow(/after 4 attempts: HTTP 500/);
  });

  it('does not retry client errors', async () => {
    const { fetch, calls } = fakeFetch([json({ error: 'No card matching your query' }, 400)]);
    await expect(client(fetch).cards('Nope')).rejects.toThrow(SourceError);
    expect(calls).toHaveLength(1);
  });

  it('rejects responses that do not match the expected shape', async () => {
    const { fetch } = fakeFetch([json([{ set_name: 'X' }])]);
    await expect(client(fetch).sets()).rejects.toThrow(/Unexpected response from cardsets.php/);
  });

  it('spaces requests out', async () => {
    const { fetch } = fakeFetch([json([]), json([])]);
    const throttled = new YgoprodeckClient({ fetch, baseUrl: 'https://x.test', minIntervalMs: 50 });
    const start = Date.now();
    await throttled.sets();
    await throttled.sets();
    expect(Date.now() - start).toBeGreaterThanOrEqual(45);
  });
});
