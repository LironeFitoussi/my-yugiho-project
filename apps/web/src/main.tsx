import { QueryClientProvider } from '@tanstack/react-query';
import { createRouter, RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { configureApiAuth } from './lib/api/client';
import { createQueryClient } from './lib/api/query-client';
import { createAuthClient } from './lib/auth/auth-client';
import { AuthProvider } from './lib/auth/auth-context';
import { routeTree } from './routeTree.gen';
import './index.css';

const queryClient = createQueryClient();
const auth = createAuthClient();

const router = createRouter({
  routeTree,
  context: { queryClient, auth },
  defaultPreload: 'intent',
  scrollRestoration: true,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

configureApiAuth({
  getAccessToken: async () => (await auth.getSession())?.accessToken ?? null,
  // The API rejected the session (expired or revoked): sign out and come back after login.
  onUnauthorized: () => {
    void auth
      .signOut()
      .then(() =>
        router.navigate({ to: '/login', search: { redirect: router.state.location.href } }),
      );
  },
});

const initialSession = await auth.getSession();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider client={auth} initialSession={initialSession}>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
