import type { Card, CardSet, Printing } from '@ygo/shared';

/** Read access to the global catalog. Phase 2 adds a Prisma implementation. */
export abstract class CatalogRepository {
  abstract getSet(setId: string): Promise<CardSet | null>;
  abstract listSets(setIds: string[]): Promise<CardSet[]>;
  abstract listPrintingsBySet(setId: string): Promise<Printing[]>;
  abstract getPrinting(printingId: string): Promise<Printing | null>;
  abstract listPrintingsByIds(printingIds: string[]): Promise<Printing[]>;
  abstract listPrintingsByCard(cardId: string): Promise<Printing[]>;
  abstract getCard(cardId: string): Promise<Card | null>;
  abstract listCards(cardIds: string[]): Promise<Card[]>;
}
