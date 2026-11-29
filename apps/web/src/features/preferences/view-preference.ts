import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Profile } from '@ygo/shared';
import { useCallback, useSyncExternalStore } from 'react';
import { z } from 'zod';
import { apiGet, apiSend } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';

export const CardView = z.enum(['grid', 'table', 'binder']);
export type CardView = z.infer<typeof CardView>;

const STORAGE_KEY = 'ygo.preferences.cardView';
const listeners = new Set<() => void>();

function readLocal(): CardView {
  try {
    return CardView.catch('grid').parse(localStorage.getItem(STORAGE_KEY));
  } catch {
    return 'grid';
  }
}

function writeLocal(view: CardView) {
  try {
    localStorage.setItem(STORAGE_KEY, view);
  } catch {
    // Storage can be unavailable (private mode); the profile still saves it.
  }
  for (const listener of listeners) listener();
}

export function useProfile() {
  return useQuery({
    queryKey: queryKeys.me.profile(),
    queryFn: ({ signal }) => apiGet('/me', Profile, { signal }),
    staleTime: 5 * 60_000,
  });
}

/**
 * The preferred card view lives in the user's profile. localStorage keeps the last choice
 * so the first paint uses it before the profile has loaded.
 */
export function useViewPreference() {
  const queryClient = useQueryClient();
  const profile = useProfile();
  const local = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    readLocal,
    () => 'grid' as const,
  );

  const save = useMutation({
    mutationFn: (preferredView: CardView) =>
      apiSend('PATCH', '/me/preferences', Profile, { preferredView }),
    onMutate: async (preferredView) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.me.profile() });
      const previous = queryClient.getQueryData<Profile>(queryKeys.me.profile());
      if (previous)
        queryClient.setQueryData(queryKeys.me.profile(), { ...previous, preferredView });
      return { previous };
    },
    onError: (_error, _view, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.me.profile(), context.previous);
    },
    onSuccess: (saved) => queryClient.setQueryData(queryKeys.me.profile(), saved),
  });

  const setView = useCallback(
    (next: CardView) => {
      writeLocal(next);
      save.mutate(next);
    },
    [save],
  );

  return [profile.data?.preferredView ?? local, setView] as const;
}
