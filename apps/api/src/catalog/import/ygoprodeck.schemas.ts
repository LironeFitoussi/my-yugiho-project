import { z } from 'zod';

/**
 * Response shapes of the public YGOPRODeck API v7 (https://ygoprodeck.com/api-guide/), limited
 * to the fields the import uses. Objects are loose: the source adds fields over time.
 */

export const YgoDbVersion = z
  .array(z.looseObject({ database_version: z.coerce.string(), last_update: z.string() }))
  .min(1);

export const YgoSet = z.looseObject({
  set_name: z.string().min(1),
  set_code: z.string().min(1),
  num_of_cards: z.number().int().nonnegative(),
  tcg_date: z.string().nullish(),
  set_image: z.string().nullish(),
});
export type YgoSet = z.infer<typeof YgoSet>;

export const YgoCardSetEntry = z.looseObject({
  set_name: z.string().min(1),
  set_code: z.string().min(1),
  set_rarity: z.string(),
  /** USD market price of this printing as a decimal string; "0" means unknown. */
  set_price: z.string().nullish(),
});
export type YgoCardSetEntry = z.infer<typeof YgoCardSetEntry>;

export const YgoCard = z.looseObject({
  id: z.number().int().positive(),
  name: z.string().min(1),
  type: z.string(),
  frameType: z.string(),
  desc: z.string().nullish(),
  race: z.string().nullish(),
  attribute: z.string().nullish(),
  level: z.number().int().nullish(),
  atk: z.number().int().nullish(),
  def: z.number().int().nullish(),
  linkval: z.number().int().nullish(),
  scale: z.number().int().nullish(),
  card_sets: z.array(YgoCardSetEntry).nullish(),
  /** One entry per artwork; alternate arts carry their own id. */
  card_images: z.array(z.looseObject({ id: z.number().int().positive() })).nullish(),
});
export type YgoCard = z.infer<typeof YgoCard>;

export const YgoCardInfo = z.looseObject({ data: z.array(YgoCard) });
