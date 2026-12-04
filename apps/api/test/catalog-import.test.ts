import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CardDetail, CatalogEntry, JobInfo, pageOf, SetDetail } from '@ygo/shared';
import { syncCatalog } from '../src/catalog/import/catalog-sync.js';
import type { CatalogSource } from '../src/catalog/import/ygoprodeck.client.js';
import { setSlug } from '../src/catalog/import/normalize.js';
import { YgoCardInfo, YgoSet, type YgoCard } from '../src/catalog/import/ygoprodeck.schemas.js';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { JobWorker } from '../src/jobs/job-worker.js';
import { buildApp, newUserId, ownerClient, testImageFetch, tokenFor } from './helpers.js';

/** Recorded YGOPRODeck responses: all of LOB plus edge cases. */
const fixture = (name: string) =>
  JSON.parse(readFileSync(new URL(`./fixtures/ygoprodeck/${name}`, import.meta.url), 'utf8'));
const SETS = YgoSet.array().parse(fixture('cardsets.json'));
const CARDS = YgoCardInfo.parse(fixture('cardinfo.json')).data;
const LOB = 'legend-of-blue-eyes-white-dragon';

/** A source serving the fixture, like the per-set endpoint does when asked for one set. */
class FixtureSource implements CatalogSource {
  constructor(
    // The test database persists between runs, so every run uses fresh source versions.
    public version = `fixture-${randomUUID()}`,
    private readonly data: { sets: YgoSet[]; cards: YgoCard[] } = { sets: SETS, cards: CARDS },
    private readonly failCards = false,
  ) {}
  async databaseVersion() {
    return this.version;
  }
  async sets() {
    return this.data.sets;
  }
  async cards(setName?: string) {
    if (this.failCards) throw new Error('source unavailable');
    if (setName === undefined) return this.data.cards;
    return this.data.cards.filter((c) =>
      (c.card_sets ?? []).some((s) => setSlug(s.set_name) === setSlug(setName)),
    );
  }
}

let db: PrismaClient;
let app: INestApplication;
let http: ReturnType<typeof request>;
const source = new FixtureSource();

beforeAll(async () => {
  db = ownerClient();
  app = await buildApp({ catalogSource: source });
  http = request(app.getHttpServer());
  const first = await syncCatalog(db, source, { force: true });
  expect(first.status).toBe('succeeded');
});

afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

const countLobCards = async () =>
  (
    await db.$queryRaw<Array<{ n: number }>>`
      SELECT COUNT(DISTINCT card_id)::int AS n FROM printings WHERE set_id = ${LOB}`
  )[0]!.n;

