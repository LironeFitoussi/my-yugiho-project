import type {
  Card,
  CardsValue,
  Condition,
  CreateOpeningBody,
  CreatePurchaseBody,
  Edition,
  Money,
  Printing,
  Purchase,
} from '@ygo/shared';

export type OpeningRow = {
  id: string;
  setId: string;
  setName: string;
  openedOn: string;
  cost: Money | null;
  cardCount: number;
  purchase: { id: string; description: string } | null;
  note: string | null;
  valueNow: CardsValue;
  valueAtOpening: CardsValue;
};

export type OpeningCardRow = {
  printing: Printing;
  card: Card;
  edition: Edition;
  condition: Condition;
  quantity: number;
  /** Latest known USD price of the printing, if any. */
  price: { amountMinor: number; confirmedAt: Date } | null;
};

export class JournalError extends Error {
  constructor(
    readonly kind: 'not_found' | 'invalid' | 'conflict',
    message: string,
  ) {
    super(message);
  }
}

/** Purchases and pack openings. Every method runs as `userId` under row-level security. */
export abstract class JournalRepository {
  abstract listPurchases(userId: string): Promise<Purchase[]>;
  abstract createPurchase(userId: string, body: CreatePurchaseBody): Promise<Purchase>;
  /** Records an opening and adds its cards to the inventory. Idempotent per key. */
  abstract createOpening(
    userId: string,
    body: CreateOpeningBody,
  ): Promise<{ id: string; created: boolean }>;
  /** Removes an opening and the copies it added. Fails if those copies are gone. */
  abstract deleteOpening(userId: string, openingId: string): Promise<void>;
  abstract listOpenings(userId: string, setId?: string): Promise<OpeningRow[]>;
  abstract getOpening(
    userId: string,
    openingId: string,
  ): Promise<{ opening: OpeningRow; cards: OpeningCardRow[] } | null>;
}
