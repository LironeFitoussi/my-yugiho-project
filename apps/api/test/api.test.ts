import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CardDetail,
  HealthResponse,
  listOf,
  SetCardEntry,
  SetDetail,
  TrackedSetSummary,
} from '@ygo/shared';
import { buildOpenApi, createApp } from '../src/app.factory.js';

let app: INestApplication;
let http: ReturnType<typeof request>;

beforeAll(async () => {
  app = await createApp();
  app.useLogger(false);
  await app.init();
  http = request(app.getHttpServer());
});

afterAll(async () => {
  await app.close();
});

describe('GET /health', () => {
  it('reports the mock data source', async () => {
    const res = await http.get('/health').expect(200);
    expect(HealthResponse.parse(res.body)).toEqual({ status: 'ok', dataSource: 'mock' });
  });
});

describe('GET /me/tracked-sets', () => {
  it('returns the tracked sets with completion that matches the contract', async () => {
    const res = await http.get('/me/tracked-sets').expect(200);
    const body = listOf(TrackedSetSummary).parse(res.body);
    expect(body.items.map((i) => i.set.id)).toEqual(['lob', 'mrd', 'srl']);
  });

  it('counts two rarities of the same card once', async () => {
    const res = await http.get('/me/tracked-sets').expect(200);
    const mrd = listOf(TrackedSetSummary)
      .parse(res.body)
      .items.find((i) => i.set.id === 'mrd');
    // Owned: Summoned Skull + Pot of Greed (rare and secret rare) = 2 unique cards.
    expect(mrd?.completion).toEqual({ owned: 2, total: 5, percent: 40 });
  });
});

describe('GET /sets/:setId', () => {
  it('returns the set header with completion', async () => {
    const res = await http.get('/sets/lob').expect(200);
    const body = SetDetail.parse(res.body);
    expect(body.set.code).toBe('LOB');
    expect(body.completion).toEqual({ owned: 4, total: 12, percent: 33.33 });
  });

  it('returns 404 for an unknown set', async () => {
    await http.get('/sets/nope').expect(404);
  });
});

describe('GET /sets/:setId/cards', () => {
  const entries = async (query: string) => {
    const res = await http.get(`/sets/lob/cards${query}`).expect(200);
    return listOf(SetCardEntry).parse(res.body).items;
  };

  it('lists every printing sorted by set code by default', async () => {
    const items = await entries('');
    expect(items).toHaveLength(12);
    const codes = items.map((i) => i.printing.setCode);
    expect(codes).toEqual([...codes].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })));
  });

  it('sums owned quantity across condition lots', async () => {
    const items = await entries('');
    const blueEyes = items.find((i) => i.printing.setCode === 'LOB-001');
    expect(blueEyes?.ownedQuantity).toBe(3);
  });

  it('filters owned and missing printings', async () => {
    const owned = await entries('?ownership=owned');
    const missing = await entries('?ownership=missing');
    expect(owned.every((i) => i.ownedQuantity > 0)).toBe(true);
    expect(missing.every((i) => i.ownedQuantity === 0)).toBe(true);
    expect(owned.length + missing.length).toBe(12);
  });

  it('filters by rarity and by name or code', async () => {
    expect((await entries('?rarity=common')).every((i) => i.printing.rarity === 'common')).toBe(
      true,
    );
    expect((await entries('?q=dark')).map((i) => i.card.name).sort()).toEqual([
      'Dark Hole',
      'Dark Magician',
    ]);
    expect((await entries('?q=lob-007')).map((i) => i.card.name)).toEqual(['Celtic Guardian']);
  });

  it('sorts by name', async () => {
    const names = (await entries('?sort=name')).map((i) => i.card.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });

  it('rejects invalid query values with field issues', async () => {
    const res = await http.get('/sets/lob/cards?ownership=bogus').expect(400);
    expect(res.body.issues[0].path).toBe('ownership');
  });
});

describe('GET /printings/:printingId', () => {
  it('returns the exact printing, the user inventory and an unknown price', async () => {
    const res = await http.get('/printings/mrd-mrd-125-secret_rare-en').expect(200);
    const body = CardDetail.parse(res.body);
    expect(body.card.name).toBe('Pot of Greed');
    expect(body.printing.rarity).toBe('secret_rare');
    expect(body.alternatePrintings.map((p) => p.rarity)).toEqual(['rare']);
    expect(body.inventory).toHaveLength(1);
    expect(body.price).toEqual({ status: 'unknown' });
  });

  it('returns 404 for an unknown printing', async () => {
    await http.get('/printings/nope').expect(404);
  });
});

describe('OpenAPI document', () => {
  it('documents every endpoint', () => {
    const doc = buildOpenApi(app);
    expect(Object.keys(doc.paths).sort()).toEqual([
      '/health',
      '/me/tracked-sets',
      '/printings/{printingId}',
      '/sets/{setId}',
      '/sets/{setId}/cards',
    ]);
  });
});
