import type { Completion } from './schemas/collection.js';

/**
 * Set completion counts unique logical cards from the full set list.
 * Duplicates, extra rarities of the same card, and cards outside the set never raise it.
 */
export function computeCompletion(
  ownedCardIds: Iterable<string>,
  setCardIds: Iterable<string>,
): Completion {
  const setIds = new Set(setCardIds);
  const owned = new Set<string>();
  for (const id of ownedCardIds) {
    if (setIds.has(id)) owned.add(id);
  }
  const total = setIds.size;
  const percent = total === 0 ? 0 : Math.round((owned.size / total) * 10_000) / 100;
  return { owned: owned.size, total, percent };
}

export function formatCompletion({ owned, total, percent }: Completion): string {
  return `${owned} of ${total} · ${percent.toFixed(2)}%`;
}
