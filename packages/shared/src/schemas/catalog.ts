import { z } from 'zod';

/**
 * Catalog entities are global (shared by every user).
 * A logical card is identified by its own id, never by its name.
 * A printing is one exact catalog variant: set + set code + rarity + language. Edition is not
 * part of it: the catalog source does not provide it, so the owner records it per lot.
 */

export const CardKind = z.enum(['monster', 'spell', 'trap', 'skill', 'token']);
export type CardKind = z.infer<typeof CardKind>;

/**
 * Rarity slug, e.g. "ultra_rare". Free text rather than an enum, so a rarity the app does not
 * know yet is kept as the source states it instead of being forced into a known value.
 */
export const Rarity = z
  .string()
  .regex(/^[a-z0-9_]+$/)
  .max(80);
export type Rarity = z.infer<typeof Rarity>;

type RarityInfo = { label: string; short: string };

/**
 * Known rarities in display order (lowest first). Short codes follow the source's own codes
 * where it has one. "unknown" marks a printing whose rarity the source does not state clearly.
 */
export const RARITIES = {
  common: { label: 'Common', short: 'C' },
  short_print: { label: 'Short Print', short: 'SP' },
  super_short_print: { label: 'Super Short Print', short: 'SSP' },
  rare: { label: 'Rare', short: 'R' },
  super_rare: { label: 'Super Rare', short: 'SR' },
  ultra_rare: { label: 'Ultra Rare', short: 'UR' },
  ultra_rare_pharaohs_rare: { label: "Ultra Rare (Pharaoh's Rare)", short: 'UR-PR' },
  secret_rare: { label: 'Secret Rare', short: 'ScR' },
  ultimate_rare: { label: 'Ultimate Rare', short: 'UtR' },
  ghost_rare: { label: 'Ghost Rare', short: 'GR' },
  ghost_gold_rare: { label: 'Ghost/Gold Rare', short: 'GGR' },
  gold_rare: { label: 'Gold Rare', short: 'GUR' },
  premium_gold_rare: { label: 'Premium Gold Rare', short: 'PG' },
  gold_secret_rare: { label: 'Gold Secret Rare', short: 'GScR' },
  platinum_rare: { label: 'Platinum Rare', short: 'PlR' },
  platinum_secret_rare: { label: 'Platinum Secret Rare', short: 'PlScR' },
  prismatic_secret_rare: { label: 'Prismatic Secret Rare', short: 'PScR' },
  extra_secret_rare: { label: 'Extra Secret Rare', short: 'EScR' },
  ultra_secret_rare: { label: 'Ultra Secret Rare', short: 'UScR' },
  '10000_secret_rare': { label: '10000 Secret Rare', short: '10000ScR' },
  quarter_century_secret_rare: { label: 'Quarter Century Secret Rare', short: 'QCScR' },
  starlight_rare: { label: 'Starlight Rare', short: 'StR' },
  collectors_rare: { label: "Collector's Rare", short: 'CR' },
  grand_master_rare: { label: 'Grand Master Rare', short: 'GMR' },
  starfoil_rare: { label: 'Starfoil Rare', short: 'SFR' },
  shatterfoil_rare: { label: 'Shatterfoil Rare', short: 'SHR' },
  mosaic_rare: { label: 'Mosaic Rare', short: 'MSR' },
  normal_parallel_rare: { label: 'Normal Parallel Rare', short: 'NPR' },
  super_parallel_rare: { label: 'Super Parallel Rare', short: 'SPR' },
  ultra_parallel_rare: { label: 'Ultra Parallel Rare', short: 'UPR' },
  duel_terminal_normal_parallel_rare: {
    label: 'Duel Terminal Normal Parallel Rare',
    short: 'DNPR',
  },
  duel_terminal_normal_rare_parallel_rare: {
    label: 'Duel Terminal Normal Rare Parallel Rare',
    short: 'DNRPR',
  },
  duel_terminal_rare_parallel_rare: { label: 'Duel Terminal Rare Parallel Rare', short: 'DRPR' },
  duel_terminal_super_parallel_rare: { label: 'Duel Terminal Super Parallel Rare', short: 'DSPR' },
  duel_terminal_ultra_parallel_rare: { label: 'Duel Terminal Ultra Parallel Rare', short: 'DUPR' },
  unknown: { label: 'Unknown rarity', short: '?' },
} as const satisfies Record<string, RarityInfo>;

