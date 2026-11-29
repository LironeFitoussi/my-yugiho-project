import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router';
import { render } from '@testing-library/react';
import { vi } from 'vitest';
import { createQueryClient } from '@/lib/api/query-client';
import { routeTree } from '@/routeTree.gen';
import { cardDetail, setCards, setDetail, trackedSets } from './fixtures';

/** Every API request the test made, as path + query string. */
export const requests: string[] = [];

function respond(url: URL): Response {
  const body =
    url.pathname === '/me/tracked-sets'
      ? trackedSets
      : url.pathname === '/sets/mrd'
        ? setDetail
        : url.pathname === '/sets/mrd/cards'
          ? setCards
          : url.pathname.startsWith('/printings/')
            ? cardDetail
            : null;
  return body
    ? new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } })
    : new Response(JSON.stringify({ statusCode: 404, message: 'Not found' }), { status: 404 });
}

/** Renders the whole app (real routes, hooks and API client) against a mocked fetch. */
export function renderApp(initialPath: string) {
  requests.length = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: URL | string) => {
      const url = new URL(input.toString());
      requests.push(url.pathname + url.search);
      return respond(url);
    }),
  );
  const queryClient = createQueryClient();
  const router = createRouter({
    routeTree,
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [initialPath] }),
  });
  return {
    router,
    ...render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
  };
}
