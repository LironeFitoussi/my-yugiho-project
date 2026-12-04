/**
 * Splits an amount in minor units into `parts` shares that always sum back to the amount
 * (PRD rule: box costs split across packs must reconcile). Shares differ by at most one minor
 * unit; the first `amount % parts` shares carry the extra unit.
 */
export function splitMinor(amountMinor: number, parts: number): number[] {
  if (!Number.isInteger(amountMinor) || amountMinor < 0) {
    throw new RangeError('amountMinor must be a non-negative integer');
  }
  if (!Number.isInteger(parts) || parts < 1)
    throw new RangeError('parts must be a positive integer');
  const base = Math.floor(amountMinor / parts);
  const extra = amountMinor % parts;
  return Array.from({ length: parts }, (_, i) => base + (i < extra ? 1 : 0));
}

/** Average cost per card, rounded to the nearest minor unit (a display figure, not stored). */
export function averageMinor(totalMinor: number, count: number): number {
  return Math.round(totalMinor / count);
}
