import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  averageMinor,
  type CreateOpeningBody,
  type CreatePurchaseBody,
  type OpeningDetail,
  type OpeningSummary,
  type Purchase,
} from '@ygo/shared';
import { JournalError, JournalRepository, type OpeningRow } from './journal.repository.js';

function toSummary(row: OpeningRow): OpeningSummary {
  return {
    ...row,
    averageCost: row.cost
      ? {
          amountMinor: averageMinor(row.cost.amountMinor, row.cardCount),
          currency: row.cost.currency,
        }
      : null,
  };
}

/** Maps repository errors to HTTP errors. */
async function http<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (err) {
    if (err instanceof JournalError) {
      if (err.kind === 'not_found') throw new NotFoundException(err.message);
      if (err.kind === 'conflict') throw new ConflictException(err.message);
      throw new BadRequestException(err.message);
    }
    throw err;
  }
}

@Injectable()
export class JournalService {
  constructor(private readonly journal: JournalRepository) {}

  purchases(userId: string): Promise<Purchase[]> {
    return this.journal.listPurchases(userId);
  }

  createPurchase(userId: string, body: CreatePurchaseBody): Promise<Purchase> {
    return http(this.journal.createPurchase(userId, body));
  }

  async openings(userId: string, setId?: string): Promise<OpeningSummary[]> {
    return (await this.journal.listOpenings(userId, setId)).map(toSummary);
  }

  async opening(userId: string, openingId: string): Promise<OpeningDetail> {
    const found = /^[0-9a-f-]{36}$/i.test(openingId)
      ? await this.journal.getOpening(userId, openingId)
      : null;
    if (!found) throw new NotFoundException('Opening not found');
    return {
      ...toSummary(found.opening),
      cards: found.cards.map(({ price, ...card }) => ({
        ...card,
        priceNow: price
          ? {
              status: 'known',
              amountMinor: price.amountMinor,
              currency: 'USD',
              source: 'YGOPRODeck',
              observedAt: price.confirmedAt.toISOString(),
              precision: 'printing',
            }
          : { status: 'unknown' },
      })),
    };
  }

  /** Records an opening (or returns the one already recorded with this key). */
  async createOpening(
    userId: string,
    body: CreateOpeningBody,
  ): Promise<{ opening: OpeningDetail; created: boolean }> {
    const { id, created } = await http(this.journal.createOpening(userId, body));
    return { opening: await this.opening(userId, id), created };
  }

  async deleteOpening(userId: string, openingId: string): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(openingId)) throw new NotFoundException('Opening not found');
    await http(this.journal.deleteOpening(userId, openingId));
  }
}
