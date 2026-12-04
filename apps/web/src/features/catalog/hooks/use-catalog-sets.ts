import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CardSet, pageOf, type CatalogSetsQuery } from '@ygo/shared';
import { apiGet } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';

const CatalogSetsResponse = pageOf(CardSet);

export function useCatalogSets(query: CatalogSetsQuery, enabled = true) {
  return useQuery({
    queryKey: queryKeys.catalog.sets(query),
    queryFn: ({ signal }) =>
      apiGet('/catalog/sets', CatalogSetsResponse, { params: query, signal }),
    enabled,
    // The catalog changes only when it is re-imported.
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });
}
