import { useQuery } from '@tanstack/react-query';
import { SetDetail } from '@ygo/shared';
import { apiGet } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';

export function useSet(setId: string) {
  return useQuery({
    queryKey: queryKeys.me.set(setId),
    queryFn: ({ signal }) => apiGet(`/sets/${encodeURIComponent(setId)}`, SetDetail, { signal }),
    staleTime: 60_000,
  });
}
