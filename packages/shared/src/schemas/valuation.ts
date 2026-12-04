import { z } from 'zod';
import { CardImage, Rarity } from './catalog.js';

/** One owned printing in the valuation, with its known unit price. */
export const ValuedPrinting = z.object({
  printingId: z.string(),
  setId: z.string(),
  setName: z.string(),
  setCode: z.string(),
  rarity: Rarity,
  cardName: z.string(),
  image: CardImage,
  quantity: z.number().int().positive(),
  unitPriceMinor: z.number().int().positive(),
  totalMinor: z.number().int().positive(),
  /** When the source last confirmed this price. */
  priceDate: z.string(),
});
export type ValuedPrinting = z.infer<typeof ValuedPrinting>;

export const SetValuation = z.object({
  setId: z.string(),
  setName: z.string(),
  knownValueMinor: z.number().int().nonnegative(),
  copies: z.number().int().nonnegative(),
  pricedCopies: z.number().int().nonnegative(),
});
export type SetValuation = z.infer<typeof SetValuation>;

/**
 * GET /me/valuation. Value counts only copies whose exact printing has a known price; the rest
 * are reported as unpriced, never valued at 0. Prices are per printing, not adjusted for
 * edition or condition.
 */
export const ValuationSummary = z.object({
  currency: z.literal('USD'),
  knownValueMinor: z.number().int().nonnegative(),
  copies: z.object({
    total: z.number().int().nonnegative(),
    priced: z.number().int().nonnegative(),
  }),
  printings: z.object({
    total: z.number().int().nonnegative(),
    priced: z.number().int().nonnegative(),
  }),
  /** Newest confirmation date among the prices used, or null when none is known. */
  pricesAsOf: z.string().nullable(),
  topPrintings: z.array(ValuedPrinting),
  sets: z.array(SetValuation),
});
export type ValuationSummary = z.infer<typeof ValuationSummary>;

/**
 * GET /printings/:printingId/prices. Each point is one amount the source reported, from when it
 * was first seen until it was last confirmed. Between points the moment of change is unknown;
 * no point is ever filled in.
 */
export const PriceHistory = z.object({
  printingId: z.string(),
  source: z.string(),
  currency: z.literal('USD'),
  points: z.array(
    z.object({
      amountMinor: z.number().int().positive(),
      observedAt: z.string(),
      confirmedAt: z.string(),
    }),
  ),
});
export type PriceHistory = z.infer<typeof PriceHistory>;
