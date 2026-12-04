import { readFileSync } from 'node:fs';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CardDetail, PriceHistory, ValuationSummary } from '@ygo/shared';
import { syncCatalog } from '../src/catalog/import/catalog-sync.js';
import type { CatalogSource } from '../src/catalog/import/ygoprodeck.client.js';
import { YgoCardInfo, YgoSet, type YgoCard } from '../src/catalog/import/ygoprodeck.schemas.js';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { syncPrices } from '../src/prices/price-sync.js';
import { buildApp, newUserId, ownerClient, tokenFor } from './helpers.js';

const fixture = (name: string) =>
  JSON.parse(readFileSync(new URL(`./fixtures/ygoprodeck/${name}`, import.meta.url), 'utf8'));
const SETS = YgoSet.array().parse(fixture('cardsets.json'));
const CARDS = YgoCardInfo.parse(fixture('cardinfo.json')).data;

// LOB-001 Blue-Eyes is 62.15 in the fixture; LOB-EN001 has "0" (unknown).
const PRICED = 'lob-001-ultra_rare-en';
const UNPRICED = 'lob-en001-ultra_rare-en';

/** The fixture with LOB-001's price replaced (as the source would on another day). */
const withLob001Price = (price: string): YgoCard[] =>
  CARDS.map((c) =>
    c.id !== 89631139
      ? c
      : {
          ...c,
          card_sets: c.card_sets!.map((s) =>
            s.set_code === 'LOB-001' ? { ...s, set_price: price } : s,
          ),
        },
  );

let db: PrismaClient;
let app: INestApplication;

const history = () =>
  db.priceObservation.findMany({
    where: { printingId: PRICED },
    orderBy: { observedAt: 'asc' },
  });

beforeAll(async () => {
  db = ownerClient();
  app = await buildApp();
  const source: CatalogSource = {
    databaseVersion: async () => `prices-${Date.now()}`,
    sets: async () => SETS,
    cards: async () => CARDS,
  };
  await syncCatalog(db, source, { force: true });
});

afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

describe('price sync', () => {
  // The test database persists, so each test reasons about rows it adds, on a clock that
  // starts after every observation earlier runs stored.
  let clock = 0;
  const tick = () => new Date((clock += 60_000));
  beforeAll(async () => {
    const newest = await db.priceObservation.aggregate({ _max: { observedAt: true } });
    clock = Math.max(Date.now(), newest._max.observedAt?.getTime() ?? 0) + 1000;
  });

  it('stores printing prices in cents and confirms unchanged ones without new history', async () => {
    await syncPrices(db, withLob001Price('62.15'), tick());
    const before = await history();
    expect(before.at(-1)).toMatchObject({
      amountMinor: 6215,
      currency: 'USD',
      source: 'ygoprodeck',
    });

    const at = tick();
    const stats = await syncPrices(db, withLob001Price('62.15'), at);
    expect(stats.changed).toBe(0);
    const after = await history();
    expect(after).toHaveLength(before.length);
    expect(after.at(-1)!.confirmedAt).toEqual(at);
  });

  it('adds a history point when the amount changes', async () => {
    const before = (await history()).length;
    await syncPrices(db, withLob001Price('70.00'), tick());
    const after = await history();
    expect(after).toHaveLength(before + 1);
    expect(after.at(-1)!.amountMinor).toBe(7000);
  });

  it('keeps the last known price when the source stops reporting one', async () => {
    const before = await history();
    await syncPrices(db, withLob001Price('0'), tick());
    const after = await history();
    expect(after).toEqual(before);
  });

  it('never invents a price for printings the source does not price', async () => {
    expect(await db.priceObservation.count({ where: { printingId: UNPRICED } })).toBe(0);
  });

  it('shows the known price with its source, date and precision', async () => {
    const auth = `Bearer ${await tokenFor(newUserId())}`;
    const http = request(app.getHttpServer());
    const priced = CardDetail.parse(
      (await http.get(`/printings/${PRICED}`).set('Authorization', auth).expect(200)).body,
    );
    const latest = (await history()).at(-1)!;
    expect(priced.price).toEqual({
      status: 'known',
      amountMinor: latest.amountMinor,
      currency: 'USD',
      source: 'YGOPRODeck',
      observedAt: latest.confirmedAt.toISOString(),
      precision: 'printing',
    });
    const unpriced = CardDetail.parse(
      (await http.get(`/printings/${UNPRICED}`).set('Authorization', auth).expect(200)).body,
    );
    expect(unpriced.price).toEqual({ status: 'unknown' });
  });
});

