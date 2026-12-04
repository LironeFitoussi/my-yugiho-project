import { createFileRoute } from '@tanstack/react-router';
import { OpeningPage } from '@/features/journal/pages/opening-page';

export const Route = createFileRoute('/_authed/openings/$openingId')({
  component: function OpeningRoute() {
    const { openingId } = Route.useParams();
    return <OpeningPage openingId={openingId} />;
  },
});
