import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { EmptyState } from './state-views';

export function NotFound() {
  return (
    <EmptyState
      title="Page not found"
      description="The address may be mistyped, or the item no longer exists."
      action={
        <Button asChild variant="outline">
          <Link to="/collections">Back to collections</Link>
        </Button>
      }
    />
  );
}
