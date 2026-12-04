import { cn } from '@/lib/utils';

/** Ownership as words and numbers, never colour alone. */
export function QuantityBadge({ quantity, className }: { quantity: number; className?: string }) {
  const owned = quantity > 0;
  return (
    <span
      className={cn(
        'inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium',
        owned ? 'bg-primary text-primary-foreground' : 'border border-dashed text-muted-foreground',
        className,
      )}
    >
      {owned ? (
        <>
          <span aria-hidden="true">×{quantity}</span>
          <span className="sr-only">Owned: {quantity}</span>
        </>
      ) : (
        'Missing'
      )}
    </span>
  );
}