describe('GET /printings/:id/prices', () => {
  it('returns every recorded amount in order, with first-seen and last-confirmed dates', async () => {
    const auth = `Bearer ${await tokenFor(newUserId())}`;
    const http = request(app.getHttpServer());
    const res = await http
      .get(`/printings/${PRICED}/prices`)
      .set('Authorization', auth)
      .expect(200);
    const body = PriceHistory.parse(res.body);
    const rows = await history();
    expect(body).toMatchObject({ printingId: PRICED, source: 'YGOPRODeck', currency: 'USD' });
    expect(body.points).toEqual(
      rows.map((r) => ({
        amountMinor: r.amountMinor,
        observedAt: r.observedAt.toISOString(),
        confirmedAt: r.confirmedAt.toISOString(),
      })),
    );
    const empty = PriceHistory.parse(
      (await http.get(`/printings/${UNPRICED}/prices`).set('Authorization', auth).expect(200)).body,
    );
    expect(empty.points).toEqual([]);
    await http.get('/printings/no-such-printing/prices').set('Authorization', auth).expect(404);
  });
});

describe('GET /me/valuation', () => {
  it('values only priced copies and reports the rest as unpriced', async () => {
    const owner = newUserId();
    await db.inventoryLot.createMany({
      data: [
        {
          userId: owner,
          printingId: PRICED,
          edition: 'first',
          condition: 'near_mint',
          quantity: 2,
        },
        { userId: owner, printingId: PRICED, edition: 'unknown', condition: 'played', quantity: 1 },
        { userId: owner, printingId: UNPRICED, condition: 'near_mint', quantity: 1 },
      ],
    });
    const latest = (await history()).at(-1)!;
    const http = request(app.getHttpServer());
    const res = await http
      .get('/me/valuation')
      .set('Authorization', `Bearer ${await tokenFor(owner)}`)
      .expect(200);
    const summary = ValuationSummary.parse(res.body);

    expect(summary).toMatchObject({
      currency: 'USD',
      knownValueMinor: 3 * latest.amountMinor,
      copies: { total: 4, priced: 3 },
      printings: { total: 2, priced: 1 },
      pricesAsOf: latest.confirmedAt.toISOString(),
    });
    expect(summary.topPrintings).toEqual([
      expect.objectContaining({
        printingId: PRICED,
        cardName: 'Blue-Eyes White Dragon',
        setCode: 'LOB-001',
        quantity: 3,
        unitPriceMinor: latest.amountMinor,
        totalMinor: 3 * latest.amountMinor,
        image: expect.objectContaining({ thumbUrl: '/images/cards/small/89631139.jpg' }),
      }),
    ]);
    expect(summary.sets).toEqual([
      {
        setId: 'legend-of-blue-eyes-white-dragon',
        setName: 'Legend of Blue Eyes White Dragon',
        knownValueMinor: 3 * latest.amountMinor,
        copies: 4,
        pricedCopies: 3,
      },
    ]);
  });

  it('shows a new user an empty valuation, not someone else’s', async () => {
    const res = await request(app.getHttpServer())
      .get('/me/valuation')
      .set('Authorization', `Bearer ${await tokenFor(newUserId())}`)
      .expect(200);
    expect(ValuationSummary.parse(res.body)).toEqual({
      currency: 'USD',
      knownValueMinor: 0,
      copies: { total: 0, priced: 0 },
      printings: { total: 0, priced: 0 },
      pricesAsOf: null,
      topPrintings: [],
      sets: [],
    });
  });
});
