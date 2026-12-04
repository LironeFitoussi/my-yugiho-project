import { useQuery } from '@tanstack/react-query';
import { ValuationSummary } from '@ygo/shared';
import { apiGet } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';

export function useValuation() {
  return useQuery({
    queryKey: queryKeys.me.valuation(),
    queryFn: ({ signal }) => apiGet('/me/valuation', ValuationSummary, { signal }),
    staleTime: 60_000,
  });
}
