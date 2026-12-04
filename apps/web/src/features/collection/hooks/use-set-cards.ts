import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { listOf, SetCardEntry, type SetCardsQuery } from '@ygo/shared';
import { apiGet } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';

const SetCardsResponse = listOf(SetCardEntry);

export function useSetCards(setId: string, query: SetCardsQuery) {
  return useQuery({
    queryKey: queryKeys.me.setCards(setId, query),
    queryFn: ({ signal }) =>
      apiGet(`/sets/${encodeURIComponent(setId)}/cards`, SetCardsResponse, {
        params: query,
        signal,
      }),
    staleTime: 30_000,
    // Keep the previous list only while filtering the same set, never across sets.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[2] === setId ? keepPreviousData(previous) : undefined,
  });
}
