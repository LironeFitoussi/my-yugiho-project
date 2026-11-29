import { screen } from '@testing-library/react';
import { renderApp } from '@/test/render-app';

describe('Collections page', () => {
  it('shows each tracked set with unique-card progress', async () => {
    renderApp('/collections');
    expect(await screen.findByText('Metal Raiders (sample)')).toBeInTheDocument();
    expect(screen.getByText('10 of 120 · 8.33%')).toBeInTheDocument();
    const bar = screen.getByRole('progressbar', { name: 'Metal Raiders (sample) completion' });
    expect(bar).toHaveAttribute('aria-valuenow', '8.33');
  });

  it('links each set to its set page', async () => {
    renderApp('/collections');
    const link = await screen.findByRole('link', { name: /Metal Raiders/ });
    expect(link).toHaveAttribute('href', '/sets/mrd');
  });

  it('redirects / to /collections', async () => {
    const { router } = renderApp('/');
    await screen.findByText('Tracked sets');
    expect(router.state.location.pathname).toBe('/collections');
  });
});
