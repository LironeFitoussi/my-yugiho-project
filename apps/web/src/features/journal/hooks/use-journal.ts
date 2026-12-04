import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  OpeningDetail,
  OpeningSummary,
  Purchase,
  type CreateOpeningBody,
  type CreatePurchaseBody,
} from '@ygo/shared';
import { z } from 'zod';
import { apiGet, apiSend } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';

export function useOpenings() {
  return useQuery({
    queryKey: queryKeys.me.openings(),
    queryFn: ({ signal }) => apiGet('/me/openings', z.array(OpeningSummary), { signal }),
  });
}

export function useOpening(openingId: string) {
  return useQuery({
    queryKey: queryKeys.me.opening(openingId),
    queryFn: ({ signal }) =>
      apiGet(`/me/openings/${encodeURIComponent(openingId)}`, OpeningDetail, { signal }),
  });
}

export function usePurchases() {
  return useQuery({
    queryKey: queryKeys.me.purchases(),
    queryFn: ({ signal }) => apiGet('/me/purchases', z.array(Purchase), { signal }),
  });
}

/** An opening changes the collection: refresh the views that show ownership or value. */
function refreshAfterOpeningChange(queryClient: QueryClient, setId: string) {
  for (const queryKey of [
    queryKeys.me.openings(),
    queryKeys.me.purchases(),
    queryKeys.me.set(setId),
    queryKeys.me.trackedSets(),
    queryKeys.me.valuation(),
    [...queryKeys.me.all, 'printings'],
    [...queryKeys.me.all, 'catalog'],
  ]) {
    void queryClient.invalidateQueries({ queryKey });
  }
}

export function useCreatePurchase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreatePurchaseBody) => apiSend('POST', '/me/purchases', Purchase, body),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.me.purchases() }),
  });
}

/**
 * Records an opening. The form keeps one idempotency key for its lifetime, so a retry after a
 * network error can never add the cards twice.
 */
export function useCreateOpening() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateOpeningBody) => apiSend('POST', '/me/openings', OpeningDetail, body),
    onSuccess: (opening) => {
      queryClient.setQueryData(queryKeys.me.opening(opening.id), opening);
      refreshAfterOpeningChange(queryClient, opening.setId);
    },
  });
}

export function useDeleteOpening(opening: { id: string; setId: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiSend('DELETE', `/me/openings/${encodeURIComponent(opening.id)}`, null),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: queryKeys.me.opening(opening.id) });
      refreshAfterOpeningChange(queryClient, opening.setId);
    },
  });
}