describe('catalog import', () => {
  it('imports the full LOB list, so completion counts against all 126 cards', async () => {
    const auth = `Bearer ${await tokenFor(newUserId())}`;
    const res = await http.get(`/sets/${LOB}`).set('Authorization', auth).expect(200);
    const detail = SetDetail.parse(res.body);
    expect(detail.set).toMatchObject({
      name: 'Legend of Blue Eyes White Dragon',
      code: 'LOB',
      releaseYear: 2002,
      totalCards: 126,
      listComplete: true,
      source: 'ygoprodeck',
    });
    expect(detail.rarities).toEqual([
      'common',
      'short_print',
      'super_short_print',
      'rare',
      'super_rare',
      'ultra_rare',
      'secret_rare',
    ]);
  });

  it('stores card details as the source states them', async () => {
    const link = await db.card.findUnique({ where: { passcode: '04731783' } });
    expect(link).toMatchObject({ kind: 'monster', subtype: 'Link', linkRating: 4, def: null });
    expect(await db.card.findUnique({ where: { passcode: '300302022' } })).toMatchObject({
      kind: 'skill',
    });
    expect(await db.card.findUnique({ where: { passcode: '44052075' } })).toMatchObject({
      kind: 'token',
    });
  });

  it('records the run with its issues', async () => {
    const run = await db.catalogSyncRun.findFirst({
      where: { sourceVersion: source.version, status: 'succeeded' },
    });
    const report = run?.report as {
      issues: { ambiguousPrintings: unknown[]; unmappedRarities: Record<string, number> };
    };
    expect(report.issues.ambiguousPrintings).toHaveLength(2);
    expect(report.issues.unmappedRarities).toEqual({ Reprint: 1 });
    expect(await db.printing.count({ where: { setCode: { startsWith: 'BLCR-EN01' } } })).toBe(0);
  });

  it('skips an unchanged source and changes nothing when forced', async () => {
    expect((await syncCatalog(db, source)).status).toBe('skipped');
    const forced = await syncCatalog(db, source, { force: true });
    if (forced.status !== 'succeeded') throw new Error('expected a run');
    expect(forced.report.cards).toMatchObject({ inserted: 0, updated: 0 });
    expect(forced.report.sets).toMatchObject({ inserted: 0, updated: 0 });
    expect(forced.report.printings).toMatchObject({ inserted: 0, updated: 0, missingAtSource: 0 });
  });

  it('writes nothing on a dry run', async () => {
    const renamed = CARDS.map((c) => (c.id === 89631139 ? { ...c, name: 'Renamed' } : c));
    const dry = await syncCatalog(
      db,
      new FixtureSource(undefined, { sets: SETS, cards: renamed }),
      {
        dryRun: true,
      },
    );
    if (dry.status !== 'succeeded') throw new Error('expected a run');
    expect(dry.report.cards.updated).toBe(1);
    expect((await db.card.findUnique({ where: { passcode: '89631139' } }))?.name).toBe(
      'Blue-Eyes White Dragon',
    );
  });

  it('matches a card listed under another artwork id instead of duplicating it', async () => {
    // The per-set endpoint can return a card under one of its alternate-art ids.
    const swapped = CARDS.map((c) => (c.id === 89631139 ? { ...c, id: 89631141 } : c));
    const result = await syncCatalog(
      db,
      new FixtureSource(undefined, { sets: SETS, cards: swapped }),
      { setName: 'Legend of Blue Eyes White Dragon' },
    );
    if (result.status !== 'succeeded') throw new Error('expected a run');
    expect(result.report.cards).toMatchObject({ inserted: 0, matchedByArtwork: 1 });
    expect(result.report.printings).toMatchObject({ inserted: 0, reassigned: 0 });
    expect(
      await db.card.count({ where: { name: 'Blue-Eyes White Dragon', source: 'ygoprodeck' } }),
    ).toBe(1);
    expect(await countLobCards()).toBe(126);
  });

  it('keeps inventory on imported printings across re-imports', async () => {
    const userId = newUserId();
    const printing = await db.printing.findFirstOrThrow({ where: { setId: LOB } });
    await db.inventoryLot.create({
      data: { userId, printingId: printing.id, condition: 'near_mint', quantity: 2 },
    });
    await syncCatalog(db, source, { force: true });
    expect(await db.inventoryLot.count({ where: { userId, printingId: printing.id } })).toBe(1);
  });

  it('records a failed run and leaves the catalog untouched', async () => {
    const before = await db.printing.count();
    const failing = new FixtureSource(undefined, undefined, true);
    await expect(syncCatalog(db, failing)).rejects.toThrow('source unavailable');
    const run = await db.catalogSyncRun.findFirst({ where: { sourceVersion: failing.version } });
    expect(run).toMatchObject({ status: 'failed', error: 'source unavailable' });
    expect(await db.printing.count()).toBe(before);
  });

  it('finds printings by passcode, including an alternate artwork id', async () => {
    const auth = `Bearer ${await tokenFor(newUserId())}`;
    for (const q of ['89631139', '89631141']) {
      const res = await http
        .get(`/catalog/printings?q=${q}&setId=${LOB}`)
        .set('Authorization', auth)
        .expect(200);
      const body = pageOf(CatalogEntry).parse(res.body);
      expect(body.total).toBeGreaterThan(0);
      expect(body.items.every((e) => e.card.name === 'Blue-Eyes White Dragon')).toBe(true);
    }
  });

  it('serves card images from its own mirror, fetching each from the source once', async () => {
    const auth = `Bearer ${await tokenFor(newUserId())}`;
    const printing = await db.printing.findFirstOrThrow({
      where: { setId: LOB, card: { passcode: '89631139' } },
    });
    const detail = CardDetail.parse(
      (await http.get(`/printings/${printing.id}`).set('Authorization', auth).expect(200)).body,
    );
    expect(detail.printing.image).toEqual({
      thumbUrl: '/images/cards/small/89631139.jpg',
      fullUrl: '/images/cards/full/89631139.jpg',
    });

    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 9, 9]);
    testImageFetch.requests.length = 0;
    testImageFetch.respond = () =>
      new Response(jpeg, { headers: { 'content-type': 'image/jpeg' } });
    // Public: <img> tags send no token.
    for (let i = 0; i < 2; i++) {
      const res = await http.get(detail.printing.image.thumbUrl!).expect(200);
      expect(res.headers['content-type']).toBe('image/jpeg');
      expect(res.headers['cache-control']).toContain('immutable');
      expect(Buffer.from(res.body as Buffer)).toEqual(jpeg);
    }
    expect(testImageFetch.requests).toEqual([
      'https://images.ygoprodeck.com/images/cards_small/89631139.jpg',
    ]);
  });

  it('refuses images outside the catalog without asking the source', async () => {
    testImageFetch.requests.length = 0;
    await http.get('/images/cards/small/12345678.jpg').expect(404);
    await http.get('/images/cards/huge/89631139.jpg').expect(400);
    await http.get('/images/cards/small/..%2F..%2Fsecret.jpg').expect(400);
    await http.get('/images/sets/no-such-set.jpg').expect(404);
    expect(testImageFetch.requests).toEqual([]);
  });

  it('reports a failing image source as a bad gateway', async () => {
    testImageFetch.respond = () => new Response('', { status: 503 });
    await http.get('/images/cards/full/04731783.jpg').expect(502);
  });

  it('refreshes one set in the background and reports progress', async () => {
    // Earlier runs may have left a recent refresh, which the cooldown would return.
    await db.job.deleteMany({
      where: { type: 'catalog.refresh-set', payload: { path: ['setId'], equals: LOB } },
    });
    const asker = `Bearer ${await tokenFor(newUserId())}`;
    const other = `Bearer ${await tokenFor(newUserId())}`;

    const queued = JobInfo.parse(
      (await http.post(`/catalog/sets/${LOB}/refresh`).set('Authorization', asker).expect(202))
        .body,
    );
    expect(queued).toMatchObject({ type: 'catalog.refresh-set', status: 'queued' });
    // Asking again while it waits returns the same job; anyone may follow a catalog job.
    const again = JobInfo.parse(
      (await http.post(`/catalog/sets/${LOB}/refresh`).set('Authorization', other).expect(202))
        .body,
    );
    expect(again.id).toBe(queued.id);

    const done = await app.get(JobWorker).runOnce(['catalog.refresh-set']);
    expect(done).toMatchObject({ id: queued.id, status: 'succeeded' });
    expect(done?.result).toMatchObject({ status: 'succeeded', printings: { inserted: 0 } });
    const followed = JobInfo.parse(
      (await http.get(`/jobs/${queued.id}`).set('Authorization', other).expect(200)).body,
    );
    expect(followed.status).toBe('succeeded');

    // Within the cooldown the finished job is returned instead of fetching again.
    const cooled = JobInfo.parse(
      (await http.post(`/catalog/sets/${LOB}/refresh`).set('Authorization', asker).expect(202))
        .body,
    );
    expect(cooled).toMatchObject({ id: queued.id, status: 'succeeded' });
  });

  it('refuses to refresh sets that are not imported', async () => {
    const auth = `Bearer ${await tokenFor(newUserId())}`;
    await http.post('/catalog/sets/lob/refresh').set('Authorization', auth).expect(400);
    await http.post('/catalog/sets/no-such-set/refresh').set('Authorization', auth).expect(404);
    await http.post(`/catalog/sets/${LOB}/refresh`).expect(401);
  });

  it('refuses a set the source does not have', async () => {
    await expect(syncCatalog(db, source, { setName: 'No Such Set' })).rejects.toThrow(
      /not found at the source/,
    );
  });
});
