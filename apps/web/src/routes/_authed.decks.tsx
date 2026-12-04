import { createFileRoute } from '@tanstack/react-router';
import { PlaceholderPage } from '@/components/templates/placeholder-page';

export const Route = createFileRoute('/_authed/decks')({
  component: () => (
    <PlaceholderPage
      title="Decks"
      description="Build decks from your own cards, with rule checks per format."
    />
  ),
});
