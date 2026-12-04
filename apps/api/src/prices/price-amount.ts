import { parseDecimalMinor } from '@ygo/shared';

/**
 * A source price string in cents, or null when unknown. The source uses "0" for "unknown",
 * so zero is never a price.
 */
export function parseMinorUnits(value: string | null | undefined): number | null {
  return parseDecimalMinor(value);
}
