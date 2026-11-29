import { Injectable } from '@nestjs/common';
import type { Card, CardSet, Printing } from '@ygo/shared';
import { cards, printings, sets } from '../mock/fixtures.js';
import { CatalogRepository } from './catalog.repository.js';

@Injectable()
export class InMemoryCatalogRepository extends CatalogRepository {
  private readonly setsById = new Map(sets.map((s) => [s.id, s]));
  private readonly cardsById = new Map(cards.map((c) => [c.id, c]));
  private readonly printingsById = new Map(printings.map((p) => [p.id, p]));

  async getSet(setId: string): Promise<CardSet | null> {
    return this.setsById.get(setId) ?? null;
  }

  async listSets(setIds: string[]): Promise<CardSet[]> {
    return setIds.flatMap((id) => this.setsById.get(id) ?? []);
  }

  async listPrintingsBySet(setId: string): Promise<Printing[]> {
    return printings.filter((p) => p.setId === setId);
  }

  async getPrinting(printingId: string): Promise<Printing | null> {
    return this.printingsById.get(printingId) ?? null;
  }

  async listPrintingsByIds(printingIds: string[]): Promise<Printing[]> {
    return printingIds.flatMap((id) => this.printingsById.get(id) ?? []);
  }

  async listPrintingsByCard(cardId: string): Promise<Printing[]> {
    return printings.filter((p) => p.cardId === cardId);
  }

  async getCard(cardId: string): Promise<Card | null> {
    return this.cardsById.get(cardId) ?? null;
  }

  async listCards(cardIds: string[]): Promise<Card[]> {
    return cardIds.flatMap((id) => this.cardsById.get(id) ?? []);
  }
}
