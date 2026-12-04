import { z } from 'zod';
import { PageQuery } from './api.js';
import { Card, CardKind, CardSet, Edition, Printing, Rarity } from './catalog.js';

/** Private, per-user data. */

export const Condition = z.enum([
  'mint',
  'near_mint',
  'excellent',
  'good',
  'light_played',
  'played',
  'poor',
]);
export type Condition = z.infer<typeof Condition>;

export const CONDITION_LABELS: Record<Condition, string> = {
  mint: 'Mint',
  near_mint: 'Near Mint',
  excellent: 'Excellent',
  good: 'Good',
  light_played: 'Light Played',
  played: 'Played',
  poor: 'Poor',
};

/**
 * An aggregated stack of identical copies: same exact printing (which includes the language),
 * same edition and same condition. Two Near Mint copies and one Played copy are two lots.
 */
export const InventoryLot = z.object({
  id: z.string(),
  printingId: z.string(),
  edition: Edition,
  condition: Condition,
  quantity: z.number().int().positive(),
});
export type InventoryLot = z.infer<typeof InventoryLot>;

export const Completion = z.object({
  owned: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  /** 0–100, rounded to two decimals. */
  percent: z.number().min(0).max(100),
});
export type Completion = z.infer<typeof Completion>;

export const TrackedSetSummary = z.object({
  set: CardSet,
  completion: Completion,
});
export type TrackedSetSummary = z.infer<typeof TrackedSetSummary>;

export const SetDetail = z.object({
  set: CardSet,
  completion: Completion,
  /** Whether the signed-in user tracks this set. */
  tracked: z.boolean(),
  /** Rarities present in the set, in display order (for the rarity filter). */
  rarities: z.array(Rarity),
});
export type SetDetail = z.infer<typeof SetDetail>;

/** One row in a set view: an exact printing plus how many copies the user owns of it. */
export const SetCardEntry = z.object({
  printing: Printing,
  card: Card,
  ownedQuantity: z.number().int().nonnegative(),
});
export type SetCardEntry = z.infer<typeof SetCardEntry>;

export const OwnershipFilter = z.enum(['all', 'owned', 'missing']);
export type OwnershipFilter = z.infer<typeof OwnershipFilter>;

export const SetCardsQuery = z.object({
  ownership: OwnershipFilter.default('all'),
  rarity: Rarity.optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(['code', 'name']).default('code'),
});
export type SetCardsQuery = z.infer<typeof SetCardsQuery>;

/** GET /catalog/sets: browse or search sets by name or code. */
export const CatalogSetsQuery = PageQuery.extend({
  q: z.string().trim().max(100).optional(),
  sort: z.enum(['release', 'name']).default('release'),
});
export type CatalogSetsQuery = z.infer<typeof CatalogSetsQuery>;

/**
 * GET /catalog/printings: search the shared catalog by card name, set code or passcode, with the
 * signed-in user's ownership available as a filter.
 */
export const CatalogPrintingsQuery = PageQuery.extend({
  q: z.string().trim().max(100).optional(),
  setId: z.string().max(200).optional(),
  kind: CardKind.optional(),
  rarity: Rarity.optional(),
  ownership: OwnershipFilter.default('all'),
});
export type CatalogPrintingsQuery = z.infer<typeof CatalogPrintingsQuery>;

/** A catalog search result: a set card entry plus the name of its set. */
export const CatalogEntry = SetCardEntry.extend({ setName: z.string() });
export type CatalogEntry = z.infer<typeof CatalogEntry>;

/** Price provenance. "unknown" is a first-class value: no price is ever invented. */
export const PriceInfo = z.discriminatedUnion('status', [
  z.object({ status: z.literal('unknown') }),
  z.object({
    status: z.literal('known'),
    /** Integer minor units (cents / agorot). */
    amountMinor: z.number().int().nonnegative(),
    currency: z.enum(['USD', 'EUR', 'ILS']),
    source: z.string(),
    observedAt: z.string(),
    precision: z.enum(['card', 'printing']),
  }),
]);
export type PriceInfo = z.infer<typeof PriceInfo>;

export const CardDetail = z.object({
  card: Card,
  printing: Printing,
  set: CardSet,
  /** Other printings of the same logical card. */
  alternatePrintings: z.array(Printing),
  inventory: z.array(InventoryLot),
  price: PriceInfo,
});
export type CardDetail = z.infer<typeof CardDetail>;

/** Response of PUT /me/inventory/lots: the lot, or null when quantity 0 removed it. */
export const SetLotQuantityResponse = z.object({ lot: InventoryLot.nullable() });
export type SetLotQuantityResponse = z.infer<typeof SetLotQuantityResponse>;

/** Body of PUT /me/inventory/lots. Sets the quantity; 0 removes the lot. Idempotent. */
export const SetLotQuantityBody = z.object({
  printingId: z.string().min(1).max(200),
  edition: Edition.default('unknown'),
  condition: Condition,
  quantity: z.number().int().min(0).max(9999),
});
export type SetLotQuantityBody = z.infer<typeof SetLotQuantityBody>;

/** Body of POST /me/tracked-sets. */
export const TrackSetBody = z.object({ setId: z.string().min(1).max(100) });
export type TrackSetBody = z.infer<typeof TrackSetBody>;

export const CardViewPreference = z.enum(['grid', 'table', 'binder']);
export type CardViewPreference = z.infer<typeof CardViewPreference>;

export const Profile = z.object({
  userId: z.string(),
  displayName: z.string().nullable(),
  preferredView: CardViewPreference,
  preferredCurrency: z.string(),
});
export type Profile = z.infer<typeof Profile>;

/** Body of PATCH /me/preferences. */
export const UpdatePreferencesBody = z
  .object({ preferredView: CardViewPreference.optional() })
  .strict();
export type UpdatePreferencesBody = z.infer<typeof UpdatePreferencesBody>;
