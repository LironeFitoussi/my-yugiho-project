import { useMutation, useQueryClient } from '@tanstack/react-query';
import { SetDetail } from '@ygo/shared';
import { apiSend } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';

/** Track or stop tracking a set, then refresh only the set header and the home list. */
export function useTrackSet(setId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (track: boolean) => {
      if (track) return apiSend('POST', '/me/tracked-sets', SetDetail, { setId });
      await apiSend('DELETE', `/me/tracked-sets/${encodeURIComponent(setId)}`, null);
      return null;
    },
    onSuccess: (detail, track) => {
      if (detail) queryClient.setQueryData(queryKeys.me.set(setId), detail);
      else
        queryClient.setQueryData<SetDetail>(queryKeys.me.set(setId), (prev) =>
          prev ? { ...prev, tracked: track } : prev,
        );
      void queryClient.invalidateQueries({ queryKey: queryKeys.me.trackedSets() });
    },
  });
}
