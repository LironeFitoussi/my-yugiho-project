import { useQuery } from '@tanstack/react-query';
import { PriceHistory } from '@ygo/shared';
import { apiGet } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';

export function usePriceHistory(printingId: string) {
  return useQuery({
    queryKey: queryKeys.catalog.prices(printingId),
    queryFn: ({ signal }) =>
      apiGet(`/printings/${encodeURIComponent(printingId)}/prices`, PriceHistory, { signal }),
    // Prices change at most daily.
    staleTime: 10 * 60_000,
  });
}
