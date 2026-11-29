import { createFileRoute } from '@tanstack/react-router';
import { PlaceholderPage } from '@/components/templates/placeholder-page';

export const Route = createFileRoute('/_authed/scan')({
  component: () => (
    <PlaceholderPage
      title="Scan"
      description="Photograph up to nine cards, review the matches and confirm them into your collection."
    />
  ),
});
