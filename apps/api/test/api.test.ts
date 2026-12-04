import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CardDetail,
  CardSet,
  CatalogEntry,
  computeCompletion,
  HealthResponse,
  listOf,
  pageOf,
  Profile,
  SetCardEntry,
  SetDetail,
  SetLotQuantityResponse,
  TrackedSetSummary,
} from '@ygo/shared';
import { buildOpenApi } from '../src/app.factory.js';
import { buildApp, newUserId, seedUsers, SUPABASE_URL, tokenFor } from './helpers.js';

let app: INestApplication;
let http: ReturnType<typeof request>;
const alice = newUserId();
const bob = newUserId();
let aliceAuth: string;
let bobAuth: string;

beforeAll(async () => {
  app = await buildApp();
  http = request(app.getHttpServer());
  await seedUsers(alice); // Bob starts with nothing.
  aliceAuth = `Bearer ${await tokenFor(alice)}`;
  bobAuth = `Bearer ${await tokenFor(bob)}`;
});

afterAll(async () => {
  await app.close();
});

describe('authentication', () => {
  it('keeps /health public and checks the database', async () => {
    const res = await http.get('/health').expect(200);
    expect(HealthResponse.parse(res.body)).toEqual({ status: 'ok', database: 'up' });
  });

  it('rejects requests without a token', async () => {
    await http.get('/me/tracked-sets').expect(401);
  });

  it('rejects a malformed authorization header', async () => {
    await http.get('/me/tracked-sets').set('Authorization', 'Token abc').expect(401);
  });

  it('rejects an expired token', async () => {
    const token = await tokenFor(alice, { expiresIn: Math.floor(Date.now() / 1000) - 60 });
    await http.get('/me/tracked-sets').set('Authorization', `Bearer ${token}`).expect(401);
  });

  it('rejects a token for another audience or issuer', async () => {
    const wrongAud = await tokenFor(alice, { audience: 'anon' });
    const wrongIss = await tokenFor(alice, { issuer: 'https://evil.example/auth/v1' });
    await http.get('/me/tracked-sets').set('Authorization', `Bearer ${wrongAud}`).expect(401);
    await http.get('/me/tracked-sets').set('Authorization', `Bearer ${wrongIss}`).expect(401);
  });

  it('rejects a token signed with a key outside the project JWKS', async () => {
    const { SignJWT, generateKeyPair } = await import('jose');
    const { privateKey } = await generateKeyPair('ES256');
    const forged = await new SignJWT({})
      .setProtectedHeader({ alg: 'ES256', kid: 'test-key' })
      .setSubject(alice)
      .setIssuer(`${SUPABASE_URL}/auth/v1`)
      .setAudience('authenticated')
      .setExpirationTime('1h')
      .sign(privateKey);
    await http.get('/me/tracked-sets').set('Authorization', `Bearer ${forged}`).expect(401);
  });
});

describe('GET /me', () => {
  it('creates the profile on first use and updates preferences', async () => {
    const created = Profile.parse(
      (await http.get('/me').set('Authorization', bobAuth).expect(200)).body,
    );
    expect(created).toMatchObject({ userId: bob, preferredView: 'grid' });

    const updated = await http
      .patch('/me/preferences')
      .set('Authorization', bobAuth)
      .send({ preferredView: 'binder' })
      .expect(200);
    expect(Profile.parse(updated.body).preferredView).toBe('binder');
  });

  it('rejects unknown preference fields', async () => {
    await http
      .patch('/me/preferences')
      .set('Authorization', bobAuth)
      .send({ preferredView: 'grid', userId: alice })
      .expect(400);
  });
});

