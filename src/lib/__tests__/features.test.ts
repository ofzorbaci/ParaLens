import { beforeAll, describe, expect, it } from 'vitest';

import withholdingTable from '../../../feed/withholding.json';
import feed from '../../data/feed-snapshot.json';
import { nextCpiReleases, nextRateDecisions, rateDecisionDates } from '../calendar';
import { buildCpiIndex } from '../cpi';
import { defaultWithholding, depositValue, effectiveAnnualYield, netAnnualRate, setWithholdingRules } from '../deposit';
import type { Feed } from '../feed-types';
import { gramGoldTry } from '../gold';
import { analyzeHolding, holdingValue, summarizeByKind } from '../returns';
import { salaryErosion } from '../salary';
import { depositTerms, scenarioReal } from '../scenario';
import { purchasingPowerSeries, windowStart } from '../series';
import type { Holding, Settings } from '../types';

const snapshot = feed.cpi;

const index = buildCpiIndex(snapshot.rows);
const custom30: Settings = { inflationSource: 'custom', customAnnualRate: 30, notifyCpi: false };
const tuik: Settings = { inflationSource: 'tuik', customAnnualRate: 0, notifyCpi: false };

function holding(over: Partial<Holding>): Holding {
  return { id: 'h', kind: 'other', name: 'x', buyDate: '2025-10-01', quantity: 1, unitCost: 100, ...over };
}

describe('deposit', () => {
  // The source table (feed/withholding.json), which the next data run copies into the app.
  beforeAll(() => setWithholdingRules(withholdingTable as Feed['withholding']));

  it('picks the withholding rate by term', () => {
    expect(defaultWithholding(32)).toBe(17.5);
    // "6 aya kadar": a six-month deposit runs 181 to 184 days depending on the months it spans.
    expect(defaultWithholding(181)).toBe(17.5);
    expect(defaultWithholding(184)).toBe(17.5);
    expect(defaultWithholding(185)).toBe(15);
    // "1 yıla kadar": 365 days, or 366 across 29 February.
    expect(defaultWithholding(366)).toBe(15);
    expect(defaultWithholding(367)).toBe(10);
  });

  it('shows the balance the bank shows: interest only at each maturity', () => {
    const d = holding({ kind: 'deposit', buyDate: '2026-01-01', unitCost: 100_000, grossRate: 45, termDays: 32, withholding: 17.5 });
    const term = 1 + 0.45 * 0.825 * (32 / 365);
    // Day 31: still the principal. Day 32: first maturity. Day 40: unchanged until the second one.
    expect(depositValue(d, '2026-02-01')).toBeCloseTo(100_000, 6);
    expect(depositValue(d, '2026-02-02')).toBeCloseTo(100_000 * term, 6);
    expect(depositValue(d, '2026-02-10')).toBeCloseTo(100_000 * term, 6);
    // Three maturities: the bank's own figure, 110.085,64 TL (to a few kuruş of rounding).
    expect(depositValue(d, '2026-04-07')).toBeCloseTo(110_085.64, 0);
  });

  it('nets out withholding', () => {
    expect(netAnnualRate(40, 15)).toBeCloseTo(34, 10);
  });

  it('compounds at each rollover', () => {
    const d = holding({ kind: 'deposit', unitCost: 100_000, grossRate: 40, termDays: 365, withholding: 15 });
    expect(depositValue(d, '2026-10-01')).toBeCloseTo(134_000, 0);
    // Monthly rollover earns more than one annual payout at the same net rate.
    expect(effectiveAnnualYield(34, 32)).toBeGreaterThan(0.34);
  });

  it('still values v1 deposits saved with a net rate', () => {
    const d = holding({ kind: 'deposit', unitCost: 1000, depositRate: 40, buyDate: '2025-01-01' });
    expect(depositValue(d, '2026-01-01')).toBeCloseTo(1400, 0);
  });
});

describe('live prices', () => {
  it('converts ounce spot to gram TRY', () => {
    expect(gramGoldTry(4049.5, 49.787)).toBeCloseTo(6482, 0);
  });

  it('prices gold live, falling back to the manual price', () => {
    const g = holding({ kind: 'gold', quantity: 20, unitCost: 4000, currentPrice: 6000 });
    expect(holdingValue(g, '2026-10-28', { gold: 6500 })).toBe(130_000);
    expect(holdingValue(g, '2026-10-28', {})).toBe(120_000);
  });
});

describe('summarizeByKind', () => {
  it('groups by asset class and sorts the best protector first', () => {
    const items = [
      holding({ id: 'a', kind: 'gold', unitCost: 100, currentPrice: 150 }),
      holding({ id: 'b', kind: 'usd', unitCost: 100, currentPrice: 110 }),
      holding({ id: 'c', kind: 'gold', unitCost: 100, currentPrice: 140 }),
    ].map((h) => ({ holding: h, analysis: analyzeHolding(h, '2026-10-01', {}, custom30, index) }));
    const s = summarizeByKind(items);
    expect(s.map((x) => x.kind)).toEqual(['gold', 'usd']);
    expect(s[0].value).toBe(290);
    expect(s[1].real).toBeLessThan(0);
  });
});

