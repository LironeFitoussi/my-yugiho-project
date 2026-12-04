import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CatalogEntry, pageOf, type CatalogPrintingsQuery } from '@ygo/shared';
import { apiGet } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';

const CatalogPrintingsResponse = pageOf(CatalogEntry);

export function useCatalogPrintings(query: CatalogPrintingsQuery, enabled = true) {
  return useQuery({
    queryKey: queryKeys.me.catalogPrintings(query),
    queryFn: ({ signal }) =>
      apiGet('/catalog/printings', CatalogPrintingsResponse, { params: query, signal }),
    enabled,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}
