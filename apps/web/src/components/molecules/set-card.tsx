import { Link } from '@tanstack/react-router';
import type { TrackedSetSummary } from '@ygo/shared';
import { PackageIcon } from 'lucide-react';
import { useState } from 'react';
import { ProgressBar } from '@/components/atoms/progress-bar';
import { assetUrl } from '@/lib/api/base-url';

export function SetCard({ summary }: { summary: TrackedSetSummary }) {
  const { set, completion } = summary;
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <Link
      to="/sets/$setId"
      params={{ setId: set.id }}
      className="group flex h-full flex-col overflow-hidden rounded-xl border bg-card outline-none transition-shadow hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <div className="flex aspect-[4/3] items-center justify-center bg-muted">
        {set.boxArtUrl && !imageFailed ? (
          <img
            src={assetUrl(set.boxArtUrl) ?? undefined}
            alt=""
            loading="lazy"
            onError={() => setImageFailed(true)}
            // Pack art is portrait; show all of it rather than cropping.
            className="size-full object-contain p-2"
          />
        ) : (
          <div
            className="flex flex-col items-center gap-2 text-muted-foreground"
            aria-hidden="true"
          >
            <PackageIcon className="size-10" />
            <span className="font-mono text-sm">{set.code}</span>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h3 className="font-semibold leading-tight group-hover:underline">{set.name}</h3>
          <p className="text-xs text-muted-foreground">
            {set.code}
            {set.releaseYear ? ` · ${set.releaseYear}` : ''}
          </p>
        </div>
        <ProgressBar completion={completion} label={`${set.name} completion`} className="mt-auto" />
      </div>
    </Link>
  );
}
