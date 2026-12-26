// "Yenilesem mi?" — at a deposit's maturity, what the same money would have done over the last
// 1, 3 and 12 months: rolled over at the same terms, held in dollars, or held in gold, all
// measured against the same inflation. It describes the past; it never recommends.

import { daysBetween, inflationFor, type CpiIndex } from './cpi';
import { defaultWithholding, isTlDeposit, netAnnualRate } from './deposit';
import type { Feed } from './feed-types';
import { addMonths, monthEnd } from './series';
import type { Holding, Settings } from './types';

export const RENEW_WINDOWS = [1, 3, 12] as const;
export type RenewWindow = (typeof RENEW_WINDOWS)[number];

export type RenewOption = { key: 'deposit' | 'usd' | 'gold'; label: string; nominal: number; real: number };

export type RenewResult = {
  /** month-ends the window runs between, 'YYYY-MM-DD' */
  from: string;
  to: string;
  /** price level change over the window, ratio */
  inflation: number;
  options: RenewOption[];
};

type Series = { month: string; value: number }[];

/** Value for `month`, or the latest earlier one. */
export function valueAt(series: Series, month: string): number | undefined {
  let found: number | undefined;
  for (const p of series) {
    if (p.month <= month) found = p.value;
    else break;
  }
  return found;
}

/** The next rollover on or after `today`, for a deposit with a term. */
export function nextMaturity(h: Holding, today: string): string | undefined {
  if (h.kind !== 'deposit' || !h.termDays) return undefined;
  const elapsed = Math.max(0, daysBetween(h.buyDate, today));
  const periods = Math.ceil(elapsed / h.termDays) || 1;
  const d = new Date(`${h.buyDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + periods * h.termDays);
  // A damaged date or an absurd term must not crash the screens that show maturities.
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString().slice(0, 10);
}

/**
 * The window ends at the last published CPI month and is measured month-end to month-end for the
 * deposit, dollar, gold and inflation alike, so a gain is never set against a shorter stretch of
 * price rises (or, right before a CPI release, against none at all).
 */
export function renewComparison(
  h: Holding,
  months: RenewWindow,
  markets: Feed['markets'],
  settings: Settings,
  index: CpiIndex,
): RenewResult | undefined {
  if (!isTlDeposit(h) || h.grossRate === undefined) return undefined;
  const endMonth = index.last;
  const startMonth = addMonths(endMonth, -months);
  const from = monthEnd(startMonth);
  const to = monthEnd(endMonth);
  const inflation = inflationFor(settings, index, from, to).factor;
  const real = (growth: number) => growth / inflation - 1;

  const term = Math.max(1, h.termDays ?? 32);
  const net = netAnnualRate(h.grossRate, h.withholding ?? defaultWithholding(term));
  const depositGrowth = Math.pow(1 + (net / 100) * (term / 365), daysBetween(from, to) / term);
  const options: RenewOption[] = [
    { key: 'deposit', label: 'Aynı koşullarla yenileseydin', nominal: depositGrowth - 1, real: real(depositGrowth) },
  ];

  // Both ends must be in the data: an earlier month standing in would show a false "no change".
  const at = (series: Series | undefined, month: string) => series?.find((p) => p.month === month)?.value;
  const usdThen = at(markets?.usdTry, startMonth);
  const usdNow = at(markets?.usdTry, endMonth);
  if (usdThen && usdNow) {
    const g = usdNow / usdThen;
    options.push({ key: 'usd', label: 'Dolarda tutsaydın', nominal: g - 1, real: real(g) });
    const ozThen = at(markets?.goldUsdOz, startMonth);
    const ozNow = at(markets?.goldUsdOz, endMonth);
    if (ozThen && ozNow) {
      const gold = (ozNow / ozThen) * g;
      options.push({ key: 'gold', label: 'Gram altında tutsaydın', nominal: gold - 1, real: real(gold) });
    }
  }

  return { from, to, inflation: inflation - 1, options };
}
