import { describe, expect, it } from 'vitest';
import { parseMinorUnits } from './price-amount.js';

describe('parseMinorUnits', () => {
  it('parses decimal prices into integer cents without floating point', () => {
    expect(parseMinorUnits('74.49')).toBe(7449);
    expect(parseMinorUnits('0.1')).toBe(10);
    expect(parseMinorUnits('12')).toBe(1200);
    expect(parseMinorUnits('1234.05')).toBe(123405);
    // 0.29 * 100 is 28.999… in floating point; text parsing keeps it exact.
    expect(parseMinorUnits('0.29')).toBe(29);
  });

  it('treats zero and anything malformed as unknown, never as 0', () => {
    for (const value of ['0', '0.00', '', ' ', null, undefined, '-1', '1.234', 'abc', '1e3']) {
      expect(parseMinorUnits(value)).toBeNull();
    }
  });
});
