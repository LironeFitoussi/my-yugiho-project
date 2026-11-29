import { useCallback, useSyncExternalStore } from 'react';
import { z } from 'zod';

export const CardView = z.enum(['grid', 'table', 'binder']);
export type CardView = z.infer<typeof CardView>;

const STORAGE_KEY = 'ygo.preferences.cardView';
const listeners = new Set<() => void>();

function read(): CardView {
  try {
    return CardView.catch('grid').parse(localStorage.getItem(STORAGE_KEY));
  } catch {
    return 'grid';
  }
}

/**
 * Phase 1 keeps the preferred card view in this browser. Phase 2 moves it to the user
 * profile on the server, behind the same hook.
 */
export function useViewPreference() {
  const view = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read,
    () => 'grid' as const,
  );

  const setView = useCallback((next: CardView) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage can be unavailable (private mode); the URL still carries the view.
    }
    for (const listener of listeners) listener();
  }, []);

  return [view, setView] as const;
}
