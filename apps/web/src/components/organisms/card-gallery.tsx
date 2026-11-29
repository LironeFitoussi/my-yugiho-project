import type { SetCardEntry } from '@ygo/shared';
import { CardTile } from '@/components/molecules/card-tile';

export function CardGallery({
  entries,
  onOpen,
}: {
  entries: SetCardEntry[];
  onOpen: (printingId: string) => void;
}) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {entries.map((entry) => (
        <li key={entry.printing.id} className="min-w-0">
          <CardTile entry={entry} onOpen={onOpen} />
        </li>
      ))}
    </ul>
  );
}
