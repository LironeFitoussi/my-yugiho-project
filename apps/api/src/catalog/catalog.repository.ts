import type { Card, CardSet, Printing } from '@ygo/shared';

export type PrintingWithCard = { printing: Printing; card: Card };
export type PrintingDetail = PrintingWithCard & { set: CardSet };

/** Read access to the global catalog. */
export abstract class CatalogRepository {
  abstract getSet(setId: string): Promise<CardSet | null>;
  /** Returns the sets in the order of `setIds`, skipping unknown ids. */
  abstract listSets(setIds: string[]): Promise<CardSet[]>;
  abstract listPrintingsBySet(setId: string): Promise<PrintingWithCard[]>;
  abstract getPrinting(printingId: string): Promise<PrintingDetail | null>;
  abstract listPrintingsByCard(cardId: string): Promise<Printing[]>;
}
