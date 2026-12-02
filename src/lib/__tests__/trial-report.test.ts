import { describe, expect, it } from 'vitest';

import { dollarTermsLira, missedPerYear, showTrialReport, trialReportAt } from '../trial-report';

const first = '2026-11-01T09:00:00.000Z';
const on = (iso: string) => new Date(iso);

describe('day-14 report card', () => {
  it('shows from the last free day until a week after, for non-subscribers who have not closed it', () => {
    expect(showTrialReport(first, on('2026-11-13T10:00:00Z'), false, false)).toBe(false);
    expect(showTrialReport(first, on('2026-11-14T10:00:00Z'), false, false)).toBe(true);
    expect(showTrialReport(first, on('2026-11-21T10:00:00Z'), false, false)).toBe(true);
    expect(showTrialReport(first, on('2026-11-22T10:00:00Z'), false, false)).toBe(false);
    expect(showTrialReport(first, on('2026-11-15T10:00:00Z'), true, false)).toBe(false);
    expect(showTrialReport(first, on('2026-11-15T10:00:00Z'), false, true)).toBe(false);
    expect(showTrialReport(undefined, on('2026-11-15T10:00:00Z'), false, false)).toBe(false);
  });

  it('sends the notification on the morning of day 14', () => {
    const at = trialReportAt(first);
    expect(at.getTime()).toBeGreaterThan(Date.parse('2026-11-13T23:00:00Z'));
    expect(at.getHours()).toBe(10);
  });

  it('adds up what dollars and gold lost in dollar terms, in lira', () => {
    // 100.000 TL worth, −5% in dollar terms: 100.000 − 100.000/0,95 ≈ −5.263 TL.
    const r = dollarTermsLira([
      { analysis: { value: 100_000 }, usdReal: -0.05 },
      { analysis: { value: undefined }, usdReal: 0.1 },
      { analysis: { value: 50_000 }, usdReal: undefined },
    ]);
    expect(r).toBeCloseTo(100_000 - 100_000 / 0.95, 6);
    expect(dollarTermsLira([])).toBeUndefined();
  });
});

describe('what a deposit misses', () => {
  it('counts a year at the best rate against the own rate, after withholding', () => {
    // 100.000 at 40% instead of 45%: 5 points × 82,5% net = 4.125 TL a year.
    expect(missedPerYear([{ value: 100_000, grossRate: 40, withholding: 17.5 }], 45)).toBeCloseTo(4_125, 6);
  });

  it('is 0 when the own rate is already the best, or nothing to compare with', () => {
    expect(missedPerYear([{ value: 100_000, grossRate: 46, withholding: 17.5 }], 45)).toBe(0);
    expect(missedPerYear([{ value: 100_000, grossRate: 40, withholding: 17.5 }], undefined)).toBe(0);
  });
});
