import { z } from 'zod';

/**
 * Catalog entities are global (shared by every user).
 * A logical card is identified by its own id, never by its name.
 * A printing is one exact physical variant: set + set code + rarity + edition + language.
 */

export const CardKind = z.enum(['monster', 'spell', 'trap']);
export type CardKind = z.infer<typeof CardKind>;

export const Rarity = z.enum([
  'common',
  'rare',
  'super_rare',
  'ultra_rare',
  'secret_rare',
  'ultimate_rare',
  'ghost_rare',
  'starlight_rare',
]);
export type Rarity = z.infer<typeof Rarity>;

export const RARITY_LABELS: Record<Rarity, string> = {
  common: 'Common',
  rare: 'Rare',
  super_rare: 'Super Rare',
  ultra_rare: 'Ultra Rare',
  secret_rare: 'Secret Rare',
  ultimate_rare: 'Ultimate Rare',
  ghost_rare: 'Ghost Rare',
  starlight_rare: 'Starlight Rare',
};

/** Short code shown next to the colour so rarity is never conveyed by colour alone. */
export const RARITY_SHORT: Record<Rarity, string> = {
  common: 'C',
  rare: 'R',
  super_rare: 'SR',
  ultra_rare: 'UR',
  secret_rare: 'ScR',
  ultimate_rare: 'UtR',
  ghost_rare: 'GR',
  starlight_rare: 'StR',
};

export const Edition = z.enum(['first', 'unlimited', 'limited']);
export type Edition = z.infer<typeof Edition>;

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
  /** Full set code, e.g. "LOB-005". */
  setCode: z.string(),
  rarity: Rarity,
  edition: Edition.nullable(),
  language: Language,
  image: CardImage,
});
export type Printing = z.infer<typeof Printing>;
