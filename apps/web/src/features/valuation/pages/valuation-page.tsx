import { Link } from '@tanstack/react-router';
import { InfoIcon } from 'lucide-react';
import { MetricCard } from '@/components/molecules/metric-card';
import { PageHeader } from '@/components/molecules/page-header';
import { EmptyState, ErrorState } from '@/components/molecules/state-views';
import { SetValuationTable, TopPrintingsTable } from '@/components/organisms/valuation-tables';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDate, formatMoney } from '@/lib/format';
import { useValuation } from '../hooks/use-valuation';

export function ValuationPage() {
  const valuation = useValuation();

  return (
    <>
      <PageHeader
        title="Valuation"
        description="Known market value of your collection. Prices are per exact printing (YGOPRODeck, USD) and are not adjusted for edition or condition."
      />
      {valuation.isPending ? (
        <div className="grid gap-3 sm:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : valuation.isError ? (
        <ErrorState error={valuation.error} onRetry={() => void valuation.refetch()} />
      ) : valuation.data.copies.total === 0 ? (
        <EmptyState
          title="No cards to value yet"
          description="Add copies from a card page to see what your collection is worth."
          action={
            <Button asChild>
              <Link to="/catalog">Browse the catalog</Link>
            </Button>
          }
        />
      ) : (
        <Summary data={valuation.data} />
      )}
    </>
  );
}

function Summary({ data }: { data: NonNullable<ReturnType<typeof useValuation>['data']> }) {
  const unpricedCopies = data.copies.total - data.copies.priced;
  const unpricedPrintings = data.printings.total - data.printings.priced;
  return (
    <>
      <dl className="grid gap-3 sm:grid-cols-3">
        <MetricCard
          label="Known market value"
          value={
            data.copies.priced === 0
              ? 'No price data'
              : formatMoney(data.knownValueMinor, data.currency)
          }
          detail={unpricedCopies > 0 ? 'Copies without a price are not included' : undefined}
        />
        <MetricCard
          label="Copies with a price"
          value={`${data.copies.priced.toLocaleString()} of ${data.copies.total.toLocaleString()}`}
          detail={`${data.printings.priced} of ${data.printings.total} printings`}
        />
        <MetricCard
          label="Prices as of"
          value={data.pricesAsOf ? formatDate(data.pricesAsOf) : '—'}
          detail="Last time the source confirmed them"
        />
      </dl>

      {unpricedCopies > 0 && (
        <div className="flex items-start gap-2 rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
          <InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>
            {unpricedCopies.toLocaleString()} {unpricedCopies === 1 ? 'copy' : 'copies'} (
            {unpricedPrintings} {unpricedPrintings === 1 ? 'printing' : 'printings'}) have no known
            price for their exact printing. They count as unknown, not as zero.
          </p>
        </div>
      )}

      {data.topPrintings.length > 0 && (
        <section aria-labelledby="top-heading" className="flex flex-col gap-3">
          <h2 id="top-heading" className="text-lg font-semibold">
            Most valuable cards
          </h2>
          <TopPrintingsTable rows={data.topPrintings} currency={data.currency} />
        </section>
      )}

      <section aria-labelledby="sets-heading" className="flex flex-col gap-3">
        <h2 id="sets-heading" className="text-lg font-semibold">
          By set
        </h2>
        <SetValuationTable rows={data.sets} currency={data.currency} />
      </section>
    </>
  );
}
