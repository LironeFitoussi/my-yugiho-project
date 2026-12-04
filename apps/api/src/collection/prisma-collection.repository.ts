import { Injectable } from '@nestjs/common';
import type { InventoryLot, SetLotQuantityBody } from '@ygo/shared';
import { PrismaService } from '../database/prisma.service.js';
import type { InventoryLot as LotRow } from '../generated/prisma/client.js';
import { CollectionRepository, type OwnedPrintingValue } from './collection.repository.js';
import { PRICE_SOURCE } from '../prices/price-sync.js';

const toLot = (row: LotRow): InventoryLot => ({
  id: row.id,
  printingId: row.printingId,
  edition: row.edition,
  condition: row.condition,
  quantity: row.quantity,
});

@Injectable()
export class PrismaCollectionRepository extends CollectionRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  listTrackedSetIds(userId: string): Promise<string[]> {
    return this.prisma.withUser(userId, async (tx) => {
      const rows = await tx.trackedSet.findMany({
        where: { userId },
        orderBy: { createdAt: 'asc' },
        select: { setId: true },
      });
      return rows.map((r) => r.setId);
    });
  }

  async trackSet(userId: string, setId: string): Promise<void> {
    await this.prisma.withUser(userId, (tx) =>
      tx.trackedSet.upsert({
        where: { userId_setId: { userId, setId } },
        create: { userId, setId },
        update: {},
      }),
    );
  }

  async untrackSet(userId: string, setId: string): Promise<void> {
    await this.prisma.withUser(userId, (tx) =>
      tx.trackedSet.deleteMany({ where: { userId, setId } }),
    );
  }

  listLots(userId: string, printingIds: string[]): Promise<InventoryLot[]> {
    if (printingIds.length === 0) return Promise.resolve([]);
    return this.prisma.withUser(userId, async (tx) => {
      const rows = await tx.inventoryLot.findMany({
        where: { userId, printingId: { in: printingIds } },
        orderBy: [{ printingId: 'asc' }, { edition: 'asc' }, { condition: 'asc' }],
      });
      return rows.map(toLot);
    });
  }

  setLotQuantity(userId: string, body: SetLotQuantityBody): Promise<InventoryLot | null> {
    const key = {
      userId_printingId_edition_condition: {
        userId,
        printingId: body.printingId,
        edition: body.edition,
        condition: body.condition,
      },
    };
    return this.prisma.withUser(userId, async (tx) => {
      if (body.quantity === 0) {
        await tx.inventoryLot.deleteMany({
          where: {
            userId,
            printingId: body.printingId,
            edition: body.edition,
            condition: body.condition,
          },
        });
        return null;
      }
      const row = await tx.inventoryLot.upsert({
        where: key,
        create: { userId, ...body },
        update: { quantity: body.quantity },
      });
      return toLot(row);
    });
  }

  ownedPrintingValues(userId: string): Promise<OwnedPrintingValue[]> {
    return this.prisma.withUser(
      userId,
      (tx) =>
        tx.$queryRaw<OwnedPrintingValue[]>`
        WITH owned AS (
          SELECT printing_id, SUM(quantity)::int AS quantity
          FROM inventory_lots WHERE user_id = ${userId}::uuid
          GROUP BY printing_id
        )
        SELECT o.printing_id AS "printingId", p.set_id AS "setId", s.name AS "setName",
               p.set_code AS "setCode", p.rarity, c.name AS "cardName", c.passcode,
               o.quantity, lp.amount_minor AS "amountMinor", lp.currency,
               lp.confirmed_at AS "confirmedAt"
        FROM owned o
        JOIN printings p ON p.id = o.printing_id
        JOIN cards c ON c.id = p.card_id
        JOIN card_sets s ON s.id = p.set_id
        LEFT JOIN LATERAL (
          SELECT amount_minor, currency, confirmed_at FROM price_observations
          WHERE printing_id = o.printing_id AND source = ${PRICE_SOURCE}
          ORDER BY observed_at DESC LIMIT 1
        ) lp ON true`,
    );
  }

  completionCounts(
    userId: string,
    setIds: string[],
  ): Promise<Map<string, { owned: number; total: number }>> {
    if (setIds.length === 0) return Promise.resolve(new Map());
    return this.prisma.withUser(userId, async (tx) => {
      // Distinct logical cards, so duplicates and extra rarities never raise completion.
      const rows = await tx.$queryRaw<Array<{ set_id: string; owned: number; total: number }>>`
        SELECT p.set_id,
               COUNT(DISTINCT p.card_id)::int AS total,
               COUNT(DISTINCT p.card_id) FILTER (WHERE EXISTS (
                 SELECT 1 FROM inventory_lots l
                 WHERE l.printing_id = p.id AND l.user_id = ${userId}::uuid
               ))::int AS owned
        FROM printings p
        WHERE p.set_id = ANY(${setIds})
        GROUP BY p.set_id`;
      return new Map(rows.map((r) => [r.set_id, { owned: r.owned, total: r.total }]));
    });
  }
}
