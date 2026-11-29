import { RARITY_LABELS, type SetCardEntry } from '@ygo/shared';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { useState } from 'react';
import { CardImage } from '@/components/atoms/card-image';
import { SetCode } from '@/components/atoms/set-code';
import { Button } from '@/components/ui/button';

const SLOTS_PER_PAGE = 9;

/**
 * A virtual binder: 3 × 3 pockets per page in set order. Missing cards keep their pocket
 * as an empty slot labelled with the set code, like a real binder with gaps.
 */
export function BinderGrid({
  entries,
  onOpen,
}: {
  entries: SetCardEntry[];
  onOpen: (printingId: string) => void;
}) {
  const pageCount = Math.max(1, Math.ceil(entries.length / SLOTS_PER_PAGE));
  const [requestedPage, setPage] = useState(0);
  // Clamp instead of resetting in an effect, so a shorter filtered list never shows a blank page.
  const page = Math.min(requestedPage, pageCount - 1);
  const slots = entries.slice(page * SLOTS_PER_PAGE, (page + 1) * SLOTS_PER_PAGE);
  const padded = [...slots, ...Array<null>(SLOTS_PER_PAGE - slots.length).fill(null)];

  return (
    <section aria-label="Binder" className="flex flex-col items-center gap-4">
      <ol className="grid w-full max-w-xl grid-cols-3 gap-2 rounded-xl border bg-muted/40 p-3 sm:gap-3 sm:p-4">
        {padded.map((entry, index) => (
          <li key={entry?.printing.id ?? `empty-${index}`}>
            {entry === null ? (
              <div className="aspect-[59/86] rounded-md border border-dashed" aria-hidden="true" />
            ) : entry.ownedQuantity > 0 ? (
              <button
                type="button"
                onClick={() => onOpen(entry.printing.id)}
                aria-label={`${entry.card.name}, ${entry.printing.setCode}, ${RARITY_LABELS[entry.printing.rarity]}, owned ${entry.ownedQuantity}`}
                className="block w-full rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <CardImage src={entry.printing.image.thumbUrl} alt={entry.card.name} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpen(entry.printing.id)}
                aria-label={`Empty slot: ${entry.card.name}, ${entry.printing.setCode}, missing`}
                className="flex aspect-[59/86] w-full flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed p-1 text-center outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <SetCode code={entry.printing.setCode} />
                <span className="line-clamp-2 text-[10px] text-muted-foreground sm:text-xs">
                  {entry.card.name}
                </span>
              </button>
            )}
          </li>
        ))}
      </ol>
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="icon"
          onClick={() => setPage(page - 1)}
          disabled={page === 0}
          aria-label="Previous binder page"
        >
          <ChevronLeftIcon />
        </Button>
        <span className="text-sm tabular-nums" aria-live="polite">
          Page {page + 1} of {pageCount}
        </span>
        <Button
          variant="outline"
          size="icon"
          onClick={() => setPage(page + 1)}
          disabled={page >= pageCount - 1}
          aria-label="Next binder page"
        >
          <ChevronRightIcon />
        </Button>
      </div>
    </section>
  );
}
