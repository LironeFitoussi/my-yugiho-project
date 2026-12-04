import { Injectable } from '@nestjs/common';
import {
  compareRarity,
  type CardSet,
  type CatalogPrintingsQuery,
  type CatalogSetsQuery,
  type Printing,
  type Rarity,
} from '@ygo/shared';
import { PrismaService } from '../database/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import {
  CatalogRepository,
  type CatalogHit,
  type Found,
  type PrintingDetail,
  type PrintingWithCard,
} from './catalog.repository.js';
import { toCard, toCardSet, toPrinting } from './catalog.mappers.js';

@Injectable()
export class PrismaCatalogRepository extends CatalogRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async getSet(setId: string): Promise<CardSet | null> {
    const [set] = await this.listSets([setId]);
    return set ?? null;
  }

  async listSets(setIds: string[]): Promise<CardSet[]> {
    if (setIds.length === 0) return [];
    const db = this.prisma.client;
    const [rows, totals] = await Promise.all([
      db.cardSet.findMany({ where: { id: { in: setIds } } }),
      this.distinctCardCounts(setIds),
    ]);
    const byId = new Map(rows.map((r) => [r.id, r]));
    return setIds.flatMap((id) => {
      const row = byId.get(id);
      return row ? [toCardSet(row, totals.get(id) ?? 0)] : [];
    });
  }

  async listPrintingsBySet(setId: string): Promise<PrintingWithCard[]> {
    const rows = await this.prisma.client.printing.findMany({
      where: { setId },
      include: { card: true },
    });
    return rows.map(({ card, ...printing }) => ({
      printing: toPrinting(printing, card.passcode),
      card: toCard(card),
    }));
  }

  async getPrinting(printingId: string): Promise<PrintingDetail | null> {
    const row = await this.prisma.client.printing.findUnique({
      where: { id: printingId },
      include: { card: true, set: true },
    });
    if (!row) return null;
    const { card, set, ...printing } = row;
    const totals = await this.distinctCardCounts([set.id]);
    return {
      printing: toPrinting(printing, card.passcode),
      card: toCard(card),
      set: toCardSet(set, totals.get(set.id) ?? 0),
    };
  }

  async listPrintingsByCard(cardId: string): Promise<Printing[]> {
    const rows = await this.prisma.client.printing.findMany({
      where: { cardId },
      orderBy: { setCode: 'asc' },
      include: { card: { select: { passcode: true } } },
    });
    return rows
      .map(({ card, ...printing }) => toPrinting(printing, card.passcode))
      .sort((a, b) => a.setCode.localeCompare(b.setCode) || compareRarity(a.rarity, b.rarity));
  }

  async listSetRarities(setId: string): Promise<Rarity[]> {
    const rows = await this.prisma.client.printing.findMany({
      where: { setId },
      distinct: ['rarity'],
      select: { rarity: true },
    });
    return rows.map((r) => r.rarity).sort(compareRarity);
  }

  async searchSets(query: CatalogSetsQuery): Promise<Found<CardSet>> {
    const db = this.prisma.client;
    const where: Prisma.CardSetWhereInput = query.q
      ? {
          OR: [
            { name: { contains: query.q, mode: 'insensitive' } },
            { code: { startsWith: query.q, mode: 'insensitive' } },
          ],
        }
      : {};
    const orderBy: Prisma.CardSetOrderByWithRelationInput[] =
      query.sort === 'name'
        ? [{ name: 'asc' }]
        : [{ releaseDate: { sort: 'desc', nulls: 'last' } }, { name: 'asc' }];
    const [rows, total] = await Promise.all([
      db.cardSet.findMany({
        where,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      db.cardSet.count({ where }),
    ]);
    const totals = await this.distinctCardCounts(rows.map((r) => r.id));
    return { items: rows.map((r) => toCardSet(r, totals.get(r.id) ?? 0)), total };
  }

  searchPrintings(userId: string, query: CatalogPrintingsQuery): Promise<Found<CatalogHit>> {
    const and: Prisma.PrintingWhereInput[] = [];
    if (query.setId) and.push({ setId: query.setId });
    if (query.rarity) and.push({ rarity: query.rarity });
    if (query.kind) and.push({ card: { kind: query.kind } });
    if (query.q) {
      const or: Prisma.PrintingWhereInput[] = [
        { card: { name: { contains: query.q, mode: 'insensitive' } } },
        { setCode: { startsWith: query.q, mode: 'insensitive' } },
      ];
      if (/^\d{1,10}$/.test(query.q)) {
        const passcode = query.q.padStart(8, '0');
        or.push({ card: { passcode } }, { card: { artPasscodes: { has: passcode } } });
      }
      and.push({ OR: or });
    }
    if (query.ownership === 'owned') and.push({ lots: { some: { userId } } });
    if (query.ownership === 'missing') and.push({ lots: { none: { userId } } });
    const where: Prisma.PrintingWhereInput = { AND: and };

    return this.prisma.withUser(userId, async (tx) => {
      const rows = await tx.printing.findMany({
        where,
        include: { card: true, set: { select: { name: true } } },
        orderBy: [{ card: { name: 'asc' } }, { setCode: 'asc' }, { rarity: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      });
      const total = await tx.printing.count({ where });
      return {
        items: rows.map(({ card, set, ...printing }) => ({
          printing: toPrinting(printing, card.passcode),
          card: toCard(card),
          setName: set.name,
        })),
        total,
      };
    });
  }

  /** Distinct logical cards per set: the denominator of set completion. */
  private async distinctCardCounts(setIds: string[]): Promise<Map<string, number>> {
    const rows = await this.prisma.client.$queryRaw<Array<{ set_id: string; total: number }>>`
      SELECT set_id, COUNT(DISTINCT card_id)::int AS total
      FROM printings
      WHERE set_id = ANY(${setIds})
      GROUP BY set_id`;
    return new Map(rows.map((r) => [r.set_id, r.total]));
  }
}
