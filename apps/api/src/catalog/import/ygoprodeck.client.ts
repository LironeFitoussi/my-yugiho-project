import type { z } from 'zod';
import { YgoCardInfo, YgoDbVersion, YgoSet, type YgoCard } from './ygoprodeck.schemas.js';

export const YGOPRODECK_SOURCE = 'ygoprodeck';
const BASE_URL = 'https://db.ygoprodeck.com/api/v7';

/** The source as the import sees it, so tests can substitute recorded responses. */
export interface CatalogSource {
  databaseVersion(): Promise<string>;
  sets(): Promise<YgoSet[]>;
  /** Every card, or only the cards of one set (by its source name). */
  cards(setName?: string): Promise<YgoCard[]>;
}

export class SourceError extends Error {}

type Options = {
  fetch?: typeof fetch;
  baseUrl?: string;
  /** Minimum gap between requests. YGOPRODeck allows 20 per second and blocks for an hour. */
  minIntervalMs?: number;
  retries?: number;
  retryDelayMs?: number;
  timeoutMs?: number;
};

/** Small client for the public YGOPRODeck API: throttled, retried and validated. */
export class YgoprodeckClient implements CatalogSource {
  private readonly fetch: typeof fetch;
  private readonly baseUrl: string;
  private readonly minIntervalMs: number;
  private readonly retries: number;
  private readonly retryDelayMs: number;
  private readonly timeoutMs: number;
  private nextSlot = 0;

  constructor(options: Options = {}) {
    this.fetch = options.fetch ?? globalThis.fetch.bind(globalThis);
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.minIntervalMs = options.minIntervalMs ?? 100;
    this.retries = options.retries ?? 3;
    this.retryDelayMs = options.retryDelayMs ?? 1000;
    this.timeoutMs = options.timeoutMs ?? 120_000;
  }

  async databaseVersion(): Promise<string> {
    const [row] = await this.get('checkDBVer.php', {}, YgoDbVersion);
    return row!.database_version;
  }

  sets(): Promise<YgoSet[]> {
    return this.get('cardsets.php', {}, YgoSet.array());
  }

  async cards(setName?: string): Promise<YgoCard[]> {
    const params: Record<string, string> = setName ? { cardset: setName } : {};
    return (await this.get('cardinfo.php', params, YgoCardInfo)).data;
  }

  private async get<T extends z.ZodType>(
    path: string,
    params: Record<string, string>,
    schema: T,
  ): Promise<z.infer<T>> {
    const url = new URL(`${this.baseUrl}/${path}`);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

    for (let attempt = 0; ; attempt++) {
      await this.throttle();
      // Reaching the end of this iteration means the failure is retryable.
      let reason: string;
      try {
        const res = await this.fetch(url, {
          headers: {
            'User-Agent': 'ygo-collection-app (catalog sync)',
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(this.timeoutMs),
        });
        if (res.ok) {
          const parsed = schema.safeParse(await res.json());
          if (!parsed.success) {
            throw new SourceError(`Unexpected response from ${path}: ${parsed.error.message}`);
          }
          return parsed.data;
        }
        reason = `HTTP ${res.status}`;
        if (res.status !== 429 && res.status < 500) {
          const body = await res.text().catch(() => '');
          throw new SourceError(`${path} failed with ${reason}: ${body.slice(0, 200)}`);
        }
      } catch (err) {
        if (err instanceof SourceError) throw err;
        reason = err instanceof Error ? err.message : String(err);
      }
      if (attempt >= this.retries) {
        throw new SourceError(`${path} failed after ${attempt + 1} attempts: ${reason}`);
      }
      await sleep(this.retryDelayMs * 2 ** attempt);
    }
  }

  private async throttle() {
    const now = Date.now();
    const wait = this.nextSlot - now;
    this.nextSlot = Math.max(now, this.nextSlot) + this.minIntervalMs;
    if (wait > 0) await sleep(wait);
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
