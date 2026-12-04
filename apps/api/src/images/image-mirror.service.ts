import { Inject, Injectable } from '@nestjs/common';
import { SOURCE_IMAGE_HOST } from '../catalog/import/normalize.js';
import { PrismaService } from '../database/prisma.service.js';
import { ImageStore, type StoredImage } from './image-store.js';

/** fetch, injectable so tests never reach the network. */
export const IMAGE_FETCH = Symbol('IMAGE_FETCH');

export type CardImageSize = 'small' | 'full';

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_CONCURRENT = 4;
const MIN_INTERVAL_MS = 100;
const TIMEOUT_MS = 20_000;

export class ImageNotFound extends Error {}
export class ImageSourceError extends Error {}

/**
 * Serves card and set images from our own store, fetching each from the source the first time
 * it is asked for (cache-aside). Only images of cards and sets in the catalog are fetched, so
 * this is never an open proxy; requests to the source are throttled and size-checked.
 */
@Injectable()
export class ImageMirrorService {
  private readonly inFlight = new Map<string, Promise<StoredImage>>();
  private active = 0;
  private readonly queue: Array<() => void> = [];
  private nextSlot = 0;

  constructor(
    private readonly store: ImageStore,
    private readonly prisma: PrismaService,
    @Inject(IMAGE_FETCH) private readonly fetch: typeof globalThis.fetch,
  ) {}

  async cardImage(size: CardImageSize, passcode: string): Promise<StoredImage> {
    const key = `cards/${size}/${passcode}.jpg`;
    return this.mirror(key, async () => {
      const known = await this.prisma.client.card.count({
        where: { OR: [{ passcode }, { artPasscodes: { has: passcode } }] },
      });
      if (known === 0) throw new ImageNotFound(`No card with passcode ${passcode}`);
      // The source names image files by the unpadded numeric id.
      const file = `${Number(passcode)}.jpg`;
      return `https://${SOURCE_IMAGE_HOST}/images/${size === 'small' ? 'cards_small' : 'cards'}/${file}`;
    });
  }

  async setImage(setId: string): Promise<StoredImage> {
    const key = `sets/${setId}.jpg`;
    return this.mirror(key, async () => {
      const set = await this.prisma.client.cardSet.findUnique({
        where: { id: setId },
        select: { boxArtSource: true },
      });
      if (!set?.boxArtSource) throw new ImageNotFound(`No box art for set ${setId}`);
      return set.boxArtSource;
    });
  }

  private async mirror(key: string, sourceUrl: () => Promise<string>): Promise<StoredImage> {
    const stored = await this.store.get(key);
    if (stored) return stored;

    // Concurrent requests for the same image share one download.
    let pending = this.inFlight.get(key);
    if (!pending) {
      pending = (async () => {
        const image = await this.download(await sourceUrl());
        await this.store.put(key, image);
        return image;
      })().finally(() => this.inFlight.delete(key));
      this.inFlight.set(key, pending);
    }
    return pending;
  }

  private async download(url: string): Promise<StoredImage> {
    if (new URL(url).hostname !== SOURCE_IMAGE_HOST) {
      throw new ImageSourceError(`Refusing to fetch an image from ${url}`);
    }
    await this.acquire();
    try {
      let res: Response;
      try {
        res = await this.fetch(url, {
          headers: { 'User-Agent': 'ygo-collection-app (image mirror)' },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch (err) {
        throw new ImageSourceError(`Image source unreachable: ${(err as Error).message}`);
      }
      if (res.status === 404) throw new ImageNotFound(`The source has no image at ${url}`);
      if (!res.ok) throw new ImageSourceError(`Image source answered HTTP ${res.status}`);
      const contentType = (res.headers.get('content-type') ?? '').split(';')[0]!.trim();
      if (!/^image\/(jpeg|png|webp)$/.test(contentType)) {
        throw new ImageSourceError(`Image source sent ${contentType || 'no content type'}`);
      }
      const declared = Number(res.headers.get('content-length') ?? 0);
      if (declared > MAX_BYTES) throw new ImageSourceError('Image is too large');
      const data = new Uint8Array(await res.arrayBuffer());
      if (data.byteLength === 0 || data.byteLength > MAX_BYTES) {
        throw new ImageSourceError('Image is empty or too large');
      }
      return { data, contentType };
    } finally {
      this.release();
    }
  }

  /** At most MAX_CONCURRENT downloads, started at least MIN_INTERVAL_MS apart. */
  private async acquire() {
    if (this.active >= MAX_CONCURRENT) {
      await new Promise<void>((resolve) => this.queue.push(resolve));
    }
    this.active++;
    const now = Date.now();
    const wait = this.nextSlot - now;
    this.nextSlot = Math.max(now, this.nextSlot) + MIN_INTERVAL_MS;
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  }

  private release() {
    this.active--;
    this.queue.shift()?.();
  }
}