describe('scenario', () => {
  it('uses the example deposit when there are none', () => {
    const t = depositTerms([]);
    expect(t.fromPortfolio).toBe(false);
    expect(t.withholding).toBe(17.5);
  });

  it('weights the user’s deposits by principal', () => {
    const t = depositTerms([
      holding({ kind: 'deposit', unitCost: 300, grossRate: 40, termDays: 32 }),
      holding({ kind: 'deposit', unitCost: 100, grossRate: 48, termDays: 32 }),
    ]);
    expect(t.grossRate).toBeCloseTo(42, 10);
    expect(t.fromPortfolio).toBe(true);
  });

  it('turns negative when inflation beats the deposit', () => {
    const t = { grossRate: 40, termDays: 365, withholding: 15, fromPortfolio: true };
    expect(scenarioReal(t, 34)).toBeCloseTo(0, 10);
    expect(scenarioReal(t, 25)).toBeGreaterThan(0);
    expect(scenarioReal(t, 40)).toBeLessThan(0);
  });
});

describe('calendar', () => {
  it('releases on the 3rd at 10:00, moving weekends to Monday', () => {
    const [oct, nov, dec, jan] = nextCpiReleases(new Date(2026, 8, 20), 4);
    expect([oct.getDate(), oct.getMonth()]).toEqual([5, 9]); // 3 Oct 2026 is a Saturday
    expect([nov.getDate(), nov.getMonth()]).toEqual([3, 10]);
    expect([dec.getDate(), dec.getHours()]).toEqual([3, 10]);
    expect([jan.getFullYear(), jan.getMonth(), jan.getDate()]).toEqual([2027, 0, 4]); // 3 Jan 2027 is a Sunday
  });

  it('skips a release that already happened today', () => {
    const [next] = nextCpiReleases(new Date(2026, 10, 3, 11, 0), 1);
    expect(next.getMonth()).toBe(11);
  });
});

describe('salary', () => {
  it('measures erosion since the last raise', () => {
    const s = salaryErosion(50_000, '2025-10-15', '2026-10-15', custom30, index);
    expect(s.needed).toBeCloseTo(65_000, -1);
    expect(s.realValue).toBeCloseTo(50_000 / 1.3, -1);
    expect(s.raiseNeeded).toBeCloseTo(0.3, 2);
  });
});

describe('purchasing power series', () => {
  it('starts twelve months back, or at the first purchase if later', () => {
    expect(windowStart([holding({ buyDate: '2020-01-01' })], '2026-10-28')).toBe('2025-10');
    expect(windowStart([holding({ buyDate: '2026-03-10' })], '2026-10-28')).toBe('2026-03');
  });

  it('deflates the account value into start-month prices', () => {
    const d = holding({ kind: 'deposit', unitCost: 100_000, grossRate: 0, termDays: 32, buyDate: '2025-10-01' });
    const s = purchasingPowerSeries([d], '2026-10-01', {}, {}, custom30, index)!;
    expect(s.start).toBe('2025-10');
    expect(s.points[0]).toEqual({ month: '2025-10', nominal: 100_000, real: 100_000 });
    const last = s.points.at(-1)!;
    expect(last.nominal).toBeCloseTo(100_000, 5);
    // From the first point (31 October) to 1 October a year on: 335 days of inflation.
    expect(last.real).toBeCloseTo(100_000 / Math.pow(1.3, 335 / 365), 5);
    expect(s.estimated).toBe(false);
  });

  it('flags interpolated values for assets without price history', () => {
    const g = holding({ kind: 'stock', unitCost: 100, currentPrice: 200, buyDate: '2026-01-01' });
    const s = purchasingPowerSeries([g], '2026-10-28', {}, {}, tuik, index)!;
    expect(s.estimated).toBe(true);
    expect(s.points.at(-1)!.nominal).toBe(200);
  });
});

describe('rate decision calendar', () => {
  const schedule = rateDecisionDates(feed.rateDecisions.dates, feed.rateDecisions.time);

  it('is sorted, unique and on weekdays at 14:00', () => {
    const times = schedule.map((d) => d.getTime());
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(new Set(times).size).toBe(times.length);
    for (const d of schedule) {
      expect([0, 6]).not.toContain(d.getDay());
      expect([d.getHours(), d.getMinutes()]).toEqual([14, 0]);
    }
  });

  // Fixed dates: the live calendar grows whenever TCMB publishes more meetings.
  const fixed = rateDecisionDates(['2026-10-22', '2026-12-10', '2027-01-21', '2027-03-18', '2027-04-22', '2027-06-10'], '14:00');

  it('finds the next decisions after a moment', () => {
    const next = nextRateDecisions(new Date(2026, 9, 28), fixed);
    expect(next.map((d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()])).toEqual([
      [2026, 12, 10],
      [2027, 1, 21],
      [2027, 3, 18],
      [2027, 4, 22],
      [2027, 6, 10],
    ]);
    expect(nextRateDecisions(new Date(2026, 11, 10, 15), fixed, 1)[0].getMonth()).toBe(0);
  });

  it('runs out after the last published meeting', () => {
    expect(nextRateDecisions(new Date(2027, 6, 1), fixed)).toEqual([]);
  });
});
