import { Link } from '@tanstack/react-router';
import type { CardSet } from '@ygo/shared';
import { SetCode } from '@/components/atoms/set-code';

/** Catalog sets as a list: each row opens the set, where it can be tracked. */
export function CatalogSetList({ sets }: { sets: CardSet[] }) {
  return (
    <ul className="flex flex-col divide-y rounded-lg border">
      {sets.map((set) => (
        <li key={set.id}>
          <Link
            to="/sets/$setId"
            params={{ setId: set.id }}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <span className="min-w-0 flex-1 font-medium">{set.name}</span>
            <SetCode code={set.code} />
            <span className="w-12 text-sm text-muted-foreground tabular-nums">
              {set.releaseYear ?? '—'}
            </span>
            <span className="w-24 text-right text-sm tabular-nums">
              {set.totalCards} {set.totalCards === 1 ? 'card' : 'cards'}
            </span>
            {!set.listComplete && (
              <span className="rounded bg-warning px-1.5 py-0.5 text-xs text-warning-foreground">
                {set.source === 'sample' ? 'Sample' : 'Partial list'}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
