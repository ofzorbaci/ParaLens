import { describe, expect, it } from 'vitest';

import data from '../../data/deposit-examples.json';
import { accruedGrowth, depositGrowth, termInterest } from '../deposit';
import { quickStartDate, samplePortfolio } from '../samples';
import type { Feed } from '../feed-types';
import feed from '../../data/feed-snapshot.json';
import type { Holding } from '../types';

describe('running interest', () => {
  const h: Holding = { id: 'd', kind: 'deposit', name: 'd', buyDate: '2026-12-01', quantity: 1, unitCost: 100_000, grossRate: 40, termDays: 32, withholding: 17.5 };
  it('grows inside the term while the value stands still, and starts over at the rollover', () => {
    expect(accruedGrowth(h, '2026-12-01')).toBe(0);
    expect(depositGrowth(h, '2026-12-17')).toBe(1);
    // 16 days at 33% net
    expect(accruedGrowth(h, '2026-12-17')).toBeCloseTo((0.33 * 16) / 365, 9);
    expect(accruedGrowth(h, '2027-01-02')).toBe(0);
    expect(depositGrowth(h, '2027-01-02')).toBeGreaterThan(1);
  });
});

describe('sample portfolio', () => {
  it('buys at the real prices of those months', () => {
    const [deposit, usd, gold] = samplePortfolio('2027-01-02', () => 'x', feed as unknown as Feed);
    expect(usd.buyDate).toBe(quickStartDate('2027-01-02', 18));
    expect(usd.unitCost).toBeCloseTo(feed.markets.usdTry.find((m) => m.month === '2025-07')!.value, 1);
    expect(deposit.grossRate).toBe(38);
    expect(gold.unitCost).toBeGreaterThan(9_000);
    expect(gold.unitCost).toBeLessThan(13_000);
  });
});

describe('worked deposit examples', () => {
  it('computes a term like a bank statement', () => {
    expect(termInterest(100_000, 40, 32, 17.5)).toEqual({ gross: 3506.85, tax: 613.7, net: 2893.15 });
  });

  it('matches every statement-verified example to the kuruş', () => {
    for (const e of data.examples) {
      if (e.statementNet === null) continue;
      expect(termInterest(e.principal, e.grossRate, e.termDays, e.withholding).net).toBe(e.statementNet);
    }
  });
});
