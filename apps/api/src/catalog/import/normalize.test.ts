import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  mapRarity,
  normalizeCard,
  normalizeCatalog,
  passcodeOf,
  printingIdOf,
  setSlug,
} from './normalize.js';
import { YgoCardInfo, YgoSet, type YgoCard } from './ygoprodeck.schemas.js';

// Recorded YGOPRODeck responses: all of LOB plus edge cases (see test/fixtures/ygoprodeck).
const fixture = (name: string) =>
  JSON.parse(
    readFileSync(new URL(`../../../test/fixtures/ygoprodeck/${name}`, import.meta.url), 'utf8'),
  ) as unknown;
const sets = YgoSet.array().parse(fixture('cardsets.json'));
const cards = YgoCardInfo.parse(fixture('cardinfo.json')).data;
const card = (id: number) => cards.find((c) => c.id === id)!;
const LOB = 'legend-of-blue-eyes-white-dragon';

describe('identifiers', () => {
  it('slugs set names, ignoring case and apostrophes', () => {
    expect(setSlug('Legend of Blue Eyes White Dragon')).toBe(LOB);
    expect(setSlug("Yu-Gi-Oh! 5D's Tag Force 5 promotional cards")).toBe(
      setSlug("Yu-Gi-Oh! 5D's Tag Force 5 Promotional Cards"),
    );
  });

  it('pads passcodes to eight digits and keeps longer ones', () => {
    expect(passcodeOf(4731783)).toBe('04731783');
    expect(passcodeOf(300302022)).toBe('300302022');
  });

  it('builds URL-safe printing ids', () => {
    expect(printingIdOf('LOB-EN001', 'ultra_rare')).toBe('lob-en001-ultra_rare-en');
    expect(printingIdOf('MF03-EN0??', 'common')).toBe('mf03-en0---common-en');
  });
});

describe('rarities', () => {
  it('maps source names, typos and aliases to known rarities', () => {
    expect(mapRarity('Ultra Rare')).toBe('ultra_rare');
    expect(mapRarity('PLatinum Secret Rare')).toBe('platinum_secret_rare');
    expect(mapRarity("Collector's Rare")).toBe('collectors_rare');
    expect(mapRarity('Starfoil')).toBe('starfoil_rare');
    expect(mapRarity('Extra Secret')).toBe('extra_secret_rare');
  });

  it('stores values that are not rarities as unknown instead of guessing', () => {
    for (const junk of ['Reprint', 'New', '2', 'European debut', 'Cr', 'Unknown Rarity']) {
      expect(mapRarity(junk)).toBe('unknown');
    }
  });
});

describe('normalizeCard', () => {
  it('maps a normal monster', () => {
    expect(normalizeCard(card(89631139))).toMatchObject({
      passcode: '89631139',
      name: 'Blue-Eyes White Dragon',
      kind: 'monster',
      subtype: 'Normal',
      attribute: 'LIGHT',
      race: 'Dragon',
      level: 8,
      atk: 3000,
      def: 2500,
      linkRating: null,
      pendulumScale: null,
    });
  });

  it('keeps every artwork passcode', () => {
    const blueEyes = normalizeCard(card(89631139));
    expect(blueEyes.artPasscodes).toContain('89631139');
    expect(blueEyes.artPasscodes.length).toBeGreaterThan(1);
  });

  it('maps link and pendulum monsters without inventing a level or DEF', () => {
    const link = normalizeCard(card(4731783));
    expect(link).toMatchObject({ kind: 'monster', subtype: 'Link', linkRating: 4, def: null });
    expect(link.level).toBeNull();
    expect(normalizeCard(card(15308295))).toMatchObject({ subtype: 'Pendulum Effect' });
    expect(normalizeCard(card(15308295)).pendulumScale).toEqual(expect.any(Number));
  });

  it('maps spells, skills and tokens to their own kinds', () => {
    expect(normalizeCard(card(98864751))).toMatchObject({
      kind: 'spell',
      subtype: 'Equip',
      race: null,
      atk: null,
    });
    expect(normalizeCard(card(300302022))).toMatchObject({ kind: 'skill', subtype: null });
    expect(normalizeCard(card(44052075))).toMatchObject({ kind: 'token', subtype: null });
  });

  it('keeps missing text empty rather than inventing it', () => {
    const bare: YgoCard = { id: 1, name: 'X', type: 'Spell Card', frameType: 'spell' };
    expect(normalizeCard(bare).text).toBe('');
  });
});

