import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CardDetail, OpeningDetail, OpeningSummary, Purchase } from '@ygo/shared';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { buildApp, newUserId, ownerClient, seedUsers, tokenFor } from './helpers.js';

const SKULL = 'mrd-003-ultra_rare-unlimited-en';
const HARPIE = 'mrd-047-common-unlimited-en';
const OTHER_SET = 'srl-097-super_rare-unlimited-en';

let app: INestApplication;
let db: PrismaClient;
let http: ReturnType<typeof request>;

beforeAll(async () => {
  app = await buildApp();
  http = request(app.getHttpServer());
  db = ownerClient();
  await seedUsers(); // sample catalog only
});

afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

async function user() {
  const id = newUserId();
  return { id, auth: `Bearer ${await tokenFor(id)}` };
}

const opening = (overrides: Record<string, unknown> = {}) => ({
  idempotencyKey: randomUUID(),
  setId: 'mrd',
  openedOn: '2026-12-01',
  cardCount: 9,
  cards: [] as unknown[],
  ...overrides,
});

const ownedCopies = async (auth: string, printingId: string) =>
  CardDetail.parse(
    (await http.get(`/printings/${printingId}`).set('Authorization', auth).expect(200)).body,
  ).inventory.reduce((sum, lot) => sum + lot.quantity, 0);

