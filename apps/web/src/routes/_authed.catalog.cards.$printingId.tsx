import { createFileRoute } from '@tanstack/react-router';
import { CardPage } from '@/features/catalog/pages/card-page';

export const Route = createFileRoute('/_authed/catalog/cards/$printingId')({
  component: function CatalogCardRoute() {
    const { printingId } = Route.useParams();
    return <CardPage printingId={printingId} />;
  },
});
