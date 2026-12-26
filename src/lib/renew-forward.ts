// Maturity day, looking forward: "if you roll over at this rate, the expected real return over
// the next 12 months" — the rate compounded at each rollover after withholding, against the
// 12-month inflation expectation (Fisher). It describes an expectation; it never recommends.

import { daysBetween, inflationFor, type CpiIndex } from './cpi';
import { defaultWithholding, depositValue, isTlDeposit, netAnnualRate } from './deposit';
import type { Feed } from './feed-types';
import type { RenewResult } from './renew';
import { scenarioReal } from './scenario';
import type { Holding, Settings } from './types';

/** TCMB's published average for a term, as TCMB publishes it: a yearly compound rate, %. */
export function averageRateFor(rates: Feed['depositRates'], termDays: number): number | undefined {
  return rates?.byTerm.find((t) => t.maxDays === null || termDays <= t.maxDays)?.rate;
}

/**
 * A yearly compound rate (TCMB's averages) → the yearly simple rate a bank would quote for a
 * deposit of `termDays`: ((1 + c)^(t/365) − 1) × 365/t. 41,9% compound is ≈ 35,5% simple at 32 days.
 */
export function compoundToSimple(compound: number, termDays: number): number {
  const t = Math.max(1, termDays);
  return (Math.pow(1 + compound / 100, t / 365) - 1) * (365 / t) * 100;
}

/** Expected real return over 12 months when rolling over at `grossRate`. */
export function forwardReal(grossRate: number, termDays: number, withholding: number | undefined, expectedCpi: number): number {
  const term = Math.max(1, termDays);
  return scenarioReal({ grossRate, termDays: term, withholding: withholding ?? defaultWithholding(term), fromPortfolio: true }, expectedCpi);
}

/**
 * Real return of the last completed term; undefined before the first rollover and while the CPI of
 * the month it ended in is not published yet (it would count as a term without inflation).
 */
export function lastTermReal(h: Holding, today: string, settings: Settings, index: CpiIndex): number | undefined {
  if (!isTlDeposit(h) || h.grossRate === undefined || !h.termDays) return undefined;
  const done = Math.floor(Math.max(0, daysBetween(h.buyDate, today)) / h.termDays);
  if (!(done >= 1)) return undefined;
  const at = (n: number) => {
    const d = new Date(`${h.buyDate}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n * h.termDays!);
    return Number.isNaN(d.getTime()) ? undefined : d.toISOString().slice(0, 10);
  };
  const start = at(done - 1);
  const end = at(done);
  if (!start || !end) return undefined;
  const net = netAnnualRate(h.grossRate, h.withholding ?? defaultWithholding(h.termDays));
  const growth = 1 + (net / 100) * (h.termDays / 365);
  const inflation = inflationFor(settings, index, start, end);
  return inflation.complete ? growth / inflation.factor - 1 : undefined;
}

/** Options from best to worst real return: what a free user sees, without numbers. */
export function renewRanking(result: RenewResult): RenewResult['options'] {
  return [...result.options].sort((a, b) => b.real - a.real);
}

/** Each option's real gain on the deposit's current value, in today's lira. */
export function liraOutcomes(result: RenewResult, h: Holding, today: string): { key: string; lira: number }[] {
  const amount = depositValue(h, today);
  return result.options.map((o) => ({ key: o.key, lira: amount * o.real }));
}

/** The lira gap between the best and the worst option: what the screen showed the user. */
export function liraSpread(result: RenewResult, h: Holding, today: string): number {
  const xs = liraOutcomes(result, h, today).map((x) => x.lira);
  return xs.length > 1 ? Math.max(...xs) - Math.min(...xs) : 0;
}

export type BankOffer = { bank: string; rate: number };
export type RankedOffer = BankOffer & { real: number; lira: number; vsBest: number };

/**
 * Maturity-day bank comparison: the rates the user was quoted, from the best to the worst expected
 * real return over 12 months, each with its gain in today's lira on `amount` and how many lira it
 * leaves behind against the best offer (0 for the best).
 */
export function rankOffers(offers: BankOffer[], termDays: number, withholding: number | undefined, expectedCpi: number, amount: number): RankedOffer[] {
  const ranked = offers
    .filter((o) => Number.isFinite(o.rate) && o.rate > 0)
    .map((o) => {
      const real = forwardReal(o.rate, termDays, withholding, expectedCpi);
      return { ...o, real, lira: amount * real, vsBest: 0 };
    })
    .sort((a, b) => b.real - a.real);
  const best = ranked[0]?.lira ?? 0;
  return ranked.map((o) => ({ ...o, vsBest: best - o.lira }));
}

/** "The yearly fee N times over": whole times, 0 when the price is unknown or the gain smaller. */
export function priceMultiple(gain: number, yearlyPrice: number): number {
  return yearlyPrice > 0 && gain > 0 ? Math.floor(gain / yearlyPrice) : 0;
}
