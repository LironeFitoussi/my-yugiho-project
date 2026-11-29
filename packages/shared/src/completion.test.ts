import { describe, expect, it } from 'vitest';
import { computeCompletion, formatCompletion } from './completion.js';

describe('computeCompletion', () => {
  const setCards = Array.from({ length: 120 }, (_, i) => `card-${i}`);

  it('counts unique cards against the full set list', () => {
    const owned = Array.from({ length: 10 }, (_, i) => `card-${i}`);
    expect(computeCompletion(owned, setCards)).toEqual({ owned: 10, total: 120, percent: 8.33 });
  });

  it('does not let duplicates increase completion', () => {
    const owned = ['card-1', 'card-1', 'card-1', 'card-2'];
    expect(computeCompletion(owned, setCards).owned).toBe(2);
  });

  it('ignores owned cards that are not in the set', () => {
    expect(computeCompletion(['other-card', 'card-0'], setCards).owned).toBe(1);
  });

  it('returns 0% for an empty set instead of dividing by zero', () => {
    expect(computeCompletion(['card-0'], [])).toEqual({ owned: 0, total: 0, percent: 0 });
  });

  it('reaches exactly 100% when every card is owned', () => {
    expect(computeCompletion(setCards, setCards).percent).toBe(100);
  });

  it('formats as "owned of total · percent"', () => {
    expect(formatCompletion({ owned: 10, total: 120, percent: 8.33 })).toBe('10 of 120 · 8.33%');
  });
});
