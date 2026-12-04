import type { PrismaClient } from '../generated/prisma/client.js';
import { mapRarity, printingIdOf, passcodeOf } from '../catalog/import/normalize.js';
import type { YgoCard } from '../catalog/import/ygoprodeck.schemas.js';
import { parseMinorUnits } from './price-amount.js';

export const PRICE_SOURCE = 'ygoprodeck';
export const PRICE_CURRENCY = 'USD';

export type PriceSyncStats = {
  /** Printings the source gave a usable price for. */
  priced: number;
  /** New history rows: first price or a changed amount. */
  changed: number;
  /** Same amount as last time; only its confirmation date moved. */
  confirmed: number;
  /** Prices for printings the catalog does not have (import the catalog first). */
  notInCatalog: number;
  /** Printings the source prices inconsistently (several amounts or cards); skipped. */
  ambiguous: number;
};

/**
 * Records today's printing prices from the source's card list. History grows only when an
 * amount changes; a price the source stops reporting is kept with its last confirmation date,
 * never deleted or zeroed. Card-level prices are ignored: they do not describe a printing.
 */
export async function syncPrices(
  db: PrismaClient,
  cards: YgoCard[],
  now = new Date(),
): Promise<PriceSyncStats> {
  // printing id -> amounts and cards the source listed for it
  const seen = new Map<string, { amounts: Set<number>; passcodes: Set<string> }>();
  for (const card of cards) {
    for (const entry of card.card_sets ?? []) {
      const amount = parseMinorUnits(entry.set_price);
      if (amount === null) continue;
      const id = printingIdOf(entry.set_code, mapRarity(entry.set_rarity));
      const slot = seen.get(id) ?? { amounts: new Set(), passcodes: new Set() };
      slot.amounts.add(amount);
      slot.passcodes.add(passcodeOf(card.id));
      seen.set(id, slot);
    }
  }

  let ambiguous = 0;
  const prices = new Map<string, number>();
  for (const [id, slot] of seen) {
    if (slot.amounts.size === 1 && slot.passcodes.size === 1) prices.set(id, [...slot.amounts][0]!);
    else ambiguous++;
  }

  const ids = [...prices.keys()];
  const [known, latest] = await Promise.all([
    db.printing.findMany({ where: { id: { in: ids } }, select: { id: true } }),
    db.$queryRaw<Array<{ id: string; printingId: string; amountMinor: number; currency: string }>>`
      SELECT DISTINCT ON (printing_id) id, printing_id AS "printingId",
             amount_minor AS "amountMinor", currency
      FROM price_observations
      WHERE source = ${PRICE_SOURCE} AND printing_id = ANY(${ids})
      ORDER BY printing_id, observed_at DESC`,
  ]);
  const inCatalog = new Set(known.map((p) => p.id));
  const last = new Map(latest.map((l) => [l.printingId, l]));

  const inserts: Array<{ printingId: string; amountMinor: number }> = [];
  const confirmIds: string[] = [];
  for (const [printingId, amountMinor] of prices) {
    if (!inCatalog.has(printingId)) continue;
    const before = last.get(printingId);
    if (before && before.amountMinor === amountMinor && before.currency === PRICE_CURRENCY) {
      confirmIds.push(before.id);
    } else {
      inserts.push({ printingId, amountMinor });
    }
  }

  await db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('price_sync'))`;
      if (inserts.length) {
        await tx.$executeRaw`
          INSERT INTO price_observations
            (id, printing_id, source, currency, amount_minor, observed_at, confirmed_at)
          SELECT gen_random_uuid(), x."printingId", ${PRICE_SOURCE}, ${PRICE_CURRENCY},
                 x."amountMinor", ${now}, ${now}
          FROM jsonb_to_recordset(${JSON.stringify(inserts)}::jsonb)
            AS x("printingId" text, "amountMinor" int)`;
      }
      if (confirmIds.length) {
        await tx.$executeRaw`
          UPDATE price_observations SET confirmed_at = ${now} WHERE id = ANY(${confirmIds}::uuid[])`;
      }
    },
    { timeout: 5 * 60_000, maxWait: 60_000 },
  );

  return {
    priced: prices.size,
    changed: inserts.length,
    confirmed: confirmIds.length,
    notInCatalog: ids.length - inCatalog.size,
    ambiguous,
  };
}
