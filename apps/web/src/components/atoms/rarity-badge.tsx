import { rarityLabel, rarityShort, type Rarity } from '@ygo/shared';
import { cn } from '@/lib/utils';

/** Colour hints for common rarities; any other rarity gets a neutral dot. */
const RARITY_DOT: Partial<Record<Rarity, string>> = {
  common: 'bg-neutral-400',
  short_print: 'bg-neutral-400',
  super_short_print: 'bg-neutral-400',
  rare: 'bg-sky-500',
  super_rare: 'bg-violet-500',
  ultra_rare: 'bg-amber-500',
  secret_rare: 'bg-pink-500',
  ultimate_rare: 'bg-orange-600',
  ghost_rare: 'bg-slate-300',
  starlight_rare: 'bg-indigo-400',
  quarter_century_secret_rare: 'bg-rose-400',
};

/** Rarity is shown as text (short code + accessible full name), with colour only as a hint. */
export function RarityBadge({ rarity, className }: { rarity: Rarity; className?: string }) {
  const label = rarityLabel(rarity);
  return (
    <span
      title={label}
      className={cn(
        'inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-xs font-medium',
        className,
      )}
    >
      <span
        className={cn('size-2 rounded-full', RARITY_DOT[rarity] ?? 'bg-muted-foreground/40')}
        aria-hidden="true"
      />
      <span aria-hidden="true">{rarityShort(rarity)}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
