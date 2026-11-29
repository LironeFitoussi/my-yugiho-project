import type { InventoryLot } from '@ygo/shared';

/**
 * Private per-user data. Every method takes the authenticated user id, which callers must
 * derive from the verified session, never from client input.
 */
export abstract class CollectionRepository {
  abstract listTrackedSetIds(userId: string): Promise<string[]>;
  abstract isTracking(userId: string, setId: string): Promise<boolean>;
  abstract listInventory(userId: string): Promise<InventoryLot[]>;
  abstract listInventoryForPrintings(
    userId: string,
    printingIds: string[],
  ): Promise<InventoryLot[]>;
}
