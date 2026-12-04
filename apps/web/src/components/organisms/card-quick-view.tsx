import { Link } from '@tanstack/react-router';
import { ArrowRightIcon } from 'lucide-react';
import { ErrorState } from '@/components/molecules/state-views';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { useCardDetail } from '@/features/catalog/hooks/use-card-detail';
import { CardDetailsContent } from './card-details-content';

export function CardQuickView({
  setId,
  printingId,
  onClose,
}: {
  setId: string;
  printingId: string | null;
  onClose: () => void;
}) {
  const detail = useCardDetail(printingId);

  return (
    <Sheet open={printingId !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent aria-describedby={undefined}>
        <SheetTitle className="pr-8 text-lg font-semibold">
          {detail.data?.card.name ?? 'Loading card…'}
        </SheetTitle>
        {detail.isPending ? (
          <div className="flex flex-col gap-4" aria-busy="true">
            <Skeleton className="mx-auto aspect-[59/86] w-56" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : detail.isError ? (
          <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />
        ) : (
          <>
            <SheetDescription className="sr-only">Card details</SheetDescription>
            <CardDetailsContent detail={detail.data} variant="quick" />
            {printingId && (
              <Button asChild variant="outline" className="mt-auto">
                <Link to="/sets/$setId/cards/$printingId" params={{ setId, printingId }}>
                  Open full card page
                  <ArrowRightIcon />
                </Link>
              </Button>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
