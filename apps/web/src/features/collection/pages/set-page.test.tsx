import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp, requests } from '@/test/render-app';

describe('Set page', () => {
  it('keeps filters in the URL when switching between grid, table and binder', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/sets/mrd?ownership=missing');
    await screen.findByRole('button', { name: /Summoned Skull/ });
    expect(requests.map((r) => r.url)).toContain('/sets/mrd/cards?ownership=missing&sort=code');

    await user.click(screen.getByRole('radio', { name: 'Table view' }));
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(router.state.location.search).toEqual({ ownership: 'missing', view: 'table' });
    expect(screen.getByLabelText('Show')).toHaveValue('missing');

    await user.click(screen.getByRole('radio', { name: 'Binder view' }));
    expect(await screen.findByText('Page 1 of 1')).toBeInTheDocument();
    expect(router.state.location.search).toEqual({ ownership: 'missing', view: 'binder' });
  });

  it('saves the chosen view to the profile and keeps a local copy', async () => {
    const user = userEvent.setup();
    renderApp('/sets/mrd');
    await screen.findByRole('button', { name: /Summoned Skull/ });
    await user.click(screen.getByRole('radio', { name: 'Table view' }));
    expect(localStorage.getItem('ygo.preferences.cardView')).toBe('table');
    await waitFor(() =>
      expect(requests).toContainEqual(
        expect.objectContaining({ method: 'PATCH', url: '/me/preferences' }),
      ),
    );
  });

  it('stops tracking the set from its header', async () => {
    const user = userEvent.setup();
    renderApp('/sets/mrd');
    const button = await screen.findByRole('button', { name: 'Tracking' });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    await user.click(button);
    expect(await screen.findByRole('button', { name: 'Track this set' })).toBeInTheDocument();
    expect(requests).toContainEqual(
      expect.objectContaining({ method: 'DELETE', url: '/me/tracked-sets/mrd' }),
    );
  });

  it('marks missing cards in words, not only colour', async () => {
    renderApp('/sets/mrd');
    const tile = await screen.findByRole('button', { name: /Harpie Lady.*missing/ });
    expect(within(tile).getByText('Missing')).toBeInTheDocument();
  });

  it('opens the quick view from the keyboard and closes it with Escape', async () => {
    const user = userEvent.setup();
    renderApp('/sets/mrd');
    const tile = await screen.findByRole('button', { name: /Summoned Skull/ });
    tile.focus();
    await user.keyboard('{Enter}');

    const dialog = await screen.findByRole('dialog');
    expect(
      await within(dialog).findByText('No price data for this printing yet.'),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: /Open full card page/ })).toHaveAttribute(
      'href',
      '/sets/mrd/cards/p-MRD-003',
    );

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(tile).toHaveFocus());
  });

  it('shows a retryable error when the set does not exist', async () => {
    renderApp('/sets/unknown');
    expect(await screen.findByRole('alert')).toHaveTextContent('Not found');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
