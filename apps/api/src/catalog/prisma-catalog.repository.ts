import { Injectable } from '@nestjs/common';
import { compareRarity, type CardSet, type Printing, type Rarity } from '@ygo/shared';
import { PrismaService } from '../database/prisma.service.js';
import {
  CatalogRepository,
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
      printing: toPrinting(printing),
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
      printing: toPrinting(printing),
      card: toCard(card),
      set: toCardSet(set, totals.get(set.id) ?? 0),
    };
  }

  async listPrintingsByCard(cardId: string): Promise<Printing[]> {
    const rows = await this.prisma.client.printing.findMany({
      where: { cardId },
      orderBy: { setCode: 'asc' },
    });
    return rows
      .map(toPrinting)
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
