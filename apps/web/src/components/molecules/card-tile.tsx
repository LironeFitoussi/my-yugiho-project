import { RARITY_LABELS, type SetCardEntry } from '@ygo/shared';
import { CardImage } from '@/components/atoms/card-image';
import { QuantityBadge } from '@/components/atoms/quantity-badge';
import { RarityBadge } from '@/components/atoms/rarity-badge';
import { SetCode } from '@/components/atoms/set-code';
import { cn } from '@/lib/utils';

export function CardTile({
  entry,
  onOpen,
}: {
  entry: SetCardEntry;
  onOpen: (printingId: string) => void;
}) {
  const { card, printing, ownedQuantity } = entry;
  const missing = ownedQuantity === 0;

  return (
    <button
      type="button"
      onClick={() => onOpen(printing.id)}
      aria-label={`${card.name}, ${printing.setCode}, ${RARITY_LABELS[printing.rarity]}, ${
        missing ? 'missing' : `owned ${ownedQuantity}`
      }`}
      className="group flex w-full min-w-0 flex-col gap-2 rounded-lg p-1.5 text-left outline-none transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <CardImage
        src={printing.image.thumbUrl}
        alt={card.name}
        className={cn(missing && 'opacity-50 grayscale')}
      />
      <div className="flex min-w-0 flex-col gap-1" aria-hidden="true">
        <span className="truncate text-sm font-medium">{card.name}</span>
        <div className="flex flex-wrap items-center gap-1.5">
          <SetCode code={printing.setCode} />
          <RarityBadge rarity={printing.rarity} />
          <QuantityBadge quantity={ownedQuantity} />
        </div>
      </div>
    </button>
  );
}
