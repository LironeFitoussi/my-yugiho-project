import { formatCompletion, type Completion } from '@ygo/shared';
import { cn } from '@/lib/utils';

export function ProgressBar({
  completion,
  label,
  showText = true,
  className,
}: {
  completion: Completion;
  label: string;
  showText?: boolean;
  className?: string;
}) {
  const text = formatCompletion(completion);
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={completion.percent}
        aria-valuetext={text}
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width]"
          style={{ width: `${completion.percent}%` }}
        />
      </div>
      {showText && <p className="text-sm text-muted-foreground tabular-nums">{text}</p>}
    </div>
  );
}
