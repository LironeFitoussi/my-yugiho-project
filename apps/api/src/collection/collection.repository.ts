import type { InventoryLot, SetLotQuantityBody } from '@ygo/shared';

/** One owned printing with its latest known price (null when the printing has none). */
export type OwnedPrintingValue = {
  printingId: string;
  setId: string;
  setName: string;
  setCode: string;
  rarity: string;
  cardName: string;
  passcode: string | null;
  quantity: number;
  amountMinor: number | null;
  currency: string | null;
  confirmedAt: Date | null;
};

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
  /** Every printing the user owns, with its latest known price. */
  abstract ownedPrintingValues(userId: string): Promise<OwnedPrintingValue[]>;
  /** Owned and total distinct cards per set, for this user. */
  abstract completionCounts(
    userId: string,
    setIds: string[],
  ): Promise<Map<string, { owned: number; total: number }>>;
}
