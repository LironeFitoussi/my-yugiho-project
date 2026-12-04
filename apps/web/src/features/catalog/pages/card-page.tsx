import { Link } from '@tanstack/react-router';
import { PageHeader } from '@/components/molecules/page-header';
import { SetListNotice } from '@/components/molecules/set-list-notice';
import { ErrorState } from '@/components/molecules/state-views';
import { CardDetailsContent } from '@/components/organisms/card-details-content';
import { InventoryEditor } from '@/components/organisms/inventory-editor';
import { PriceHistoryChart } from '@/components/organisms/price-history-chart';
import { Skeleton } from '@/components/ui/skeleton';
import { NotFound } from '@/components/molecules/not-found';
import { ApiRequestError } from '@/lib/api/client';
import { useSetLotQuantity } from '@/features/collection/hooks/use-set-lot-quantity';
import { useCardDetail } from '../hooks/use-card-detail';
import { usePriceHistory } from '../hooks/use-price-history';

/**
 * Full card page for one exact printing. Reached from a set (`/sets/:setId/cards/:printingId`)
 * or from the catalog (`/catalog/cards/:printingId`); both render the same content.
 */
export function CardPage({
  printingId,
  expectedSetId,
}: {
  printingId: string;
  expectedSetId?: string;
}) {
  const detail = useCardDetail(printingId);
  const priceHistory = usePriceHistory(printingId);
  const setLot = useSetLotQuantity(printingId, detail.data?.printing.setId ?? expectedSetId ?? '');

  if (detail.isPending) {
    return (
      <div className="flex flex-col gap-6" aria-busy="true">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-6 md:grid-cols-[20rem_1fr]">
          <Skeleton className="aspect-[59/86] w-full max-w-80" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (detail.isError) {
    if (detail.error instanceof ApiRequestError && detail.error.isNotFound) return <NotFound />;
    return <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />;
  }

  // A set URL must point at a printing from that set; otherwise the link is wrong.
  if (expectedSetId && detail.data.printing.setId !== expectedSetId) return <NotFound />;

  const { card, set } = detail.data;
  return (
    <>
      <PageHeader
        title={card.name}
        breadcrumb={
          expectedSetId ? (
            <span className="flex flex-wrap items-center gap-1.5">
              <Link to="/collections" className="hover:underline">
                Collections
              </Link>
              <span aria-hidden="true">/</span>
              <Link to="/sets/$setId" params={{ setId: set.id }} className="hover:underline">
                {set.name}
              </Link>
            </span>
          ) : (
            <Link to="/catalog" className="hover:underline">
              Catalog
            </Link>
          )
        }
      />
      {set.source === 'sample' && <SetListNotice set={set} />}
      <CardDetailsContent
        detail={detail.data}
        variant="full"
        priceHistory={
          priceHistory.data ? <PriceHistoryChart history={priceHistory.data} /> : undefined
        }
        inventoryEditor={
          <InventoryEditor
            lots={detail.data.inventory}
            pending={setLot.isPending}
            error={setLot.isError ? 'Could not save your copies. Please try again.' : null}
            onSetQuantity={(edition, condition, quantity) =>
              setLot.mutate({ edition, condition, quantity })
            }
          />
        }
      />
    </>
  );
}
