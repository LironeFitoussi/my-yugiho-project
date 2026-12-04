import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaService } from '../database/prisma.service.js';
import { ImageMirrorService, ImageNotFound, ImageSourceError } from './image-mirror.service.js';
import { LocalDiskImageStore } from './local-disk-image-store.js';

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

/** Catalog stand-in: one card (with an alternate artwork) and one set with box art. */
const prisma = {
  client: {
    card: {
      count: async ({ where }: { where: { OR: [{ passcode: string }, unknown] } }) =>
        ['89631139', '89631140'].includes(where.OR[0].passcode) ? 1 : 0,
    },
    cardSet: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        where.id === 'legend-of-blue-eyes-white-dragon'
          ? { boxArtSource: 'https://images.ygoprodeck.com/images/sets/LOB.jpg' }
          : where.id === 'elsewhere'
            ? { boxArtSource: 'https://example.com/x.jpg' }
            : null,
    },
  },
} as unknown as PrismaService;

let dir: string;
let requests: string[];
let respond: (url: string) => Response | Promise<Response>;

const fetch = (async (input: string | URL | Request) => {
  requests.push(String(input));
  return respond(String(input));
}) as typeof globalThis.fetch;

const image = () => new Response(JPEG, { headers: { 'content-type': 'image/jpeg' } });
const service = () => new ImageMirrorService(new LocalDiskImageStore(dir), prisma, fetch);

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ygo-images-'));
  requests = [];
  respond = image;
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('ImageMirrorService', () => {
  it('fetches a card image once from the source, then serves its own copy', async () => {
    const mirror = service();
    expect((await mirror.cardImage('small', '89631139')).data).toEqual(JPEG);
    expect(await mirror.cardImage('small', '89631139')).toMatchObject({
      contentType: 'image/jpeg',
    });
    // A new instance reads the stored file, so restarts never re-download.
    await service().cardImage('small', '89631139');
    expect(requests).toEqual(['https://images.ygoprodeck.com/images/cards_small/89631139.jpg']);
  });

  it('asks the source for full images by unpadded id', async () => {
    respond = image;
    const zeroPadded = new ImageMirrorService(
      new LocalDiskImageStore(dir),
      {
        client: { card: { count: async () => 1 } },
      } as unknown as PrismaService,
      fetch,
    );
    await zeroPadded.cardImage('full', '06368038');
    expect(requests).toEqual(['https://images.ygoprodeck.com/images/cards/6368038.jpg']);
  });

  it('shares one download between concurrent requests', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    respond = async () => {
      await gate;
      return image();
    };
    const mirror = service();
    const all = Promise.all([1, 2, 3].map(() => mirror.cardImage('full', '89631140')));
    await new Promise((resolve) => setTimeout(resolve, 20));
    release();
    expect(await all).toHaveLength(3);
    expect(requests).toHaveLength(1);
  });

  it('never fetches images of cards outside the catalog', async () => {
    await expect(service().cardImage('small', '12345678')).rejects.toThrow(ImageNotFound);
    expect(requests).toEqual([]);
  });

  it('rejects responses that are not images and stores nothing', async () => {
    respond = () => new Response('<html>', { headers: { 'content-type': 'text/html' } });
    await expect(service().cardImage('small', '89631139')).rejects.toThrow(ImageSourceError);
    respond = image;
    await service().cardImage('small', '89631139');
    expect(requests).toHaveLength(2);
  });

  it('maps a missing source image to not found and failures to source errors', async () => {
    respond = () => new Response('', { status: 404 });
    await expect(service().cardImage('small', '89631139')).rejects.toThrow(ImageNotFound);
    respond = () => new Response('', { status: 503 });
    await expect(service().cardImage('small', '89631139')).rejects.toThrow(ImageSourceError);
    respond = () => {
      throw new TypeError('offline');
    };
    await expect(service().cardImage('small', '89631139')).rejects.toThrow(/unreachable/);
  });

  it('mirrors set box art from the stored source URL only', async () => {
    await service().setImage('legend-of-blue-eyes-white-dragon');
    expect(requests).toEqual(['https://images.ygoprodeck.com/images/sets/LOB.jpg']);
    await expect(service().setImage('no-such-set')).rejects.toThrow(ImageNotFound);
    await expect(service().setImage('elsewhere')).rejects.toThrow(/Refusing/);
    expect(requests).toHaveLength(1);
  });
});

describe('LocalDiskImageStore', () => {
  it('refuses keys that escape its directory', async () => {
    const store = new LocalDiskImageStore(dir);
    await expect(store.get('../outside.jpg')).rejects.toThrow(/Invalid image key/);
    await expect(
      store.put('../../outside.jpg', { data: JPEG, contentType: 'image/jpeg' }),
    ).rejects.toThrow(/Invalid image key/);
  });

  it('returns null for images it does not have', async () => {
    expect(await new LocalDiskImageStore(dir).get('cards/small/1.jpg')).toBeNull();
  });
});
