import type { CatalogPrintingsQuery, CatalogSetsQuery, SetCardsQuery } from '@ygo/shared';

/**
 * Structured query keys: entity first, then ids, then params. Private keys sit under
 * `me` so they can be cleared together when the session changes.
 */
export const queryKeys = {
  me: {
    all: ['me'] as const,
    profile: () => [...queryKeys.me.all, 'profile'] as const,
    trackedSets: () => [...queryKeys.me.all, 'tracked-sets'] as const,
    set: (setId: string) => [...queryKeys.me.all, 'sets', setId] as const,
    setCards: (setId: string, query: SetCardsQuery) =>
      [...queryKeys.me.set(setId), 'cards', query] as const,
    printing: (printingId: string) => [...queryKeys.me.all, 'printings', printingId] as const,
    valuation: () => [...queryKeys.me.all, 'valuation'] as const,
    openings: () => [...queryKeys.me.all, 'openings'] as const,
    opening: (openingId: string) => [...queryKeys.me.openings(), openingId] as const,
    purchases: () => [...queryKeys.me.all, 'purchases'] as const,
    /** Catalog search results carry the user's owned quantities, so they are private. */
    catalogPrintings: (query: CatalogPrintingsQuery) =>
      [...queryKeys.me.all, 'catalog', 'printings', query] as const,
  },
  jobs: {
    detail: (jobId: string) => ['jobs', jobId] as const,
  },
  catalog: {
    all: ['catalog'] as const,
    sets: (query: CatalogSetsQuery) => [...queryKeys.catalog.all, 'sets', query] as const,
    prices: (printingId: string) => [...queryKeys.catalog.all, 'prices', printingId] as const,
  },
};
