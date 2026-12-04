import { ImageOffIcon } from 'lucide-react';
import { useState } from 'react';
import { assetUrl } from '@/lib/api/base-url';
import { cn } from '@/lib/utils';

/**
 * Card art at the physical card ratio (59 × 86 mm), so layouts never jump while loading.
 * Thumbnails load lazily; a missing or broken image falls back to a labelled placeholder.
 */
export function CardImage({
  src,
  alt,
  className,
  priority = false,
}: {
  src: string | null;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const showImage = src !== null && !failed;

  return (
    <div
      className={cn(
        'relative aspect-[59/86] w-full overflow-hidden rounded-md border bg-muted',
        className,
      )}
    >
      {showImage ? (
        <img
          src={assetUrl(src) ?? undefined}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed(true)}
          className="size-full object-cover"
        />
      ) : (
        <div
          role="img"
          aria-label={`${alt} (image unavailable)`}
          className="flex size-full flex-col items-center justify-center gap-2 p-2 text-center text-muted-foreground"
        >
          <ImageOffIcon className="size-6" aria-hidden="true" />
          <span className="line-clamp-3 text-xs">{alt}</span>
        </div>
      )}
    </div>
  );
}