describe('collection reads', () => {
  it('returns tracked sets with completion that counts unique cards', async () => {
    const res = await http.get('/me/tracked-sets').set('Authorization', aliceAuth).expect(200);
    const body = listOf(TrackedSetSummary).parse(res.body);
    expect(body.items.map((i) => i.set.id)).toEqual(['lob', 'mrd', 'srl']);
    // Pot of Greed is owned in two rarities but counts once: Summoned Skull + Pot of Greed.
    expect(body.items.find((i) => i.set.id === 'mrd')?.completion).toEqual({
      owned: 2,
      total: 5,
      percent: 40,
    });
    expect(body.items.every((i) => i.set.listComplete === false)).toBe(true);
  });

  it('matches the reference completion computed from the card list', async () => {
    const detail = SetDetail.parse(
      (await http.get('/sets/lob').set('Authorization', aliceAuth).expect(200)).body,
    );
    const cards = listOf(SetCardEntry).parse(
      (await http.get('/sets/lob/cards').set('Authorization', aliceAuth).expect(200)).body,
    ).items;
    const reference = computeCompletion(
      cards.filter((c) => c.ownedQuantity > 0).map((c) => c.card.id),
      cards.map((c) => c.card.id),
    );
    expect(detail.completion).toEqual(reference);
    expect(detail.tracked).toBe(true);
  });

  it('filters, sorts and validates the set card list', async () => {
    const get = async (q: string) =>
      listOf(SetCardEntry).parse(
        (await http.get(`/sets/lob/cards${q}`).set('Authorization', aliceAuth).expect(200)).body,
      ).items;
    const owned = await get('?ownership=owned');
    const missing = await get('?ownership=missing');
    expect(owned.length + missing.length).toBe(12);
    expect(owned.find((e) => e.printing.setCode === 'LOB-001')?.ownedQuantity).toBe(3);
    expect((await get('?q=dark')).map((e) => e.card.name).sort()).toEqual([
      'Dark Hole',
      'Dark Magician',
    ]);
    const res = await http.get('/sets/lob/cards?ownership=bogus').set('Authorization', aliceAuth);
    expect(res.status).toBe(400);
    await http
      .get('/sets/lob/cards?rarity=Ultra%20Rare')
      .set('Authorization', aliceAuth)
      .expect(400);
    expect((await get('?rarity=common')).every((e) => e.printing.rarity === 'common')).toBe(true);
  });

  it('lists the rarities present in a set, in display order', async () => {
    const res = await http.get('/sets/mrd').set('Authorization', aliceAuth).expect(200);
    expect(SetDetail.parse(res.body).rarities).toEqual([
      'common',
      'rare',
      'ultra_rare',
      'secret_rare',
    ]);
  });

  it('returns card detail with the exact printing and an unknown price', async () => {
    const res = await http
      .get('/printings/mrd-125-secret_rare-unlimited-en')
      .set('Authorization', aliceAuth)
      .expect(200);
    const body = CardDetail.parse(res.body);
    expect(body.card.name).toBe('Pot of Greed');
    expect(body.alternatePrintings.map((p) => p.rarity)).toEqual(['rare']);
    expect(body.inventory).toEqual([expect.objectContaining({ condition: 'mint', quantity: 1 })]);
    expect(body.price).toEqual({ status: 'unknown' });
  });

  it('returns 404 for unknown sets and printings', async () => {
    await http.get('/sets/nope').set('Authorization', aliceAuth).expect(404);
    await http.get('/printings/nope').set('Authorization', aliceAuth).expect(404);
  });
});

describe('isolation between users', () => {
  it('shows another user none of the first user’s data', async () => {
    const sets = listOf(TrackedSetSummary).parse(
      (await http.get('/me/tracked-sets').set('Authorization', bobAuth).expect(200)).body,
    );
    expect(sets.items).toEqual([]);

    const lob = SetDetail.parse((await http.get('/sets/lob').set('Authorization', bobAuth)).body);
    expect(lob.completion.owned).toBe(0);
    expect(lob.tracked).toBe(false);

    const cards = listOf(SetCardEntry).parse(
      (await http.get('/sets/lob/cards').set('Authorization', bobAuth)).body,
    );
    expect(cards.items.every((c) => c.ownedQuantity === 0)).toBe(true);

    const detail = CardDetail.parse(
      (await http.get('/printings/lob-001-ultra_rare-unlimited-en').set('Authorization', bobAuth))
        .body,
    );
    expect(detail.inventory).toEqual([]);
  });

  it('never lets a write touch another user’s rows', async () => {
    await http
      .put('/me/inventory/lots')
      .set('Authorization', bobAuth)
      .send({ printingId: 'lob-001-ultra_rare-unlimited-en', condition: 'near_mint', quantity: 9 })
      .expect(200);
    const aliceDetail = CardDetail.parse(
      (await http.get('/printings/lob-001-ultra_rare-unlimited-en').set('Authorization', aliceAuth))
        .body,
    );
    expect(aliceDetail.inventory.find((l) => l.condition === 'near_mint')?.quantity).toBe(2);
  });
});

