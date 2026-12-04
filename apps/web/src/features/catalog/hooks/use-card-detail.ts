import { useQuery } from '@tanstack/react-query';
import { CardDetail } from '@ygo/shared';
import { apiGet } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';

export function useCardDetail(printingId: string | null) {
  return useQuery({
    queryKey: queryKeys.me.printing(printingId ?? ''),
    queryFn: ({ signal }) =>
      apiGet(`/printings/${encodeURIComponent(printingId ?? '')}`, CardDetail, { signal }),
    enabled: printingId !== null,
    staleTime: 5 * 60_000,
  });
}
