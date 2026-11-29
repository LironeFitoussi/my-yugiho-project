import { Injectable } from '@nestjs/common';
import type { InventoryLot } from '@ygo/shared';
import { inventory, trackedSetIds } from '../mock/fixtures.js';
import { CollectionRepository } from './collection.repository.js';

@Injectable()
export class InMemoryCollectionRepository extends CollectionRepository {
  async listTrackedSetIds(userId: string): Promise<string[]> {
    return trackedSetIds[userId] ?? [];
  }

  async isTracking(userId: string, setId: string): Promise<boolean> {
    return (trackedSetIds[userId] ?? []).includes(setId);
  }

  async listInventory(userId: string): Promise<InventoryLot[]> {
    return inventory[userId] ?? [];
  }

  async listInventoryForPrintings(userId: string, printingIds: string[]): Promise<InventoryLot[]> {
    const wanted = new Set(printingIds);
    return (inventory[userId] ?? []).filter((lot) => wanted.has(lot.printingId));
  }
}
