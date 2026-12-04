import { Link, useNavigate } from '@tanstack/react-router';
import { Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { MetricCard } from '@/components/molecules/metric-card';
import { NotFound } from '@/components/molecules/not-found';
import { PageHeader } from '@/components/molecules/page-header';
import { ErrorState } from '@/components/molecules/state-views';
import { OpeningCardsTable } from '@/components/organisms/journal-tables';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiRequestError } from '@/lib/api/client';
import { formatDay, formatMoney, valueText } from '@/lib/format';
import { useDeleteOpening, useOpening } from '../hooks/use-journal';

export function OpeningPage({ openingId }: { openingId: string }) {
  const opening = useOpening(openingId);
  if (opening.isPending) return <Skeleton className="h-96 w-full" />;
  if (opening.isError) {
    if (opening.error instanceof ApiRequestError && opening.error.isNotFound) return <NotFound />;
    return <ErrorState error={opening.error} onRetry={() => void opening.refetch()} />;
  }
  return <OpeningDetailView detail={opening.data} />;
}

function OpeningDetailView({
  detail,
}: {
  detail: NonNullable<ReturnType<typeof useOpening>['data']>;
}) {
  const navigate = useNavigate();
  const remove = useDeleteOpening(detail);
  const [confirming, setConfirming] = useState(false);
  const listed = detail.cards.reduce((sum, c) => sum + c.quantity, 0);
  // Cost and value are only compared when they share a currency and every card has a price.
  const comparable =
    detail.cost?.currency === 'USD' &&
    detail.valueNow.listedCards === detail.cardCount &&
    detail.valueNow.pricedCards === detail.cardCount;

  return (
    <>
      <PageHeader
        breadcrumb={
          <Link to="/openings" className="hover:underline">
            Pack journal
          </Link>
        }
        title={`${detail.setName} pack`}
        description={`Opened ${formatDay(detail.openedOn)}${
          detail.purchase ? ` · from ${detail.purchase.description}` : ''
        }`}
      />
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Cost"
          value={
            detail.cost ? formatMoney(detail.cost.amountMinor, detail.cost.currency) : 'Unknown'
          }
          detail={detail.purchase ? 'Its share of the purchase price' : undefined}
        />
        <MetricCard
          label="Per card"
          value={
            detail.averageCost
              ? formatMoney(detail.averageCost.amountMinor, detail.averageCost.currency)
              : 'Unknown'
          }
          detail={`${detail.cardCount} cards in the pack; a cost split, not a market price`}
        />
        <MetricCard
          label="Value now"
          value={valueText(detail.valueNow)}
          detail="USD market prices"
        />
        <MetricCard
          label="Value on the day"
          value={valueText(detail.valueAtOpening)}
          detail="Prices known when the pack was opened"
        />
      </dl>
      {comparable && detail.cost && (
        <p className="text-sm">
          Difference now:{' '}
          <span className="font-medium tabular-nums">
            {formatMoney(detail.valueNow.knownValue.amountMinor - detail.cost.amountMinor, 'USD')}
          </span>
        </p>
      )}
      {detail.note && <p className="text-sm whitespace-pre-line">{detail.note}</p>}

      <section aria-labelledby="cards-heading" className="flex flex-col gap-3">
        <h2 id="cards-heading" className="text-lg font-semibold">
          Cards
        </h2>
        {detail.cards.length === 0 ? (
          <p className="text-sm text-muted-foreground">No cards were listed for this pack.</p>
        ) : (
          <>
            {listed < detail.cardCount && (
              <p className="text-sm text-muted-foreground">
                {listed} of the {detail.cardCount} cards are listed.
              </p>
            )}
            <OpeningCardsTable cards={detail.cards} />
          </>
        )}
      </section>

      <div className="flex flex-col gap-2 border-t pt-4">
        {confirming ? (
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Confirm removal"
          >
            <p className="text-sm">
              Remove this opening and the {listed} {listed === 1 ? 'copy' : 'copies'} it added to
              your collection?
            </p>
            <Button
              variant="outline"
              className="text-destructive"
              disabled={remove.isPending}
              onClick={() =>
                remove.mutate(undefined, { onSuccess: () => void navigate({ to: '/openings' }) })
              }
            >
              Remove
            </Button>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              Keep it
            </Button>
          </div>
        ) : (
          <Button variant="ghost" className="self-start" onClick={() => setConfirming(true)}>
            <Trash2Icon /> Remove this opening
          </Button>
        )}
        {remove.isError && (
          <p role="alert" className="text-sm text-destructive">
            {remove.error.message}
          </p>
        )}
      </div>
    </>
  );
}
