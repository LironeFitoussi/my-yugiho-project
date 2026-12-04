import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { queryKeys } from '@/lib/api/query-keys';
import { safeRedirect } from '@/lib/auth/redirect';
import { renderApp, requests } from '@/test/render-app';

describe('authentication in the web app', () => {
  it('sends a signed-out deep link to /login and keeps where it was going', async () => {
    const { router } = renderApp('/sets/mrd?view=table', { session: null });
    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.search).toEqual({ redirect: '/sets/mrd?view=table' });
    expect(requests).toHaveLength(0);
  });

  it('starts Google sign-in with the callback URL', async () => {
    const user = userEvent.setup();
    const { auth } = renderApp('/login', { session: null });
    await user.click(await screen.findByRole('button', { name: 'Continue with Google' }));
    expect(auth.signInWithGoogle).toHaveBeenCalledWith(`${window.location.origin}/auth/callback`);
  });

  it('sends the bearer token with every API request', async () => {
    renderApp('/collections');
    await screen.findByText('10 of 120 · 8.33%');
    expect(requests.length).toBeGreaterThan(0);
    expect(requests.every((r) => r.auth === 'Bearer test-token')).toBe(true);
  });

  it('clears private cached data on sign-out', async () => {
    const user = userEvent.setup();
    const { queryClient, router } = renderApp('/collections');
    await screen.findByText('10 of 120 · 8.33%');
    expect(queryClient.getQueryData(queryKeys.me.trackedSets())).toBeDefined();

    await router.navigate({ to: '/settings' });
    await user.click(await screen.findByRole('button', { name: 'Sign out' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(queryClient.getQueriesData({ queryKey: queryKeys.me.all })).toEqual([]);
  });

  it('only allows same-app paths as the post-login destination', () => {
    expect(safeRedirect('/sets/mrd?view=table')).toBe('/sets/mrd?view=table');
    expect(safeRedirect('https://evil.example')).toBe('/collections');
    expect(safeRedirect('//evil.example')).toBe('/collections');
    expect(safeRedirect('/\\evil.example')).toBe('/collections');
    expect(safeRedirect(undefined)).toBe('/collections');
  });
});