describe('collection writes', () => {
  it('tracks and untracks a set', async () => {
    const carol = newUserId();
    const auth = `Bearer ${await tokenFor(carol)}`;
    const tracked = await http
      .post('/me/tracked-sets')
      .set('Authorization', auth)
      .send({ setId: 'srl' })
      .expect(200);
    expect(SetDetail.parse(tracked.body).tracked).toBe(true);
    // Tracking twice is harmless.
    await http
      .post('/me/tracked-sets')
      .set('Authorization', auth)
      .send({ setId: 'srl' })
      .expect(200);
    const list = listOf(TrackedSetSummary).parse(
      (await http.get('/me/tracked-sets').set('Authorization', auth)).body,
    );
    expect(list.items.map((i) => i.set.id)).toEqual(['srl']);

    await http.delete('/me/tracked-sets/srl').set('Authorization', auth).expect(204);
    const after = listOf(TrackedSetSummary).parse(
      (await http.get('/me/tracked-sets').set('Authorization', auth)).body,
    );
    expect(after.items).toEqual([]);
  });

  it('returns 404 when tracking an unknown set', async () => {
    await http
      .post('/me/tracked-sets')
      .set('Authorization', bobAuth)
      .send({ setId: 'nope' })
      .expect(404);
  });

  it('sets lot quantities idempotently and removes a lot at 0', async () => {
    const dave = newUserId();
    const auth = `Bearer ${await tokenFor(dave)}`;
    const body = { printingId: 'srl-097-super_rare-unlimited-en', condition: 'good', quantity: 2 };

    const first = SetLotQuantityResponse.parse(
      (await http.put('/me/inventory/lots').set('Authorization', auth).send(body).expect(200)).body,
    );
    const second = SetLotQuantityResponse.parse(
      (await http.put('/me/inventory/lots').set('Authorization', auth).send(body).expect(200)).body,
    );
    expect(second.lot?.id).toBe(first.lot?.id);
    expect(second.lot?.quantity).toBe(2);

    const detail = CardDetail.parse(
      (await http.get(`/printings/${body.printingId}`).set('Authorization', auth)).body,
    );
    expect(detail.inventory).toHaveLength(1);

    const removed = SetLotQuantityResponse.parse(
      (
        await http
          .put('/me/inventory/lots')
          .set('Authorization', auth)
          .send({ ...body, quantity: 0 })
          .expect(200)
      ).body,
    );
    expect(removed.lot).toBeNull();
  });

  it('keeps editions of the same printing and condition in separate lots', async () => {
    const erin = newUserId();
    const auth = `Bearer ${await tokenFor(erin)}`;
    const printingId = 'srl-061-super_rare-unlimited-en';
    const put = (edition: string | undefined, quantity: number) =>
      http
        .put('/me/inventory/lots')
        .set('Authorization', auth)
        .send({ printingId, condition: 'near_mint', quantity, ...(edition ? { edition } : {}) })
        .expect(200);

    await put('first', 1);
    await put('unlimited', 2);
    // Without an edition the lot is recorded as "unknown", never guessed.
    const unknown = SetLotQuantityResponse.parse((await put(undefined, 1)).body);
    expect(unknown.lot?.edition).toBe('unknown');

    const lots = async () =>
      CardDetail.parse(
        (await http.get(`/printings/${printingId}`).set('Authorization', auth).expect(200)).body,
      ).inventory.map((l) => [l.edition, l.quantity]);
    expect(await lots()).toEqual([
      ['first', 1],
      ['unlimited', 2],
      ['unknown', 1],
    ]);

    // Removing one edition leaves the others.
    await put('unlimited', 0);
    expect(await lots()).toEqual([
      ['first', 1],
      ['unknown', 1],
    ]);

    await http
      .put('/me/inventory/lots')
      .set('Authorization', auth)
      .send({ printingId, condition: 'near_mint', quantity: 1, edition: 'second' })
      .expect(400);
  });

  it('validates lot bodies and unknown printings', async () => {
    await http
      .put('/me/inventory/lots')
      .set('Authorization', bobAuth)
      .send({ printingId: 'x', condition: 'pristine', quantity: -1 })
      .expect(400);
    await http
      .put('/me/inventory/lots')
      .set('Authorization', bobAuth)
      .send({ printingId: 'nope', condition: 'good', quantity: 1 })
      .expect(404);
  });
});