describe('purchases and pack openings', () => {
  it('splits a box across its packs so the pack costs sum back to the box price', async () => {
    const { auth } = await user();
    const box = Purchase.parse(
      (
        await http
          .post('/me/purchases')
          .set('Authorization', auth)
          .send({
            description: 'Metal Raiders booster box',
            setId: 'mrd',
            packCount: 24,
            total: { amountMinor: 10000, currency: 'USD' },
            purchasedOn: '2026-11-30',
          })
          .expect(201)
      ).body,
    );
    expect(box).toMatchObject({ packCount: 24, packsOpened: 0, setName: 'Metal Raiders (sample)' });

    const costs: number[] = [];
    for (let i = 0; i < 24; i++) {
      const res = await http
        .post('/me/openings')
        .set('Authorization', auth)
        .send(opening({ purchaseId: box.id }))
        .expect(201);
      const body = OpeningDetail.parse(res.body);
      expect(body.purchase).toEqual({ id: box.id, description: 'Metal Raiders booster box' });
      costs.push(body.cost!.amountMinor);
    }
    expect(costs.reduce((a, b) => a + b, 0)).toBe(10000);
    expect(costs[0]).toBe(417);

    const full = await http
      .post('/me/openings')
      .set('Authorization', auth)
      .send(opening({ purchaseId: box.id }))
      .expect(409);
    expect(full.body.message).toMatch(/already recorded/);
    const [listed] = (await http.get('/me/purchases').set('Authorization', auth)).body;
    expect(Purchase.parse(listed).packsOpened).toBe(24);
  });

  it('adds the cards to the collection once, even when the request is retried', async () => {
    const { auth } = await user();
    const body = opening({
      cost: { amountMinor: 3500, currency: 'ILS' },
      cards: [
        { printingId: SKULL, edition: 'first', condition: 'near_mint', quantity: 1 },
        { printingId: HARPIE, quantity: 2 },
      ],
    });
    const first = OpeningDetail.parse(
      (await http.post('/me/openings').set('Authorization', auth).send(body).expect(201)).body,
    );
    // The PRD example: 35.00 over the 9 cards in the pack is 3.89 a card.
    expect(first.averageCost).toEqual({ amountMinor: 389, currency: 'ILS' });
    expect(first.cards.map((c) => [c.printing.id, c.edition, c.quantity])).toEqual([
      [SKULL, 'first', 1],
      [HARPIE, 'unknown', 2],
    ]);

    const retry = await http.post('/me/openings').set('Authorization', auth).send(body).expect(200);
    expect(retry.body.id).toBe(first.id);
    expect(await ownedCopies(auth, SKULL)).toBe(1);
    expect(await ownedCopies(auth, HARPIE)).toBe(2);
    const list = (await http.get('/me/openings').set('Authorization', auth)).body;
    expect(OpeningSummary.array().parse(list)).toHaveLength(1);
  });

  it('rejects inconsistent openings without changing anything', async () => {
    const { auth } = await user();
    const send = (body: object) => http.post('/me/openings').set('Authorization', auth).send(body);
    await send(opening({ cards: [{ printingId: OTHER_SET, quantity: 1 }] })).expect(400);
    await send(opening({ cardCount: 1, cards: [{ printingId: SKULL, quantity: 2 }] })).expect(400);
    await send(
      opening({ purchaseId: randomUUID(), cost: { amountMinor: 1, currency: 'USD' } }),
    ).expect(400);
    await send(opening({ purchaseId: randomUUID() })).expect(404);
    await send(opening({ setId: 'no-such-set' })).expect(400);
    await send(opening({ cost: { amountMinor: 1.5, currency: 'USD' } })).expect(400);
    expect(await ownedCopies(auth, SKULL)).toBe(0);
    expect((await http.get('/me/openings').set('Authorization', auth)).body).toEqual([]);
  });

  it('keeps each user’s purchases and openings private', async () => {
    const alice = await user();
    const bob = await user();
    const box = Purchase.parse(
      (
        await http
          .post('/me/purchases')
          .set('Authorization', alice.auth)
          .send({ description: 'Box', packCount: 2, purchasedOn: '2026-12-01' })
          .expect(201)
      ).body,
    );
    expect(box.total).toBeNull();
    const mine = OpeningDetail.parse(
      (
        await http
          .post('/me/openings')
          .set('Authorization', alice.auth)
          .send(opening({ purchaseId: box.id }))
          .expect(201)
      ).body,
    );
    // Unknown box price stays unknown for the pack too.
    expect(mine.cost).toBeNull();
    expect(mine.averageCost).toBeNull();

    expect((await http.get('/me/purchases').set('Authorization', bob.auth)).body).toEqual([]);
    expect((await http.get('/me/openings').set('Authorization', bob.auth)).body).toEqual([]);
    await http.get(`/me/openings/${mine.id}`).set('Authorization', bob.auth).expect(404);
    await http.delete(`/me/openings/${mine.id}`).set('Authorization', bob.auth).expect(404);
    await http
      .post('/me/openings')
      .set('Authorization', bob.auth)
      .send(opening({ purchaseId: box.id }))
      .expect(404);
  });

  it('removes an opening with its copies, unless those copies are already gone', async () => {
    const { auth } = await user();
    const recorded = OpeningDetail.parse(
      (
        await http
          .post('/me/openings')
          .set('Authorization', auth)
          .send(opening({ cards: [{ printingId: SKULL, quantity: 2 }] }))
          .expect(201)
      ).body,
    );
    // The user sold one copy since: undoing the opening would remove copies they no longer have.
    await http
      .put('/me/inventory/lots')
      .set('Authorization', auth)
      .send({ printingId: SKULL, condition: 'near_mint', quantity: 1 })
      .expect(200);
    await http.delete(`/me/openings/${recorded.id}`).set('Authorization', auth).expect(409);
    expect(await ownedCopies(auth, SKULL)).toBe(1);

    await http
      .put('/me/inventory/lots')
      .set('Authorization', auth)
      .send({ printingId: SKULL, condition: 'near_mint', quantity: 3 })
      .expect(200);
    await http.delete(`/me/openings/${recorded.id}`).set('Authorization', auth).expect(204);
    expect(await ownedCopies(auth, SKULL)).toBe(1);
    await http.get(`/me/openings/${recorded.id}`).set('Authorization', auth).expect(404);
  });

  it('values cards with today’s prices and, separately, with prices known on the day', async () => {
    await db.priceObservation.deleteMany({ where: { printingId: SKULL } });
    await db.priceObservation.create({
      data: {
        printingId: SKULL,
        source: 'ygoprodeck',
        currency: 'USD',
        amountMinor: 2500,
        observedAt: new Date('2026-01-10T04:00:00Z'),
        confirmedAt: new Date('2026-01-10T04:00:00Z'),
      },
    });
    const { auth } = await user();
    const cards = [
      { printingId: SKULL, quantity: 1 },
      { printingId: HARPIE, quantity: 3 },
    ];
    const before = OpeningDetail.parse(
      (
        await http
          .post('/me/openings')
          .set('Authorization', auth)
          .send(opening({ openedOn: '2026-01-05', cards }))
          .expect(201)
      ).body,
    );
    expect(before.valueNow).toEqual({
      knownValue: { amountMinor: 2500, currency: 'USD' },
      pricedCards: 1,
      listedCards: 4,
    });
    // No price was known on Jan 5, so none is used: not 0, just unpriced.
    expect(before.valueAtOpening).toMatchObject({ pricedCards: 0, listedCards: 4 });
    expect(before.cards.find((c) => c.printing.id === HARPIE)?.priceNow).toEqual({
      status: 'unknown',
    });

    const after = OpeningDetail.parse(
      (
        await http
          .post('/me/openings')
          .set('Authorization', auth)
          .send(opening({ openedOn: '2026-01-10', cards }))
          .expect(201)
      ).body,
    );
    expect(after.valueAtOpening).toMatchObject({
      knownValue: { amountMinor: 2500 },
      pricedCards: 1,
    });
  });
});
