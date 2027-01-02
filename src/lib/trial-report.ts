// The day-14 report card ("14 günlük karnen"): when the free fortnight ends, the user's own numbers
// in one place, so the choice to pay is made on what ParaLens showed them, not on a feature list.

import type { HoldingAnalysis } from './returns';
import { TASTE_DAYS } from './taste';

const DAY = 86_400_000;
/** The card shows from the last free day until a week after the free fortnight. */
export const REPORT_FROM_DAY = TASTE_DAYS - 1;
export const REPORT_UNTIL_DAY = TASTE_DAYS + 7;

/** Whole days since the first open; undefined before it is known. */
export function daysSinceFirstOpen(firstOpenAt: string | undefined, now: Date): number | undefined {
  return firstOpenAt ? Math.floor((now.getTime() - Date.parse(firstOpenAt)) / DAY) : undefined;
}

export function showTrialReport(firstOpenAt: string | undefined, now: Date, subscribed: boolean, closed: boolean): boolean {
  const day = daysSinceFirstOpen(firstOpenAt, now);
  return !subscribed && !closed && day !== undefined && day >= REPORT_FROM_DAY && day < REPORT_UNTIL_DAY;
}

/** When the "karnen hazır" notification goes out: the morning of day 14. */
export function trialReportAt(firstOpenAt: string): Date {
  const d = new Date(Date.parse(firstOpenAt) + REPORT_FROM_DAY * DAY);
  d.setHours(10, 0, 0, 0);
  return d;
}

/**
 * How much purchasing power dollars and gold lost (negative) or gained in dollar terms, in today's
 * lira: for each holding, today's value against what it would need to keep its dollar real value.
 * `usdReal` is the holding's real return in dollars (US inflation), as on its card.
 */
export function dollarTermsLira(items: { analysis: Pick<HoldingAnalysis, 'value'>; usdReal: number | undefined }[]): number | undefined {
  const known = items.filter((i) => i.analysis.value !== undefined && i.usdReal !== undefined && i.usdReal > -1);
  if (known.length === 0) return undefined;
  return known.reduce((sum, i) => sum + i.analysis.value! - i.analysis.value! / (1 + i.usdReal!), 0);
}

export type DepositNow = { value: number; grossRate: number; withholding: number; /** the average rate for this term, simple yearly % */ averageRate: number };

/**
 * Net lira a year the user's TL deposits earn more (positive) or less (negative) than the same
 * money would at TCMB's average deposit rate, after withholding. Undefined with nothing to compare.
 */
export function depositGapPerYear(deposits: DepositNow[]): number | undefined {
  if (deposits.length === 0) return undefined;
  return deposits.reduce((sum, d) => sum + ((d.grossRate - d.averageRate) / 100) * (1 - d.withholding / 100) * d.value, 0);
}
