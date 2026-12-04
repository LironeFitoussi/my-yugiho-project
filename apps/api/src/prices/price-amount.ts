/**
 * "74.49" -> 7449. Parsed as text, never through floating point. Returns null for anything that
 * is not a positive amount with at most two decimals: the source uses "0" for "unknown".
 */
export function parseMinorUnits(value: string | null | undefined): number | null {
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec((value ?? '').trim());
  if (!match) return null;
  const minor = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return minor > 0 ? minor : null;
}
