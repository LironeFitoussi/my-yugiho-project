import type { PriceHistory } from '@ygo/shared';
import { useId, useState } from 'react';
import { niceRange } from '@/lib/chart-scale';
import { formatDate, formatMoney } from '@/lib/format';

const W = 560;
const H = 180;
const PAD = { top: 16, right: 64, bottom: 28, left: 56 };

/**
 * Price history of one printing. Each recorded amount is drawn as a solid segment from when it
 * was first seen to when the source last confirmed it. Where the moment of change is unknown
 * (between two recorded amounts) a dotted connector is drawn; no point is invented.
 * With a single amount there is nothing to chart, so a sentence says it instead.
 */
export function PriceHistoryChart({ history }: { history: PriceHistory }) {
  const { points, currency } = history;
  const titleId = useId();
  const [active, setActive] = useState<number | null>(null);

  if (points.length === 0) return null;
  if (points.length === 1) {
    const p = points[0]!;
    return (
      <p className="text-sm text-muted-foreground">
        Unchanged at {formatMoney(p.amountMinor, currency)} since {formatDate(p.observedAt)} (last
        confirmed {formatDate(p.confirmedAt)}). Prices are recorded daily, so a history builds up
        over time.
      </p>
    );
  }

  const t = (iso: string) => new Date(iso).getTime();
  const x0 = t(points[0]!.observedAt);
  const x1 = Math.max(t(points.at(-1)!.confirmedAt), x0 + 1);
  const amounts = points.map((p) => p.amountMinor);
  const [lo, hi] = niceRange(Math.min(...amounts), Math.max(...amounts));
  const x = (ms: number) => PAD.left + ((ms - x0) / (x1 - x0)) * (W - PAD.left - PAD.right);
  const y = (minor: number) =>
    PAD.top + (1 - (minor - lo) / (hi - lo)) * (H - PAD.top - PAD.bottom);
  const ticks = [lo, (lo + hi) / 2, hi];
  const last = points.at(-1)!;

  const nearest = (clientX: number, svg: SVGSVGElement) => {
    const box = svg.getBoundingClientRect();
    const ms =
      x0 +
      ((((clientX - box.left) / box.width) * W - PAD.left) / (W - PAD.left - PAD.right)) *
        (x1 - x0);
    let best = 0;
    points.forEach((p, i) => {
      if (Math.abs(t(p.observedAt) - ms) < Math.abs(t(points[best]!.observedAt) - ms)) best = i;
    });
    return best;
  };
  const shown = active === null ? null : points[active]!;

  return (
    <figure className="flex flex-col gap-2">
      <figcaption id={titleId} className="text-xs text-muted-foreground">
        {history.source} price, {currency}. Solid: confirmed. Dotted: changed at an unknown time.
      </figcaption>
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full max-w-xl"
          role="img"
          aria-labelledby={titleId}
          onPointerMove={(e) => setActive(nearest(e.clientX, e.currentTarget))}
          onPointerLeave={() => setActive(null)}
        >
          {ticks.map((v) => (
            <g key={v}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={y(v)}
                y2={y(v)}
                className="stroke-border"
                strokeWidth={1}
              />
              <text
                x={PAD.left - 8}
                y={y(v)}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-muted-foreground text-[11px]"
              >
                {formatMoney(Math.round(v), currency)}
              </text>
            </g>
          ))}
          <text x={PAD.left} y={H - 8} className="fill-muted-foreground text-[11px]">
            {formatDate(points[0]!.observedAt)}
          </text>
          <text
            x={W - PAD.right}
            y={H - 8}
            textAnchor="end"
            className="fill-muted-foreground text-[11px]"
          >
            {formatDate(last.confirmedAt)}
          </text>

          {points.slice(1).map((p, i) => {
            const prev = points[i]!;
            return (
              <path
                key={`gap-${p.observedAt}`}
                d={`M${x(t(prev.confirmedAt))},${y(prev.amountMinor)} L${x(t(p.observedAt))},${y(prev.amountMinor)} L${x(t(p.observedAt))},${y(p.amountMinor)}`}
                fill="none"
                className="stroke-muted-foreground"
                strokeWidth={1.5}
                strokeDasharray="2 4"
                strokeLinecap="round"
              />
            );
          })}
          {points.map((p) => (
            <line
              key={`seg-${p.observedAt}`}
              x1={x(t(p.observedAt))}
              x2={Math.max(x(t(p.confirmedAt)), x(t(p.observedAt)) + 0.5)}
              y1={y(p.amountMinor)}
              y2={y(p.amountMinor)}
              className="stroke-series-1"
              strokeWidth={2}
              strokeLinecap="round"
            />
          ))}
          {shown && (
            <line
              x1={x(t(shown.observedAt))}
              x2={x(t(shown.observedAt))}
              y1={PAD.top}
              y2={H - PAD.bottom}
              className="stroke-muted-foreground"
              strokeWidth={1}
            />
          )}
          {points.map((p, i) => (
            <circle
              key={`dot-${p.observedAt}`}
              cx={x(t(p.observedAt))}
              cy={y(p.amountMinor)}
              r={4}
              className="fill-series-1 stroke-background outline-none focus-visible:stroke-ring"
              strokeWidth={2}
              tabIndex={0}
              aria-label={`${formatMoney(p.amountMinor, currency)} from ${formatDate(p.observedAt)}`}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
            />
          ))}
          <text
            x={W - PAD.right + 6}
            y={y(last.amountMinor)}
            dominantBaseline="middle"
            className="fill-foreground text-[11px] font-medium"
          >
            {formatMoney(last.amountMinor, currency)}
          </text>
        </svg>
        {shown && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 left-0 rounded-md border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-sm"
          >
            <span className="font-medium">{formatMoney(shown.amountMinor, currency)}</span>{' '}
            <span className="text-muted-foreground">
              first seen {formatDate(shown.observedAt)}, last confirmed{' '}
              {formatDate(shown.confirmedAt)}
            </span>
          </div>
        )}
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground">Show as table</summary>
        <table className="mt-2 w-full max-w-md">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th scope="col" className="py-1 font-medium">
                Price
              </th>
              <th scope="col" className="py-1 font-medium">
                First seen
              </th>
              <th scope="col" className="py-1 font-medium">
                Last confirmed
              </th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.observedAt} className="border-t">
                <td className="py-1 tabular-nums">{formatMoney(p.amountMinor, currency)}</td>
                <td className="py-1">{formatDate(p.observedAt)}</td>
                <td className="py-1">{formatDate(p.confirmedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
