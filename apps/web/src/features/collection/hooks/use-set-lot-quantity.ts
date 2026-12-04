import { useMutation, useQueryClient } from '@tanstack/react-query';
import { SetLotQuantityResponse, type SetLotQuantityBody } from '@ygo/shared';
import { apiSend } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';

/**
 * Sets how many copies of one printing, edition and condition the user owns (0 removes the
 * lot). The server confirms before anything is shown; then only the views that show this
 * printing's ownership are refreshed.
 */
export function useSetLotQuantity(printingId: string, setId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Omit<SetLotQuantityBody, 'printingId'>) =>
      apiSend('PUT', '/me/inventory/lots', SetLotQuantityResponse, { ...body, printingId }),
    onSuccess: () => {
      for (const queryKey of [
        queryKeys.me.printing(printingId),
        queryKeys.me.set(setId),
        queryKeys.me.trackedSets(),
        queryKeys.me.valuation(),
        [...queryKeys.me.all, 'catalog'],
      ]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });
}
