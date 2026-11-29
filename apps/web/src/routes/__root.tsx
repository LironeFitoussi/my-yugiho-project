import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext, Outlet } from '@tanstack/react-router';
import { NotFound } from '@/components/molecules/not-found';
import type { AuthClient } from '@/lib/auth/types';

export type RouterContext = { queryClient: QueryClient; auth: AuthClient };

export const Route = createRootRouteWithContext<RouterContext>()({
  component: Outlet,
  notFoundComponent: () => (
    <main className="mx-auto max-w-xl p-6">
      <NotFound />
    </main>
  ),
});
