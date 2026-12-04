import { getRouteApi } from '@tanstack/react-router';
import type { CatalogPrintingsQuery, CatalogSetsQuery } from '@ygo/shared';
import { GalleryVerticalIcon, Grid3x3Icon, TableIcon } from 'lucide-react';
import { useCallback, useState } from 'react';
import { PageHeader } from '@/components/molecules/page-header';
import { Pagination } from '@/components/molecules/pagination';
import { SearchInput } from '@/components/molecules/search-input';
import { EmptyState, ErrorState } from '@/components/molecules/state-views';
import { BinderGrid } from '@/components/organisms/binder-grid';
import { CardGallery } from '@/components/organisms/card-gallery';
import { CardQuickView } from '@/components/organisms/card-quick-view';
import { CardsTable } from '@/components/organisms/cards-table';
import { CatalogFilters, type CatalogFilterValues } from '@/components/organisms/catalog-filters';
import { CatalogSetList } from '@/components/organisms/catalog-set-list';
import { Skeleton } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { CardView, useViewPreference } from '@/features/preferences/view-preference';
import type { CatalogSearch } from '@/routes/_authed.catalog.index';
import { useCatalogPrintings } from '../hooks/use-catalog-printings';
import { useCatalogSets } from '../hooks/use-catalog-sets';

const route = getRouteApi('/_authed/catalog/');
const CARDS_PAGE_SIZE = 30;
const SETS_PAGE_SIZE = 25;

export function CatalogPage() {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const [preferredView, setPreferredView] = useViewPreference();
  const [quickView, setQuickView] = useState<{ printingId: string; setId: string } | null>(null);

  const tab = search.tab ?? 'cards';
  const page = search.page ?? 1;
  const view = search.view ?? preferredView;
  const filters: CatalogFilterValues = {
    kind: search.kind,
    rarity: search.rarity,
    ownership: search.ownership ?? 'all',
  };

  const setsQuery: CatalogSetsQuery = {
    q: search.q,
    sort: 'release',
    page,
    pageSize: SETS_PAGE_SIZE,
  };
  const printingsQuery: CatalogPrintingsQuery = {
    q: search.q,
    ...filters,
    page,
    pageSize: CARDS_PAGE_SIZE,
  };
  const sets = useCatalogSets(setsQuery, tab === 'sets');
  const printings = useCatalogPrintings(printingsQuery, tab === 'cards');

  /** Any change other than paging starts again from page 1. Defaults stay out of the URL. */
  const update = useCallback(
    (next: Partial<CatalogSearch>) => {
      void navigate({
        search: (prev) => {
          const merged = { ...prev, page: undefined, ...next };
          return {
            ...merged,
            tab: merged.tab === 'cards' ? undefined : merged.tab,
            ownership: merged.ownership === 'all' ? undefined : merged.ownership,
            page: merged.page === 1 ? undefined : merged.page,
          };
        },
        replace: next.page === undefined,
      });
    },
    [navigate],
  );
  const onSearch = useCallback((q: string | undefined) => update({ q }), [update]);

  const changeView = (value: string) => {
    const parsed = CardView.safeParse(value);
    if (!parsed.success) return;
    setPreferredView(parsed.data);
    void navigate({ search: (prev) => ({ ...prev, view: parsed.data }), replace: true });
  };

  return (
    <>
      <PageHeader
        title="Catalog"
        description="The shared card catalog. Search by card name, set code or passcode, or open a set to track it."
        actions={
          <ToggleGroup
            type="single"
            value={tab}
            onValueChange={(value) => value && update({ tab: value as 'cards' | 'sets' })}
            aria-label="Browse"
          >
            <ToggleGroupItem value="cards">Cards</ToggleGroupItem>
            <ToggleGroupItem value="sets">Sets</ToggleGroupItem>
          </ToggleGroup>
        }
      />

      <div className="flex flex-wrap items-end gap-3" role="search" aria-label="Search the catalog">
        <SearchInput
          label="Search"
          value={search.q}
          onChange={onSearch}
          placeholder={tab === 'sets' ? 'Set name or code' : 'Card name, set code or passcode'}
        />
        {tab === 'cards' && (
          <ToggleGroup type="single" value={view} onValueChange={changeView} aria-label="Card view">
            <ToggleGroupItem value="grid" aria-label="Grid view">
              <Grid3x3Icon />
            </ToggleGroupItem>
            <ToggleGroupItem value="table" aria-label="Table view">
              <TableIcon />
            </ToggleGroupItem>
            <ToggleGroupItem value="binder" aria-label="Binder view">
              <GalleryVerticalIcon />
            </ToggleGroupItem>
          </ToggleGroup>
        )}
      </div>

      {tab === 'cards' ? (
        <>
          <CatalogFilters values={filters} onChange={update} />
          <div aria-busy={printings.isFetching} aria-live="polite" className="sr-only">
            {printings.data ? `${printings.data.total} printings found` : ''}
          </div>
          {printings.isPending ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {Array.from({ length: 10 }, (_, i) => (
                <Skeleton key={i} className="aspect-[59/86] w-full" />
              ))}
            </div>
          ) : printings.isError ? (
            <ErrorState error={printings.error} onRetry={() => void printings.refetch()} />
          ) : printings.data.items.length === 0 ? (
            <EmptyState
              title="No cards match"
              description="Try another name, a set code such as LOB-001, or clear the filters."
            />
          ) : (
            <>
              <p className="text-sm text-muted-foreground tabular-nums">
                {printings.data.total.toLocaleString()} printings
              </p>
              <div
                className={
                  printings.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined
                }
              >
                {view === 'table' ? (
                  <CardsTable entries={printings.data.items} onOpen={openPrinting} />
                ) : view === 'binder' ? (
                  <BinderGrid entries={printings.data.items} onOpen={openPrinting} />
                ) : (
                  <CardGallery entries={printings.data.items} onOpen={openPrinting} />
                )}
              </div>
              <Pagination
                page={page}
                pageSize={CARDS_PAGE_SIZE}
                total={printings.data.total}
                onPageChange={(p) => update({ page: p })}
              />
            </>
          )}
        </>
      ) : sets.isPending ? (
        <Skeleton className="h-96 w-full" />
      ) : sets.isError ? (
        <ErrorState error={sets.error} onRetry={() => void sets.refetch()} />
      ) : sets.data.items.length === 0 ? (
        <EmptyState title="No sets match" description="Try another name or set code." />
      ) : (
        <>
          <p className="text-sm text-muted-foreground tabular-nums">
            {sets.data.total.toLocaleString()} sets, newest first
          </p>
          <div className={sets.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}>
            <CatalogSetList sets={sets.data.items} />
          </div>
          <Pagination
            page={page}
            pageSize={SETS_PAGE_SIZE}
            total={sets.data.total}
            onPageChange={(p) => update({ page: p })}
          />
        </>
      )}

      <CardQuickView
        setId={quickView?.setId ?? ''}
        printingId={quickView?.printingId ?? null}
        onClose={() => setQuickView(null)}
      />
    </>
  );

  function openPrinting(printingId: string) {
    const entry = printings.data?.items.find((e) => e.printing.id === printingId);
    if (entry) setQuickView({ printingId, setId: entry.printing.setId });
  }
}
