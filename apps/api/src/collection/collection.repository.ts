import type { InventoryLot, SetLotQuantityBody } from '@ygo/shared';

/**
 * Private per-user data. Every method takes the authenticated user id, which callers derive
 * from the verified session, never from client input. Implementations must also run under
 * row-level security for that user.
 */
export abstract class CollectionRepository {
  abstract listTrackedSetIds(userId: string): Promise<string[]>;
  abstract trackSet(userId: string, setId: string): Promise<void>;
  abstract untrackSet(userId: string, setId: string): Promise<void>;
  abstract listLots(userId: string, printingIds: string[]): Promise<InventoryLot[]>;
  /** Sets the quantity of one lot; 0 removes it. Returns the lot, or null when removed. */
  abstract setLotQuantity(userId: string, body: SetLotQuantityBody): Promise<InventoryLot | null>;
  /** Owned and total distinct cards per set, for this user. */
  abstract completionCounts(
    userId: string,
    setIds: string[],
  ): Promise<Map<string, { owned: number; total: number }>>;
}
