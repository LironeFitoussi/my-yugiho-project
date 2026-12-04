import { createFileRoute } from '@tanstack/react-router';
import { PlaceholderPage } from '@/components/templates/placeholder-page';

export const Route = createFileRoute('/_authed/catalog/')({
  component: () => (
    <PlaceholderPage
      title="Catalog"
      description="Search the shared catalog by name, set code or card ID, and start tracking a set."
    />
  ),
});