export type KnownRarity = keyof typeof RARITIES;

export function isKnownRarity(slug: string): slug is KnownRarity {
  return Object.hasOwn(RARITIES, slug);
}

/** "Collector's Rare" -> "collectors_rare". Used by imports to turn source names into slugs. */
export function raritySlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/['\u2019]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

/** Display name; a slug the app does not know is shown as-is in readable form. */
export function rarityLabel(slug: Rarity): string {
  if (isKnownRarity(slug)) return RARITIES[slug].label;
  const words = slug.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function rarityShort(slug: Rarity): string {
  return isKnownRarity(slug) ? RARITIES[slug].short : rarityLabel(slug);
}

/** Sort key: known rarities in table order, unknown slugs after them, alphabetically. */
export function compareRarity(a: Rarity, b: Rarity): number {
  const order = Object.keys(RARITIES);
  const ia = isKnownRarity(a) ? order.indexOf(a) : order.length;
  const ib = isKnownRarity(b) ? order.indexOf(b) : order.length;
  return ia - ib || a.localeCompare(b);
}

/** Recorded by the owner on each inventory lot. "unknown" when they do not say. */
export const Edition = z.enum(['first', 'unlimited', 'limited', 'unknown']);
export type Edition = z.infer<typeof Edition>;

export const EDITION_LABELS: Record<Edition, string> = {
  first: '1st Edition',
  unlimited: 'Unlimited',
  limited: 'Limited Edition',
  unknown: 'Edition not specified',
};

export const Language = z.enum(['en', 'ja', 'de', 'fr', 'it', 'es', 'pt', 'ko']);
export type Language = z.infer<typeof Language>;

export const CardImage = z.object({
  /** Small image for galleries and lists. */
  thumbUrl: z.string().nullable(),
  /** Full image, only loaded on detail views. */
  fullUrl: z.string().nullable(),
});
export type CardImage = z.infer<typeof CardImage>;

export const Card = z.object({
  id: z.string(),
  name: z.string(),
  kind: CardKind,
  /** e.g. "Normal", "Effect", "Fusion", "Ritual", "Continuous", "Quick-Play". */
  subtype: z.string().nullable(),
  /** Monster attribute, e.g. "DARK". Null for spells and traps. */
  attribute: z.string().nullable(),
  /** Monster type, e.g. "Spellcaster". Null for spells and traps. */
  race: z.string().nullable(),
  level: z.number().int().nullable(),
  atk: z.number().int().nullable(),
  def: z.number().int().nullable(),
  /** Link monsters only. */
  linkRating: z.number().int().nullable(),
  /** Pendulum monsters only. */
  pendulumScale: z.number().int().nullable(),
  text: z.string(),
});
export type Card = z.infer<typeof Card>;

export const CardSet = z.object({
  id: z.string(),
  name: z.string(),
  /** Set code prefix, e.g. "LOB". */
  code: z.string(),
  releaseYear: z.number().int().nullable(),
  /** Number of distinct logical cards in the imported set list. */
  totalCards: z.number().int().nonnegative(),
  /** False while only part of the set list is imported; the UI must say so. */
  listComplete: z.boolean(),
  /** "sample" marks the development seed; real imports name their provider. */
  source: z.string(),
  boxArtUrl: z.string().nullable(),
});
export type CardSet = z.infer<typeof CardSet>;

export const Printing = z.object({
  id: z.string(),
  cardId: z.string(),
  setId: z.string(),
  /** Full set code, e.g. "LOB-005" or "LOB-EN005". */
  setCode: z.string(),
  rarity: Rarity,
  language: Language,
  image: CardImage,
});
export type Printing = z.infer<typeof Printing>;
