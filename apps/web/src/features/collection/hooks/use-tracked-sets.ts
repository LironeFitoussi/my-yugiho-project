import { useQuery } from '@tanstack/react-query';
import { listOf, TrackedSetSummary } from '@ygo/shared';
import { apiGet } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';

const TrackedSetsResponse = listOf(TrackedSetSummary);

export function useTrackedSets() {
  return useQuery({
    queryKey: queryKeys.me.trackedSets(),
    queryFn: ({ signal }) => apiGet('/me/tracked-sets', TrackedSetsResponse, { signal }),
    staleTime: 60_000,
  });
}
