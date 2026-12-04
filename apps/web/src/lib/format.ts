import type { CardsValue } from '@ygo/shared';

/** Formats integer minor units (cents) in their own currency. Never converts. */
export function formatMoney(amountMinor: number, currency: string): string {
  return new Intl.NumberFormat('en', { style: 'currency', currency }).format(amountMinor / 100);
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/** A calendar date ("2026-12-01"), shown as that same day in every time zone. */
export function formatDay(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('en', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

/** Today as YYYY-MM-DD in the viewer's time zone (default for date inputs). */
export function todayIso(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/** Known value of listed cards, saying how many had a price; never a made-up total. */
export function valueText(value: CardsValue): string {
  if (value.listedCards === 0) return 'No cards listed';
  if (value.pricedCards === 0) return 'No price data';
  const amount = formatMoney(value.knownValue.amountMinor, value.knownValue.currency);
  return value.pricedCards === value.listedCards
    ? amount
    : `${amount} (${value.pricedCards} of ${value.listedCards} cards priced)`;
}
