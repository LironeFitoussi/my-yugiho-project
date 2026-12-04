import { Link } from '@tanstack/react-router';
import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/molecules/page-header';
import { EmptyState, ErrorState } from '@/components/molecules/state-views';
import { OpeningsTable, PurchasesTable } from '@/components/organisms/journal-tables';
import { PurchaseForm } from '@/components/organisms/purchase-form';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useCreatePurchase, useOpenings, usePurchases } from '../hooks/use-journal';

export function OpeningsPage() {
  const openings = useOpenings();
  const purchases = usePurchases();
  const createPurchase = useCreatePurchase();
  const [addingPurchase, setAddingPurchase] = useState(false);

  return (
    <>
      <PageHeader
        title="Pack journal"
        description="Every pack you open: what it cost, what came out and what that is worth."
        actions={
          <Button asChild>
            <Link to="/openings/new">
              <PlusIcon /> Record a pack
            </Link>
          </Button>
        }
      />

      <section aria-labelledby="openings-heading" className="flex flex-col gap-3">
        <h2 id="openings-heading" className="text-lg font-semibold">
          Openings
        </h2>
        {openings.isPending ? (
          <Skeleton className="h-40 w-full" />
        ) : openings.isError ? (
          <ErrorState error={openings.error} onRetry={() => void openings.refetch()} />
        ) : openings.data.length === 0 ? (
          <EmptyState
            title="No packs recorded yet"
            description="Record a pack when you open it; its cards are added to your collection."
          />
        ) : (
          <OpeningsTable openings={openings.data} />
        )}
      </section>

      <section aria-labelledby="purchases-heading" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="purchases-heading" className="text-lg font-semibold">
            Purchases
          </h2>
          {!addingPurchase && (
            <Button variant="outline" size="sm" onClick={() => setAddingPurchase(true)}>
              <PlusIcon /> Add a purchase
            </Button>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          A box or pack you bought. Buying adds no cards; record each pack as you open it and its
          share of the price is filled in.
        </p>
        {addingPurchase && (
          <PurchaseForm
            pending={createPurchase.isPending}
            error={createPurchase.isError ? createPurchase.error.message : null}
            onCancel={() => setAddingPurchase(false)}
            onSubmit={(body) =>
              createPurchase.mutate(body, { onSuccess: () => setAddingPurchase(false) })
            }
          />
        )}
        {purchases.isError ? (
          <ErrorState error={purchases.error} onRetry={() => void purchases.refetch()} />
        ) : purchases.data && purchases.data.length > 0 ? (
          <PurchasesTable purchases={purchases.data} />
        ) : null}
      </section>
    </>
  );
}
