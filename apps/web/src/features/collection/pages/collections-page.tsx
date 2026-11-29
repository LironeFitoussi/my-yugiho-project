import { Link } from '@tanstack/react-router';
import { PageHeader } from '@/components/molecules/page-header';
import { SetListNotice } from '@/components/molecules/set-list-notice';
import { EmptyState, ErrorState } from '@/components/molecules/state-views';
import { SetCarousel } from '@/components/organisms/set-carousel';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useTrackedSets } from '../hooks/use-tracked-sets';

export function CollectionsPage() {
  const trackedSets = useTrackedSets();

  return (
    <>
      <PageHeader
        title="Collections"
        description="Progress counts unique cards against each full set list. Duplicates do not add to it."
      />
      {trackedSets.isPending ? (
        <div className="flex gap-4 overflow-hidden" aria-busy="true" aria-label="Loading sets">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-72 w-64 shrink-0 rounded-xl sm:w-72" />
          ))}
        </div>
      ) : trackedSets.isError ? (
        <ErrorState error={trackedSets.error} onRetry={() => void trackedSets.refetch()} />
      ) : trackedSets.data.items.length === 0 ? (
        <EmptyState
          title="You are not tracking any sets yet"
          description="Find a set in the catalog and start tracking it to see your progress here."
          action={
            <Button asChild>
              <Link to="/catalog">Browse the catalog</Link>
            </Button>
          }
        />
      ) : (
        <>
          {trackedSets.data.items.some((i) => i.set.source === 'sample') && (
            <SetListNotice set={{ source: 'sample', listComplete: false, totalCards: 0 }} />
          )}
          <SetCarousel items={trackedSets.data.items} />
        </>
      )}
    </>
  );
}
