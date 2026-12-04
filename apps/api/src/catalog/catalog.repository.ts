import type {
  Card,
  CardSet,
  CatalogPrintingsQuery,
  CatalogSetsQuery,
  Printing,
  Rarity,
} from '@ygo/shared';

export type PrintingWithCard = { printing: Printing; card: Card };
export type CatalogHit = PrintingWithCard & { setName: string };
export type Found<T> = { items: T[]; total: number };
export type PrintingDetail = PrintingWithCard & { set: CardSet };

/** Read access to the global catalog. */
export abstract class CatalogRepository {
  abstract getSet(setId: string): Promise<CardSet | null>;
  /** Returns the sets in the order of `setIds`, skipping unknown ids. */
  abstract listSets(setIds: string[]): Promise<CardSet[]>;
  abstract listPrintingsBySet(setId: string): Promise<PrintingWithCard[]>;
  abstract getPrinting(printingId: string): Promise<PrintingDetail | null>;
  abstract listPrintingsByCard(cardId: string): Promise<Printing[]>;
  /** Distinct rarities in a set, in display order. */
  abstract listSetRarities(setId: string): Promise<Rarity[]>;
  abstract searchSets(query: CatalogSetsQuery): Promise<Found<CardSet>>;
  /**
   * Searches printings. Runs as `userId` (under row-level security) so the ownership filter
   * only ever sees that user's lots.
   */
  abstract searchPrintings(
    userId: string,
    query: CatalogPrintingsQuery,
  ): Promise<Found<CatalogHit>>;
}
