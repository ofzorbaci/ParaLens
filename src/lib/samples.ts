import { policyRateOn } from './compare';
import type { Feed } from './feed-types';
import { goldPureGrams, gramGoldTry } from './gold';
import { valueAt } from './renew';
import type { Holding } from './types';

function monthsAgo(today: string, months: number): string {
  const [y, m, d] = today.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1 - months, Math.min(d, 28)));
  return date.toISOString().slice(0, 10);
}

/**
 * A small, clearly labelled example portfolio so a new user sees a full screen at once. Its
 * purchase prices are the feed's real ones for those months, so the example result is true too.
 */
export function samplePortfolio(today: string, id: () => string, feed: Pick<Feed, 'markets' | 'policyRate'>): Holding[] {
  const usdOn = (date: string) => (feed.markets && valueAt(feed.markets.usdTry, date.slice(0, 7))) ?? 40.6;
  const goldDate = monthsAgo(today, 9);
  const ounce = (feed.markets && valueAt(feed.markets.goldUsdOz, goldDate.slice(0, 7))) ?? 4700;
  const round = (n: number) => Math.round(n * 100) / 100;
  return [
    {
      id: id(),
      kind: 'deposit',
      name: 'Örnek mevduat',
      buyDate: monthsAgo(today, 12),
      quantity: 1,
      unitCost: 100_000,
      grossRate: policyRateOn(feed.policyRate.history, monthsAgo(today, 12)),
      termDays: 32,
      sample: true,
    },
    { id: id(), kind: 'usd', name: 'Örnek dolar', buyDate: monthsAgo(today, 18), quantity: 1_000, unitCost: round(usdOn(monthsAgo(today, 18))), sample: true },
    {
      id: id(),
      kind: 'gold',
      goldType: 'ceyrek',
      name: 'Örnek çeyrek altın',
      buyDate: goldDate,
      quantity: 4,
      unitCost: round(gramGoldTry(ounce, usdOn(goldDate)) * goldPureGrams('ceyrek')),
      sample: true,
    },
  ];
}

/** Start dates offered by the quick-start card. */
export const QUICK_PERIODS = [
  { months: 3, label: '3 ay' },
  { months: 6, label: '6 ay' },
  { months: 12, label: '1 yıl' },
  { months: 24, label: '2 yıl' },
] as const;

export function quickStartDate(today: string, months: number): string {
  return monthsAgo(today, months);
}
