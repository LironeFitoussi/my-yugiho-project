import { Injectable } from '@nestjs/common';
import type { PriceInfo } from '@ygo/shared';
import { PrismaService } from '../database/prisma.service.js';
import { PRICE_SOURCE } from './price-sync.js';

const SOURCE_LABEL: Record<string, string> = { [PRICE_SOURCE]: 'YGOPRODeck' };

/** Reads stored prices. Unknown is a first-class answer; nothing is ever estimated. */
@Injectable()
export class PricesService {
  constructor(private readonly prisma: PrismaService) {}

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
