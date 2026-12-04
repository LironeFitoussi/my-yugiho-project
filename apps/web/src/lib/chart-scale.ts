/** Pads a min/max range to clean values so ticks read as round amounts. */
export function niceRange(min: number, max: number): [number, number] {
  const span = Math.max(max - min, Math.max(max, 100) * 0.1);
  const step = 10 ** Math.floor(Math.log10(span / 2));
  const lo = Math.max(0, Math.floor((min - span * 0.1) / step) * step);
  const hi = Math.ceil((max + span * 0.1) / step) * step;
  return [lo, hi === lo ? lo + step : hi];
}
