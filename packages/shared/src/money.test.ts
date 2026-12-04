import { describe, expect, it } from 'vitest';
import { averageMinor, splitMinor } from './money.js';

describe('splitMinor', () => {
  it('splits a box price across packs and always sums back to it', () => {
    expect(splitMinor(10000, 24)).toEqual([...Array(16).fill(417), ...Array(8).fill(416)]);
    for (const [amount, parts] of [
      [0, 3],
      [1, 7],
      [9999, 24],
      [35000, 36],
      [123457, 1],
      [7, 10],
    ] as const) {
      const shares = splitMinor(amount, parts);
      expect(shares).toHaveLength(parts);
      expect(shares.reduce((a, b) => a + b, 0)).toBe(amount);
      expect(Math.max(...shares) - Math.min(...shares)).toBeLessThanOrEqual(1);
    }
  });

  it('rejects amounts and part counts that cannot be split', () => {
    expect(() => splitMinor(10.5, 2)).toThrow(RangeError);
    expect(() => splitMinor(-1, 2)).toThrow(RangeError);
    expect(() => splitMinor(100, 0)).toThrow(RangeError);
  });
});

describe('averageMinor', () => {
  it('gives the PRD example: 35.00 over 9 cards is 3.89', () => {
    expect(averageMinor(3500, 9)).toBe(389);
  });
});

describe('parseDecimalMinor', () => {
  it('parses typed amounts exactly', async () => {
    const { parseDecimalMinor } = await import('./money.js');
    expect(parseDecimalMinor('35')).toBe(3500);
    expect(parseDecimalMinor(' 3.5 ')).toBe(350);
    expect(parseDecimalMinor('0.29')).toBe(29);
    expect(parseDecimalMinor('0')).toBeNull();
    expect(parseDecimalMinor('0', { allowZero: true })).toBe(0);
    expect(parseDecimalMinor('1,5')).toBeNull();
    expect(parseDecimalMinor('-2')).toBeNull();
  });
});
