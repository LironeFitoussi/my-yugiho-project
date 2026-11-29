import { Injectable, NotFoundException } from '@nestjs/common';
import {
  computeCompletion,
  type CardDetail,
  type CardSet,
  type Completion,
  type ListResponse,
  type Printing,
  type SetCardEntry,
  type SetCardsQuery,
  type SetDetail,
  type TrackedSetSummary,
} from '@ygo/shared';
import { CatalogRepository } from '../catalog/catalog.repository.js';
import { CollectionRepository } from './collection.repository.js';

@Injectable()
export class CollectionService {
  constructor(
    private readonly catalog: CatalogRepository,
    private readonly collection: CollectionRepository,
  ) {}

  async trackedSets(userId: string): Promise<ListResponse<TrackedSetSummary>> {
    const setIds = await this.collection.listTrackedSetIds(userId);
    const sets = await this.catalog.listSets(setIds);
    const items = await Promise.all(
      sets.map(async (set) => ({ set, completion: await this.completionFor(userId, set) })),
    );
    return { items, total: items.length };
  }

  async setDetail(userId: string, setId: string): Promise<SetDetail> {
    const set = await this.requireSet(setId);
    return { set, completion: await this.completionFor(userId, set) };
  }

  async setCards(
    userId: string,
    setId: string,
    query: SetCardsQuery,
  ): Promise<ListResponse<SetCardEntry>> {
    await this.requireSet(setId);
    const setPrintings = await this.catalog.listPrintingsBySet(setId);
    const ownedByPrinting = await this.ownedQuantities(userId, setPrintings);
    const cards = new Map(
      (await this.catalog.listCards([...new Set(setPrintings.map((p) => p.cardId))])).map((c) => [
        c.id,
        c,
      ]),
    );

    const needle = query.q?.toLowerCase();
    const entries: SetCardEntry[] = setPrintings
      .flatMap((printing) => {
        const card = cards.get(printing.cardId);
        if (!card) return [];
        return [{ printing, card, ownedQuantity: ownedByPrinting.get(printing.id) ?? 0 }];
      })
      .filter((e) => query.ownership !== 'owned' || e.ownedQuantity > 0)
      .filter((e) => query.ownership !== 'missing' || e.ownedQuantity === 0)
      .filter((e) => !query.rarity || e.printing.rarity === query.rarity)
      .filter(
        (e) =>
          !needle ||
          e.card.name.toLowerCase().includes(needle) ||
          e.printing.setCode.toLowerCase().includes(needle),
      )
      .sort((a, b) =>
        query.sort === 'name'
          ? a.card.name.localeCompare(b.card.name) ||
            a.printing.setCode.localeCompare(b.printing.setCode)
          : a.printing.setCode.localeCompare(b.printing.setCode, 'en', { numeric: true }) ||
            a.printing.rarity.localeCompare(b.printing.rarity),
      );

    return { items: entries, total: entries.length };
  }

  async cardDetail(userId: string, printingId: string): Promise<CardDetail> {
    const printing = await this.catalog.getPrinting(printingId);
    if (!printing) throw new NotFoundException('Printing not found');
    const [card, set, siblings, inventory] = await Promise.all([
      this.catalog.getCard(printing.cardId),
      this.catalog.getSet(printing.setId),
      this.catalog.listPrintingsByCard(printing.cardId),
      this.collection.listInventoryForPrintings(userId, [printing.id]),
    ]);
    if (!card || !set) throw new NotFoundException('Printing not found');
    return {
      card,
      printing,
      set,
      alternatePrintings: siblings.filter((p) => p.id !== printing.id),
      inventory,
      // No price source is connected yet, so the honest answer is "unknown".
      price: { status: 'unknown' },
    };
  }

  private async requireSet(setId: string): Promise<CardSet> {
    const set = await this.catalog.getSet(setId);
    if (!set) throw new NotFoundException('Set not found');
    return set;
  }

  private async ownedQuantities(
    userId: string,
    printings: Printing[],
  ): Promise<Map<string, number>> {
    const lots = await this.collection.listInventoryForPrintings(
      userId,
      printings.map((p) => p.id),
    );
    const owned = new Map<string, number>();
    for (const lot of lots)
      owned.set(lot.printingId, (owned.get(lot.printingId) ?? 0) + lot.quantity);
    return owned;
  }

  private async completionFor(userId: string, set: CardSet): Promise<Completion> {
    const setPrintings = await this.catalog.listPrintingsBySet(set.id);
    const owned = await this.ownedQuantities(userId, setPrintings);
    const ownedCardIds = setPrintings
      .filter((p) => (owned.get(p.id) ?? 0) > 0)
      .map((p) => p.cardId);
    return computeCompletion(
      ownedCardIds,
      setPrintings.map((p) => p.cardId),
    );
  }
}
