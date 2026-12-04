import type { CardSet } from '@ygo/shared';
import { InfoIcon } from 'lucide-react';

/**
 * Says plainly when a set's data is not the full real list, so a total or percentage is
 * never mistaken for verified data.
 */
export function SetListNotice({
  set,
  action,
}: {
  set: Pick<CardSet, 'source' | 'listComplete' | 'totalCards'>;
  /** Optional control shown with the notice (e.g. checking the source again). */
  action?: React.ReactNode;
}) {
  const message =
    set.source === 'sample'
      ? 'Sample data for development. This set holds a short illustrative list, not the real set, and has no prices.'
      : !set.listComplete
        ? `Partial set list: ${set.totalCards} cards imported so far. Completion is measured against this partial list.`
        : null;
  if (!message) return null;
  return (
    <div className="flex items-start gap-2 rounded-md bg-warning px-3 py-2 text-xs text-warning-foreground">
      <InfoIcon className="mt-px size-4 shrink-0" aria-hidden="true" />
      <div className="flex flex-col gap-2">
        <p>{message}</p>
        {action}
      </div>
    </div>
  );
}
