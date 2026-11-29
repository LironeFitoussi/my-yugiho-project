import { createFileRoute } from '@tanstack/react-router';
import { PlaceholderPage } from '@/components/templates/placeholder-page';

export const Route = createFileRoute('/settings')({
  component: () => (
    <PlaceholderPage
      title="Settings"
      description="Profile, display preferences, privacy, sharing and MCP connections."
    />
  ),
});
