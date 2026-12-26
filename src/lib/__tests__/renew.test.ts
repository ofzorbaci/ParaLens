import { describe, expect, it } from 'vitest';

import { buildCpiIndex } from '../cpi';
import { defaultWithholding } from '../deposit';
import { nextMaturity, renewComparison, valueAt } from '../renew';
import { addMonths } from '../series';
import type { Holding, Settings } from '../types';

const custom24: Settings = { inflationSource: 'custom', customAnnualRate: 24, notifyCpi: false };

const deposit: Holding = {
  id: 'd',
  kind: 'deposit',
  name: 'Mevduat',
  buyDate: '2026-09-27',
  quantity: 1,
  unitCost: 100_000,
  grossRate: 40,
  termDays: 32,
};

const markets = {
  usdTry: [
    { month: '2025-09', value: 41 },
    { month: '2025-10', value: 42 },
    { month: '2026-09', value: 49 },
    { month: '2026-10', value: 49.8 },
  ],
  goldUsdOz: [
    { month: '2025-09', value: 3600 },
    { month: '2025-10', value: 4000 },
    { month: '2026-09', value: 4300 },
  ],
  source: '',
};

describe('next maturity', () => {
  it('finds the next rollover on or after today', () => {
    expect(nextMaturity(deposit, '2026-10-28')).toBe('2026-10-29');
    expect(nextMaturity(deposit, '2026-10-29')).toBe('2026-10-29');
    expect(nextMaturity(deposit, '2026-10-30')).toBe('2026-11-30');
  });

  it('has none for holdings without a term', () => {
    expect(nextMaturity({ ...deposit, kind: 'usd' }, '2026-10-28')).toBeUndefined();
  });
});

describe('valueAt', () => {
  it('takes the month or the latest one before it', () => {
    expect(valueAt(markets.usdTry, '2026-09')).toBe(49);
    expect(valueAt(markets.usdTry, '2026-03')).toBe(42);
    expect(valueAt(markets.usdTry, '2020-01')).toBeUndefined();
  });
});

describe('renew comparison', () => {
  // Prices rise 2% a month; September 2026 is the last published month.
  const rows = Array.from({ length: 24 }, (_, i) => ({ month: addMonths('2024-10', i), mom: 2, yoy: 26.8 }));
  const steady = buildCpiIndex(rows);
  const tuik: Settings = { inflationSource: 'tuik', customAnnualRate: 0, notifyCpi: false };

  it('measures the deposit, dollars and gold over the same months as inflation', () => {
    const r = renewComparison(deposit, 12, markets, tuik, steady)!;
    expect([r.from, r.to]).toEqual(['2025-09-30', '2026-09-30']);
    expect(r.inflation).toBeCloseTo(Math.pow(1.02, 12) - 1, 8);
    const [dep, usd, gold] = r.options;
    const net = 0.4 * (1 - defaultWithholding(32) / 100);
    expect(dep.nominal).toBeCloseTo(Math.pow(1 + (net * 32) / 365, 365 / 32) - 1, 8);
    expect(usd.nominal).toBeCloseTo(49 / 41 - 1, 8);
    expect(gold.nominal).toBeCloseTo((4300 * 49) / (3600 * 41) - 1, 8);
    for (const o of r.options) expect(o.real).toBeCloseTo((1 + o.nominal) / Math.pow(1.02, 12) - 1, 8);
  });

  it('never shows a month without its inflation', () => {
    expect(renewComparison(deposit, 1, markets, tuik, steady)!.inflation).toBeCloseTo(0.02, 8);
  });

  it('uses the user’s own rate over the same days', () => {
    expect(renewComparison(deposit, 12, markets, custom24, steady)!.inflation).toBeCloseTo(0.24, 8);
  });

  it('leaves out an asset with no data for either end of the window', () => {
    const keys = (m: Parameters<typeof renewComparison>[2], w: 1 | 12 = 12) => renewComparison(deposit, w, m, tuik, steady)!.options.map((o) => o.key);
    expect(keys(undefined)).toEqual(['deposit']);
    expect(keys({ ...markets, goldUsdOz: markets.goldUsdOz.slice(0, 2) })).toEqual(['deposit', 'usd']);
    expect(keys(markets, 1)).toEqual(['deposit']);
  });

  it('only applies to deposits', () => {
    expect(renewComparison({ ...deposit, kind: 'usd' }, 3, markets, tuik, steady)).toBeUndefined();
  });
});
