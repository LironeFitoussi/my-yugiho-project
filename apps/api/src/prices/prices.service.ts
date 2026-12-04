import { Injectable, NotFoundException } from '@nestjs/common';
import type { PriceHistory, PriceInfo } from '@ygo/shared';
import { PrismaService } from '../database/prisma.service.js';
import { PRICE_SOURCE } from './price-sync.js';

const SOURCE_LABEL: Record<string, string> = { [PRICE_SOURCE]: 'YGOPRODeck' };

/** Reads stored prices. Unknown is a first-class answer; nothing is ever estimated. */
@Injectable()
export class PricesService {
  constructor(private readonly prisma: PrismaService) {}

  async history(printingId: string): Promise<PriceHistory> {
    const db = this.prisma.client;
    const [printing, rows] = await Promise.all([
      db.printing.findUnique({ where: { id: printingId }, select: { id: true } }),
      db.priceObservation.findMany({
        where: { printingId, source: PRICE_SOURCE, currency: 'USD' },
        orderBy: { observedAt: 'asc' },
      }),
    ]);
    if (!printing) throw new NotFoundException('Printing not found');
    return {
      printingId,
      source: SOURCE_LABEL[PRICE_SOURCE]!,
      currency: 'USD',
      points: rows.map((r) => ({
        amountMinor: r.amountMinor,
        observedAt: r.observedAt.toISOString(),
        confirmedAt: r.confirmedAt.toISOString(),
      })),
    };
  }

  async printingPrice(printingId: string): Promise<PriceInfo> {
    const latest = await this.prisma.client.priceObservation.findFirst({
      where: { printingId, source: PRICE_SOURCE },
      orderBy: { observedAt: 'desc' },
    });
    if (!latest) return { status: 'unknown' };
    return {
      status: 'known',
      amountMinor: latest.amountMinor,
      currency: latest.currency as 'USD',
      source: SOURCE_LABEL[latest.source] ?? latest.source,
      // The last time the source confirmed this amount, so staleness is visible.
      observedAt: latest.confirmedAt.toISOString(),
      precision: 'printing',
    };
  }
}