describe('catalog search', () => {
  it('finds sets by name or code, paginated', async () => {
    const res = await http
      .get('/catalog/sets?q=metal raiders&pageSize=5')
      .set('Authorization', bobAuth)
      .expect(200);
    const body = pageOf(CardSet).parse(res.body);
    expect(body).toMatchObject({ page: 1, pageSize: 5 });
    expect(body.items.map((s) => s.id)).toContain('mrd');
    expect(body.items.find((s) => s.id === 'mrd')?.totalCards).toBe(5);

    const byCode = pageOf(CardSet).parse(
      (await http.get('/catalog/sets?q=SRL').set('Authorization', bobAuth).expect(200)).body,
    );
    expect(byCode.items.map((s) => s.id)).toContain('srl');
  });

  it('searches printings with the signed-in user’s ownership', async () => {
    const search = async (auth: string, q: string) =>
      pageOf(CatalogEntry).parse(
        (await http.get(`/catalog/printings${q}`).set('Authorization', auth).expect(200)).body,
      );
    const owned = await search(aliceAuth, '?setId=lob&ownership=owned');
    expect(owned.items.map((e) => e.printing.setCode).sort()).toEqual([
      'LOB-001',
      'LOB-005',
      'LOB-007',
      'LOB-073',
    ]);
    expect(owned.items.find((e) => e.printing.setCode === 'LOB-001')).toMatchObject({
      ownedQuantity: 3,
      setName: 'Legend of Blue Eyes White Dragon (sample)',
    });
    // A new user owns nothing; Alice's lots never show up for them.
    const newcomer = `Bearer ${await tokenFor(newUserId())}`;
    expect((await search(newcomer, '?setId=lob&ownership=owned')).total).toBe(0);
    expect((await search(newcomer, '?setId=lob&ownership=missing')).total).toBe(12);

    const byName = await search(newcomer, '?q=pot of greed&setId=mrd');
    expect(byName.items.map((e) => e.printing.rarity).sort()).toEqual(['rare', 'secret_rare']);
    expect(byName.items.every((e) => e.ownedQuantity === 0)).toBe(true);

    const byCode = await search(bobAuth, '?q=lob-07&setId=lob');
    expect(byCode.items.map((e) => e.printing.setCode).sort()).toEqual(['LOB-070', 'LOB-073']);

    const spells = await search(bobAuth, '?setId=srl&kind=spell');
    expect(spells.items.every((e) => e.card.kind === 'spell')).toBe(true);

    const paged = await search(bobAuth, '?setId=lob&pageSize=5&page=3');
    expect(paged).toMatchObject({ total: 12, page: 3, pageSize: 5 });
    expect(paged.items).toHaveLength(2);
  });

  it('validates catalog queries', async () => {
    await http.get('/catalog/printings?pageSize=500').set('Authorization', bobAuth).expect(400);
    await http.get('/catalog/printings?kind=wizard').set('Authorization', bobAuth).expect(400);
    await http.get('/catalog/sets?sort=random').set('Authorization', bobAuth).expect(400);
    await http.get('/catalog/sets').expect(401);
  });
});

describe('OpenAPI document', () => {
  it('documents every endpoint', () => {
    expect(Object.keys(buildOpenApi(app).paths).sort()).toEqual([
      '/catalog/printings',
      '/catalog/sets',
      '/catalog/sets/{setId}/refresh',
      '/health',
      '/jobs/{jobId}',
      '/me',
      '/me/inventory/lots',
      '/me/openings',
      '/me/openings/{openingId}',
      '/me/preferences',
      '/me/purchases',
      '/me/tracked-sets',
      '/me/tracked-sets/{setId}',
      '/me/valuation',
      '/printings/{printingId}',
      '/printings/{printingId}/prices',
      '/sets/{setId}',
      '/sets/{setId}/cards',
    ]);
  });
});
