import { PageHeader } from '@/components/molecules/page-header';
import { EmptyState } from '@/components/molecules/state-views';

/** Stand-in for screens scheduled after phase 1, so every PRD route already resolves. */
export function PlaceholderPage({ title, description }: { title: string; description: string }) {
  return (
    <>
      <PageHeader title={title} />
      <EmptyState title="Coming in a later phase" description={description} />
    </>
  );
}
