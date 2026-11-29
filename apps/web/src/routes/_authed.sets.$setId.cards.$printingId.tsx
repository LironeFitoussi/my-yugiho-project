import { createFileRoute } from '@tanstack/react-router';
import { CardPage } from '@/features/catalog/pages/card-page';

export const Route = createFileRoute('/_authed/sets/$setId/cards/$printingId')({
  component: function SetCardRoute() {
    const { setId, printingId } = Route.useParams();
    return <CardPage printingId={printingId} expectedSetId={setId} />;
  },
});
