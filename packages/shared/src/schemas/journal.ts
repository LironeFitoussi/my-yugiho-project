import { z } from 'zod';
import { Card, Edition, Printing } from './catalog.js';
import { Condition, PriceInfo } from './collection.js';

/** Currencies money can be recorded in. Amounts never convert without a dated rate. */
export const Currency = z.enum(['USD', 'EUR', 'ILS']);
export type Currency = z.infer<typeof Currency>;

export const Money = z.object({
  /** Integer minor units (cents / agorot). */
  amountMinor: z.number().int().nonnegative().max(1_000_000_000),
  currency: Currency,
});
export type Money = z.infer<typeof Money>;

const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');

export const Purchase = z.object({
  id: z.string(),
  description: z.string(),
  setId: z.string().nullable(),
  setName: z.string().nullable(),
  packCount: z.number().int().positive(),
  /** Null when the price is unknown. */
  total: Money.nullable(),
  purchasedOn: z.string(),
  packsOpened: z.number().int().nonnegative(),
});
export type Purchase = z.infer<typeof Purchase>;

/** POST /me/purchases. Buying never adds cards; only recorded openings do. */
export const CreatePurchaseBody = z.object({
  description: z.string().trim().min(1).max(200),
  setId: z.string().max(200).optional(),
  packCount: z.number().int().min(1).max(1000),
  total: Money.optional(),
  purchasedOn: IsoDate,
});
export type CreatePurchaseBody = z.infer<typeof CreatePurchaseBody>;

export const OpeningCardInput = z.object({
  printingId: z.string().min(1).max(200),
  edition: Edition.default('unknown'),
  condition: Condition.default('near_mint'),
  quantity: z.number().int().min(1).max(100),
});
export type OpeningCardInput = z.infer<typeof OpeningCardInput>;

/**
 * POST /me/openings. Records one opened pack and adds its cards to the inventory in one
 * transaction. Retrying with the same idempotency key changes nothing. The cost comes either
 * from a purchase (its share of the purchase price) or is given directly; never both.
 */
export const CreateOpeningBody = z
  .object({
    idempotencyKey: z.uuid(),
    setId: z.string().min(1).max(200),
    openedOn: IsoDate,
    purchaseId: z.uuid().optional(),
    cost: Money.optional(),
    /** Cards actually in the pack, which may be more than the cards listed. */
    cardCount: z.number().int().min(1).max(100),
    cards: z.array(OpeningCardInput).max(100),
    note: z.string().trim().max(500).optional(),
  })
  .refine((b) => !(b.purchaseId && b.cost), {
    message: 'A pack from a purchase gets its cost from that purchase',
    path: ['cost'],
  })
  .refine((b) => b.cards.reduce((sum, c) => sum + c.quantity, 0) <= b.cardCount, {
    message: 'More cards listed than the pack holds',
    path: ['cards'],
  })
  .refine(
    (b) =>
      new Set(b.cards.map((c) => `${c.printingId}|${c.edition}|${c.condition}`)).size ===
      b.cards.length,
    { message: 'List each printing, edition and condition once', path: ['cards'] },
  );
export type CreateOpeningBody = z.infer<typeof CreateOpeningBody>;

/** Known market value of listed cards; cards without a price are counted, not valued. */
export const CardsValue = z.object({
  /** USD only: the price source's currency. Never compared with costs in other currencies. */
  knownValue: Money,
  pricedCards: z.number().int().nonnegative(),
  listedCards: z.number().int().nonnegative(),
});
export type CardsValue = z.infer<typeof CardsValue>;

export const OpeningSummary = z.object({
  id: z.string(),
  setId: z.string(),
  setName: z.string(),
  openedOn: z.string(),
  cost: Money.nullable(),
  cardCount: z.number().int().positive(),
  /** cost ÷ cards actually in the pack: an accounting split, not a market price. */
  averageCost: Money.nullable(),
  purchase: z.object({ id: z.string(), description: z.string() }).nullable(),
  /** Value with today's prices. */
  valueNow: CardsValue,
  /** Value with prices known on the opening day; prices recorded later are not used. */
  valueAtOpening: CardsValue,
  note: z.string().nullable(),
});
export type OpeningSummary = z.infer<typeof OpeningSummary>;

export const OpeningCard = z.object({
  printing: Printing,
  card: Card,
  edition: Edition,
  condition: Condition,
  quantity: z.number().int().positive(),
  priceNow: PriceInfo,
});
export type OpeningCard = z.infer<typeof OpeningCard>;

export const OpeningDetail = OpeningSummary.extend({ cards: z.array(OpeningCard) });
export type OpeningDetail = z.infer<typeof OpeningDetail>;

export const OpeningsQuery = z.object({ setId: z.string().max(200).optional() });
export type OpeningsQuery = z.infer<typeof OpeningsQuery>;
