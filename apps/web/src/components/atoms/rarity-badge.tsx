import { RARITY_LABELS, RARITY_SHORT, type Rarity } from '@ygo/shared';
import { cn } from '@/lib/utils';

const RARITY_DOT: Record<Rarity, string> = {
  common: 'bg-neutral-400',
  rare: 'bg-sky-500',
  super_rare: 'bg-violet-500',
  ultra_rare: 'bg-amber-500',
  secret_rare: 'bg-pink-500',
  ultimate_rare: 'bg-orange-600',
  ghost_rare: 'bg-slate-300',
  starlight_rare: 'bg-indigo-400',
};

/** Rarity is shown as text (short code + accessible full name), with colour only as a hint. */
export function RarityBadge({ rarity, className }: { rarity: Rarity; className?: string }) {
  return (
    <span
      title={RARITY_LABELS[rarity]}
      className={cn(
        'inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-xs font-medium',
        className,
      )}
    >
      <span className={cn('size-2 rounded-full', RARITY_DOT[rarity])} aria-hidden="true" />
      <span aria-hidden="true">{RARITY_SHORT[rarity]}</span>
      <span className="sr-only">{RARITY_LABELS[rarity]}</span>
    </span>
  );
}
