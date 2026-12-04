import { createFileRoute } from '@tanstack/react-router';
import { PlaceholderPage } from '@/components/templates/placeholder-page';

export const Route = createFileRoute('/_authed/valuation')({
  component: () => (
    <PlaceholderPage
      title="Valuation"
      description="Compare what you paid with known market prices over time."
    />
  ),
});
