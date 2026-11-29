import type { TrackedSetSummary } from '@ygo/shared';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { useRef } from 'react';
import { SetCard } from '@/components/molecules/set-card';
import { Button } from '@/components/ui/button';

/**
 * Horizontal list of tracked sets. Scrolls with touch, trackpad, the arrow buttons, or the
 * keyboard (Tab moves between set links and scrolls them into view). Never auto-advances.
 */
export function SetCarousel({ items }: { items: TrackedSetSummary[] }) {
  const trackRef = useRef<HTMLUListElement>(null);

  const scrollBy = (direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({ left: direction * track.clientWidth * 0.8, behavior: 'smooth' });
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Tracked sets"
      className="flex flex-col gap-3"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Tracked sets</h2>
        <div className="hidden gap-1 sm:flex">
          <Button
            variant="outline"
            size="icon"
            onClick={() => scrollBy(-1)}
            aria-label="Scroll sets left"
          >
            <ChevronLeftIcon />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => scrollBy(1)}
            aria-label="Scroll sets right"
          >
            <ChevronRightIcon />
          </Button>
        </div>
      </div>
      <ul
        ref={trackRef}
        className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-4 pb-2 [scrollbar-width:thin]"
      >
        {items.map((summary, index) => (
          <li
            key={summary.set.id}
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${items.length}`}
            className="w-64 shrink-0 snap-start sm:w-72"
          >
            <SetCard summary={summary} />
          </li>
        ))}
      </ul>
    </section>
  );
}
