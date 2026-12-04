import { Injectable, NotFoundException } from '@nestjs/common';
import {
  compareRarity,
  completionFromCounts,
  type CardDetail,
  type CardSet,
  type CatalogEntry,
  type CatalogPrintingsQuery,
  type CatalogSetsQuery,
  type PageResponse,
  type Completion,
  type InventoryLot,
  type ListResponse,
  type SetCardEntry,
  type SetCardsQuery,
  type SetDetail,
  type SetLotQuantityBody,
  type TrackedSetSummary,
  type ValuationSummary,
  type ValuedPrinting,
} from '@ygo/shared';
import { cardImage } from '../catalog/catalog.mappers.js';
import { CatalogRepository } from '../catalog/catalog.repository.js';
import { PricesService } from '../prices/prices.service.js';
import { CollectionRepository } from './collection.repository.js';

@Injectable()
export class CollectionService {
  constructor(
    private readonly catalog: CatalogRepository,
    private readonly collection: CollectionRepository,
    private readonly prices: PricesService,
  ) {}

  async trackedSets(userId: string): Promise<ListResponse<TrackedSetSummary>> {
    const setIds = await this.collection.listTrackedSetIds(userId);
    const [sets, counts] = await Promise.all([
      this.catalog.listSets(setIds),
      this.collection.completionCounts(userId, setIds),
    ]);
    const items = sets.map((set) => ({ set, completion: completionOf(set, counts) }));
    return { items, total: items.length };
  }

  async trackSet(userId: string, setId: string): Promise<SetDetail> {
    await this.requireSet(setId);
    await this.collection.trackSet(userId, setId);
    return this.setDetail(userId, setId);
  }

  async untrackSet(userId: string, setId: string): Promise<void> {
    await this.collection.untrackSet(userId, setId);
  }

  async setDetail(userId: string, setId: string): Promise<SetDetail> {
    const set = await this.requireSet(setId);
    const [counts, tracked, rarities] = await Promise.all([
      this.collection.completionCounts(userId, [setId]),
      this.collection.listTrackedSetIds(userId),
      this.catalog.listSetRarities(setId),
    ]);
    return {
      set,
      completion: completionOf(set, counts),
      tracked: tracked.includes(setId),
      rarities,
    };
  }

  async setCards(
    userId: string,
    setId: string,
    query: SetCardsQuery,
  ): Promise<ListResponse<SetCardEntry>> {
    await this.requireSet(setId);
    const rows = await this.catalog.listPrintingsBySet(setId);
    const lots = await this.collection.listLots(
      userId,
      rows.map((r) => r.printing.id),
    );
    const owned = new Map<string, number>();
    for (const lot of lots)
      owned.set(lot.printingId, (owned.get(lot.printingId) ?? 0) + lot.quantity);

    const needle = query.q?.toLowerCase();
    const entries: SetCardEntry[] = rows
      .map(({ printing, card }) => ({ printing, card, ownedQuantity: owned.get(printing.id) ?? 0 }))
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
            compareRarity(a.printing.rarity, b.printing.rarity),
      );

    return { items: entries, total: entries.length };
  }

  async catalogSets(query: CatalogSetsQuery): Promise<PageResponse<CardSet>> {
    const { items, total } = await this.catalog.searchSets(query);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async catalogPrintings(
    userId: string,
    query: CatalogPrintingsQuery,
  ): Promise<PageResponse<CatalogEntry>> {
    const { items, total } = await this.catalog.searchPrintings(userId, query);
    const lots = await this.collection.listLots(
      userId,
      items.map((i) => i.printing.id),
    );
    const owned = new Map<string, number>();
    for (const lot of lots)
      owned.set(lot.printingId, (owned.get(lot.printingId) ?? 0) + lot.quantity);
    return {
      items: items.map((i) => ({ ...i, ownedQuantity: owned.get(i.printing.id) ?? 0 })),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  /**
   * Known market value of the user's collection. Only copies whose exact printing has a USD
   * price count; the others are reported as unpriced, never valued at 0.
   */
  async valuation(userId: string): Promise<ValuationSummary> {
    const rows = await this.collection.ownedPrintingValues(userId);
    const priced = rows.filter((r) => r.amountMinor !== null && r.currency === 'USD');

    const valued: ValuedPrinting[] = priced
      .map((r) => ({
        printingId: r.printingId,
        setId: r.setId,
        setName: r.setName,
        setCode: r.setCode,
        rarity: r.rarity,
        cardName: r.cardName,
        image: cardImage(r.passcode),
        quantity: r.quantity,
        unitPriceMinor: r.amountMinor!,
        totalMinor: r.amountMinor! * r.quantity,
        priceDate: r.confirmedAt!.toISOString(),
      }))
      .sort((a, b) => b.totalMinor - a.totalMinor || a.cardName.localeCompare(b.cardName));

    const sets = new Map<string, ValuationSummary['sets'][number]>();
    for (const r of rows) {
      const set = sets.get(r.setId) ?? {
        setId: r.setId,
        setName: r.setName,
        knownValueMinor: 0,
        copies: 0,
        pricedCopies: 0,
      };
      set.copies += r.quantity;
      if (r.amountMinor !== null && r.currency === 'USD') {
        set.pricedCopies += r.quantity;
        set.knownValueMinor += r.amountMinor * r.quantity;
      }
      sets.set(r.setId, set);
    }

    const newest = priced.reduce<Date | null>(
      (max, r) => (max === null || r.confirmedAt! > max ? r.confirmedAt! : max),
      null,
    );
    return {
      currency: 'USD',
      knownValueMinor: valued.reduce((sum, v) => sum + v.totalMinor, 0),
      copies: {
        total: rows.reduce((sum, r) => sum + r.quantity, 0),
        priced: priced.reduce((sum, r) => sum + r.quantity, 0),
      },
      printings: { total: rows.length, priced: priced.length },
      pricesAsOf: newest?.toISOString() ?? null,
      topPrintings: valued.slice(0, 10),
      sets: [...sets.values()].sort(
        (a, b) => b.knownValueMinor - a.knownValueMinor || a.setName.localeCompare(b.setName),
      ),
    };
  }

  async cardDetail(userId: string, printingId: string): Promise<CardDetail> {
    const detail = await this.catalog.getPrinting(printingId);
    if (!detail) throw new NotFoundException('Printing not found');
    const [siblings, inventory, price] = await Promise.all([
      this.catalog.listPrintingsByCard(detail.card.id),
      this.collection.listLots(userId, [printingId]),
      this.prices.printingPrice(printingId),
    ]);
    return {
      ...detail,
      alternatePrintings: siblings.filter((p) => p.id !== printingId),
      inventory,
      price,
    };
  }

  async setLotQuantity(userId: string, body: SetLotQuantityBody): Promise<InventoryLot | null> {
    const printing = await this.catalog.getPrinting(body.printingId);
    if (!printing) throw new NotFoundException('Printing not found');
    return this.collection.setLotQuantity(userId, body);
  }

  private async requireSet(setId: string): Promise<CardSet> {
    const set = await this.catalog.getSet(setId);
    if (!set) throw new NotFoundException('Set not found');
    return set;
  }
}

function completionOf(
  set: CardSet,
  counts: Map<string, { owned: number; total: number }>,
): Completion {
  return completionFromCounts(counts.get(set.id)?.owned ?? 0, set.totalCards);
}
