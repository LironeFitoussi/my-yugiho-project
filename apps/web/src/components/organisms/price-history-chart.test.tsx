import { fireEvent, render, screen } from '@testing-library/react';
import type { PriceHistory } from '@ygo/shared';
import { describe, expect, it } from 'vitest';
import { niceRange } from '@/lib/chart-scale';
import { PriceHistoryChart } from './price-history-chart';

const history = (points: PriceHistory['points']): PriceHistory => ({
  printingId: 'lob-001-ultra_rare-en',
  source: 'YGOPRODeck',
  currency: 'USD',
  points,
});

describe('PriceHistoryChart', () => {
  it('draws nothing without prices', () => {
    const { container } = render(<PriceHistoryChart history={history([])} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('says it in words when there is only one price', () => {
    render(
      <PriceHistoryChart
        history={history([
          {
            amountMinor: 6215,
            observedAt: '2026-12-01T04:00:00Z',
            confirmedAt: '2026-12-04T04:00:00Z',
          },
        ])}
      />,
    );
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText(/Unchanged at \$62\.15 since Dec 1, 2026/)).toBeInTheDocument();
  });

  it('charts several prices, with a value per point for keyboard and a table view', () => {
    render(
      <PriceHistoryChart
        history={history([
          {
            amountMinor: 6215,
            observedAt: '2026-12-01T04:00:00Z',
            confirmedAt: '2026-12-03T04:00:00Z',
          },
          {
            amountMinor: 7000,
            observedAt: '2026-12-05T04:00:00Z',
            confirmedAt: '2026-12-09T04:00:00Z',
          },
        ])}
      />,
    );
    expect(screen.getByRole('img')).toBeInTheDocument();
    const point = screen.getByLabelText('$70.00 from Dec 5, 2026');
    fireEvent.focus(point);
    expect(screen.getByRole('status')).toHaveTextContent('$70.00 first seen Dec 5, 2026');
    expect(screen.getAllByRole('row')).toHaveLength(3);
  });
});

describe('niceRange', () => {
  it('pads to round values and never goes below zero', () => {
    const [lo, hi] = niceRange(6215, 7000);
    expect(lo).toBeLessThan(6215);
    expect(hi).toBeGreaterThan(7000);
    expect(lo).toBeGreaterThanOrEqual(0);
    const [flatLo, flatHi] = niceRange(5, 5);
    expect(flatLo).toBeGreaterThanOrEqual(0);
    expect(flatLo).toBeLessThanOrEqual(5);
    expect(flatHi).toBeGreaterThan(5);
  });
});
