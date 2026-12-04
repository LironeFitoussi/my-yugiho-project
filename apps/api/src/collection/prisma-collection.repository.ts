import { Injectable } from '@nestjs/common';
import type { InventoryLot, SetLotQuantityBody } from '@ygo/shared';
import { PrismaService } from '../database/prisma.service.js';
import type { InventoryLot as LotRow } from '../generated/prisma/client.js';
import { CollectionRepository } from './collection.repository.js';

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
