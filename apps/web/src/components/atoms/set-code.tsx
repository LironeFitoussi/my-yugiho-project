import { cn } from '@/lib/utils';

export function SetCode({ code, className }: { code: string; className?: string }) {
  return (
    <span className={cn('font-mono text-xs tracking-tight text-muted-foreground', className)}>
      {code}
    </span>
  );
}