describe('normalizeCatalog', () => {
  const catalog = normalizeCatalog(sets, cards);
  const set = (id: string) => catalog.sets.find((s) => s.id === id)!;

  it('imports the full LOB list and marks it complete', () => {
    const lob = catalog.printings.filter((p) => p.setId === LOB);
    expect(new Set(lob.map((p) => p.setCode)).size).toBe(355);
    expect(new Set(lob.map((p) => p.passcode)).size).toBe(126);
    expect(set(LOB)).toMatchObject({
      code: 'LOB',
      releaseDate: '2002-03-08',
      expectedPrintings: 355,
      listComplete: true,
    });
  });

  it('leaves sets with only part of their list partial', () => {
    expect(set('magnificent-monsters').listComplete).toBe(false);
  });

  it('skips and reports printings the source lists on several cards', () => {
    expect(catalog.printings.some((p) => p.setCode.startsWith('BLCR-EN01'))).toBe(false);
    expect(catalog.issues.ambiguousPrintings).toEqual([
      expect.objectContaining({ setCode: 'BLCR-EN015', passcodes: ['45236142', '71620241'] }),
      expect.objectContaining({ setCode: 'BLCR-EN016', passcodes: ['45236142', '71620241'] }),
    ]);
  });

  it('reports unmapped rarities and keeps the printing as unknown', () => {
    expect(catalog.issues.unmappedRarities).toEqual({ Reprint: 1 });
    expect(catalog.printings.find((p) => p.setCode === 'WCPP-EN018')?.rarity).toBe('unknown');
  });

  it('merges set names that differ only in case', () => {
    const tf5 = catalog.printings.filter((p) => p.setCode === 'TF05-EN002');
    expect(new Set(tf5.map((p) => p.setId)).size).toBe(1);
    expect(tf5.map((p) => p.rarity).sort()).toEqual(['super_rare', 'ultra_rare']);
    expect(catalog.issues.setsNotInList).toEqual([]);
  });

  it('keeps cards without printings in the catalog', () => {
    expect(catalog.cards.some((c) => c.passcode === '149694341')).toBe(true);
  });

  it('creates and reports sets that cards use but the set list lacks', () => {
    const withoutList = normalizeCatalog(
      sets.filter((s) => s.set_name !== 'Star Pack VRAINS'),
      cards,
    );
    expect(withoutList.issues.setsNotInList).toEqual(['Star Pack VRAINS']);
    expect(withoutList.sets.find((s) => s.id === 'star-pack-vrains')).toMatchObject({
      code: 'SP18',
      expectedPrintings: null,
      listComplete: false,
    });
  });

  it('limits a single-set import to that set and its cards', () => {
    const only = normalizeCatalog(sets, cards, { onlySet: 'legend of blue eyes white dragon' });
    expect(only.sets.map((s) => s.id)).toEqual([LOB]);
    expect(only.cards).toHaveLength(126);
    expect(only.printings.every((p) => p.setId === LOB)).toBe(true);
  });

  it('keeps box art only from the source image host', () => {
    const withArt = (set_image: string) =>
      normalizeCatalog(
        sets.map((s) =>
          s.set_name === 'Legend of Blue Eyes White Dragon' ? { ...s, set_image } : s,
        ),
        cards,
      ).sets.find((s) => s.id === LOB)!.boxArtSource;
    expect(withArt('https://images.ygoprodeck.com/images/sets/LOB.jpg')).toBe(
      'https://images.ygoprodeck.com/images/sets/LOB.jpg',
    );
    expect(withArt('https://evil.example/LOB.jpg')).toBeNull();
    expect(withArt('http://images.ygoprodeck.com/images/sets/LOB.jpg')).toBeNull();
    expect(withArt('not a url')).toBeNull();
  });

  it('refuses two different set names that share an id', () => {
    const clash = [...sets, { ...sets[0]!, set_name: `${sets[0]!.set_name}!` }];
    expect(() => normalizeCatalog(clash, cards)).toThrow(/same id/);
  });
});
