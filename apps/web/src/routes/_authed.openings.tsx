import { createFileRoute } from '@tanstack/react-router';
import { PlaceholderPage } from '@/components/templates/placeholder-page';

export const Route = createFileRoute('/_authed/openings')({
  component: () => (
    <PlaceholderPage
      title="Pack journal"
      description="Log each opened pack with its cost and the cards it contained."
    />
  ),
});
