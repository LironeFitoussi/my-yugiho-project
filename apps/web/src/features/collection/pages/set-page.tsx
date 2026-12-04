import { getRouteApi, Link } from '@tanstack/react-router';
import {
  BookmarkCheckIcon,
  BookmarkPlusIcon,
  GalleryVerticalIcon,
  Grid3x3Icon,
  TableIcon,
} from 'lucide-react';
import { useCallback, useState } from 'react';
import { ProgressBar } from '@/components/atoms/progress-bar';
import { PageHeader } from '@/components/molecules/page-header';
import { SetListNotice } from '@/components/molecules/set-list-notice';
import { SetRefreshControl } from '@/components/molecules/set-refresh-control';
import { EmptyState, ErrorState } from '@/components/molecules/state-views';
import { BinderGrid } from '@/components/organisms/binder-grid';
import { CardFilters, type CardFilterValues } from '@/components/organisms/card-filters';
import { CardGallery } from '@/components/organisms/card-gallery';
import { CardQuickView } from '@/components/organisms/card-quick-view';
import { CardsTable } from '@/components/organisms/cards-table';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useRefreshSet } from '@/features/catalog/hooks/use-refresh-set';
import { CardView, useViewPreference } from '@/features/preferences/view-preference';
import { useSet } from '../hooks/use-set';
import { useSetCards } from '../hooks/use-set-cards';
import { useTrackSet } from '../hooks/use-track-set';

const route = getRouteApi('/_authed/sets/$setId/');

export function SetPage() {
  const { setId } = route.useParams();
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const [preferredView, setPreferredView] = useViewPreference();
  const [quickViewId, setQuickViewId] = useState<string | null>(null);

  const view = search.view ?? preferredView;
  const filters: CardFilterValues = {
    ownership: search.ownership ?? 'all',
    rarity: search.rarity,
    q: search.q,
    sort: search.sort ?? 'code',
  };

  const set = useSet(setId);
  const cards = useSetCards(setId, filters);
  const track = useTrackSet(setId);
  const refresh = useRefreshSet(setId);

  const updateFilters = useCallback(
    (next: Partial<CardFilterValues>) => {
      void navigate({
        search: (prev) => {
          const merged = { ...prev, ...next };
          // Keep defaults out of the URL so shared links stay short.
          return {
            ...merged,
            ownership: merged.ownership === 'all' ? undefined : merged.ownership,
            sort: merged.sort === 'code' ? undefined : merged.sort,
          };
        },
        replace: true,
      });
    },
    [navigate],
  );

  const changeView = (value: string) => {
    const parsed = CardView.safeParse(value);
    if (!parsed.success) return; // Radix sends "" when the active item is clicked again.
    setPreferredView(parsed.data);
    void navigate({ search: (prev) => ({ ...prev, view: parsed.data }), replace: true });
  };

  if (set.isError) {
    return <ErrorState error={set.error} onRetry={() => void set.refetch()} />;
  }

  return (
    <>
      <PageHeader
        breadcrumb={
          <Link to="/collections" className="hover:underline">
            Collections
          </Link>
        }
        title={set.data?.set.name ?? 'Loading set…'}
        description={
          set.data
            ? `${set.data.set.code}${set.data.set.releaseYear ? ` · ${set.data.set.releaseYear}` : ''}`
            : undefined
        }
        actions={
          <>
            {set.data && (
              <Button
                variant={set.data.tracked ? 'secondary' : 'default'}
                onClick={() => track.mutate(!set.data.tracked)}
                disabled={track.isPending}
                aria-pressed={set.data.tracked}
              >
                {set.data.tracked ? <BookmarkCheckIcon /> : <BookmarkPlusIcon />}
                {set.data.tracked ? 'Tracking' : 'Track this set'}
              </Button>
            )}
            <ToggleGroup
              type="single"
              value={view}
              onValueChange={changeView}
              aria-label="Card view"
            >
              <ToggleGroupItem value="grid" aria-label="Grid view">
                <Grid3x3Icon /> <span className="hidden sm:inline">Grid</span>
              </ToggleGroupItem>
              <ToggleGroupItem value="table" aria-label="Table view">
                <TableIcon /> <span className="hidden sm:inline">Table</span>
              </ToggleGroupItem>
              <ToggleGroupItem value="binder" aria-label="Binder view">
                <GalleryVerticalIcon /> <span className="hidden sm:inline">Binder</span>
              </ToggleGroupItem>
            </ToggleGroup>
          </>
        }
      />

      {track.isError && (
        <p role="alert" className="text-sm text-destructive">
          Could not update tracking. Please try again.
        </p>
      )}
      {set.data && (
        <SetListNotice
          set={set.data.set}
          action={
            set.data.set.source === 'ygoprodeck' && !set.data.set.listComplete ? (
              <SetRefreshControl
                job={refresh.job}
                starting={refresh.starting}
                startFailed={refresh.startFailed}
                onStart={refresh.start}
              />
            ) : undefined
          }
        />
      )}

      {set.data ? (
        <ProgressBar
          completion={set.data.completion}
          label={`${set.data.set.name} completion`}
          className="max-w-md"
        />
      ) : (
        <Skeleton className="h-8 w-full max-w-md" />
      )}

      <CardFilters values={filters} rarities={set.data?.rarities ?? []} onChange={updateFilters} />

      <div aria-busy={cards.isFetching} aria-live="polite" className="sr-only">
        {cards.data ? `${cards.data.total} cards shown` : ''}
      </div>

      {cards.isPending ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {Array.from({ length: 10 }, (_, i) => (
            <Skeleton key={i} className="aspect-[59/86] w-full" />
          ))}
        </div>
      ) : cards.isError ? (
        <ErrorState error={cards.error} onRetry={() => void cards.refetch()} />
      ) : cards.data.items.length === 0 ? (
        <EmptyState
          title="No cards match these filters"
          description="Try clearing the search or filters."
        />
      ) : (
        <div className={cards.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}>
          {view === 'table' ? (
            <CardsTable entries={cards.data.items} onOpen={setQuickViewId} />
          ) : view === 'binder' ? (
            <BinderGrid entries={cards.data.items} onOpen={setQuickViewId} />
          ) : (
            <CardGallery entries={cards.data.items} onOpen={setQuickViewId} />
          )}
        </div>
      )}

      <CardQuickView setId={setId} printingId={quickViewId} onClose={() => setQuickViewId(null)} />
    </>
  );
}
