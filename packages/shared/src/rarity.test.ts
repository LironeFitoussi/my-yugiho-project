import { describe, expect, it } from 'vitest';
import {
  compareRarity,
  isKnownRarity,
  Rarity,
  RARITIES,
  rarityLabel,
  raritySlug,
  rarityShort,
} from './schemas/catalog.js';

describe('rarity slugs', () => {
  it('turns source names into slugs', () => {
    expect(raritySlug('Ultra Rare')).toBe('ultra_rare');
    expect(raritySlug("Collector's Rare")).toBe('collectors_rare');
    expect(raritySlug('Collector’s Rare')).toBe('collectors_rare');
    expect(raritySlug('PLatinum Secret Rare')).toBe('platinum_secret_rare');
    expect(raritySlug("Ultra Rare (Pharaoh's Rare)")).toBe('ultra_rare_pharaohs_rare');
    expect(raritySlug('Ghost/Gold Rare')).toBe('ghost_gold_rare');
    expect(raritySlug('10000 Secret Rare')).toBe('10000_secret_rare');
  });

  it('only defines slugs that are valid rarity values', () => {
    for (const slug of Object.keys(RARITIES)) {
      expect(Rarity.safeParse(slug).success).toBe(true);
      expect(raritySlug(RARITIES[slug as keyof typeof RARITIES].label)).toBe(
        slug === 'unknown' ? 'unknown_rarity' : slug,
      );
    }
  });

  it('rejects values that are not slugs', () => {
    expect(Rarity.safeParse('Ultra Rare').success).toBe(false);
    expect(Rarity.safeParse('').success).toBe(false);
  });
});

describe('rarity display', () => {
  it('labels known rarities and keeps unknown ones readable, not guessed', () => {
    expect(rarityLabel('secret_rare')).toBe('Secret Rare');
    expect(rarityShort('secret_rare')).toBe('ScR');
    expect(isKnownRarity('european_debut')).toBe(false);
    expect(rarityLabel('european_debut')).toBe('European debut');
    expect(rarityShort('european_debut')).toBe('European debut');
  });

  it('sorts known rarities in table order and unknown ones last', () => {
    const sorted = ['zzz', 'secret_rare', 'common', 'aaa', 'ultra_rare', 'short_print'].sort(
      compareRarity,
    );
    expect(sorted).toEqual(['common', 'short_print', 'ultra_rare', 'secret_rare', 'aaa', 'zzz']);
  });
});
