import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router';
import { render } from '@testing-library/react';
import { vi } from 'vitest';
import { configureApiAuth } from '@/lib/api/client';
import { createQueryClient } from '@/lib/api/query-client';
import { AuthProvider } from '@/lib/auth/auth-context';
import type { AuthClient, AuthSession } from '@/lib/auth/types';
import { routeTree } from '@/routeTree.gen';
import { cardDetail, profile, setCards, setDetail, trackedSets } from './fixtures';

/** Every API request the test made: method, path + query string and auth header. */
export const requests: Array<{ method: string; url: string; auth: string | null }> = [];

export const TEST_SESSION: AuthSession = {
  accessToken: 'test-token',
  user: { id: profile.userId, email: 'duelist@example.test' },
};

function respond(method: string, url: URL, body: unknown): Response {
  const json = (value: unknown, status = 200) =>
    new Response(JSON.stringify(value), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  const path = url.pathname;
  if (path === '/me' && method === 'GET') return json(profile);
  if (path === '/me/preferences') return json({ ...profile, ...(body as object) });
  if (path === '/me/tracked-sets' && method === 'GET') return json(trackedSets);
  if (path === '/me/tracked-sets' && method === 'POST')
    return json({ ...setDetail, tracked: true });
  if (path.startsWith('/me/tracked-sets/') && method === 'DELETE')
    return new Response(null, { status: 204 });
  if (path === '/sets/mrd') return json(setDetail);
  if (path === '/sets/mrd/cards') return json(setCards);
  if (path.startsWith('/printings/')) return json(cardDetail);
  return json({ statusCode: 404, message: 'Not found' }, 404);
}

/** A controllable in-memory auth client. */
export function fakeAuth(initial: AuthSession | null) {
  let session = initial;
  const listeners = new Set<(s: AuthSession | null) => void>();
  const client: AuthClient = {
    getSession: async () => session,
    onSessionChange: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    signInWithGoogle: vi.fn(async () => {}),
    signOut: vi.fn(async () => {
      session = null;
      for (const l of listeners) l(null);
    }),
  };
  return client;
}

/** Renders the whole app (real routes, hooks and API client) against a mocked fetch. */
export function renderApp(initialPath: string, options: { session?: AuthSession | null } = {}) {
  requests.length = 0;
  const session = options.session === undefined ? TEST_SESSION : options.session;
  const auth = fakeAuth(session);
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: URL | string, init?: RequestInit) => {
      const url = new URL(input.toString());
      const method = init?.method ?? 'GET';
      const headers = (init?.headers ?? {}) as Record<string, string>;
      requests.push({
        method,
        url: url.pathname + url.search,
        auth: headers.Authorization ?? null,
      });
      return respond(method, url, init?.body ? JSON.parse(init.body as string) : undefined);
    }),
  );
  configureApiAuth({
    getAccessToken: async () => (await auth.getSession())?.accessToken ?? null,
    onUnauthorized: () => {},
  });
  const queryClient = createQueryClient();
  const router = createRouter({
    routeTree,
    context: { queryClient, auth },
    history: createMemoryHistory({ initialEntries: [initialPath] }),
  });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider client={auth} initialSession={session}>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return { router, queryClient, auth, ...view };
}
