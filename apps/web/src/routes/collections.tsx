import { createFileRoute } from '@tanstack/react-router';
import { CollectionsPage } from '@/features/collection/pages/collections-page';

export const Route = createFileRoute('/collections')({
  component: CollectionsPage,
});
