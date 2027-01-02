import { describe, expect, it } from 'vitest';

import feed from '../../data/feed-snapshot.json';
import { buildCpiIndex, tuikInflation } from '../cpi';
import { raiseReal } from '../salary';
import { stepOfYear, timeStop, todayStep } from '../time-machine';

const index = buildCpiIndex([
  { month: '2024-12', yoy: 0, mom: 0 },
  { month: '2025-01', yoy: 0, mom: 100 },
  { month: '2025-02', yoy: 0, mom: 100 },
]);

describe('time machine', () => {
  it('reads the past from the CPI index', () => {
    expect(timeStop(index, 0, 0)).toEqual({ when: 'past', label: 'Aralık 2024', factor: 4, left: 25 });
    expect(timeStop(index, 1, 0)).toMatchObject({ label: 'Ocak 2025', factor: 2, left: 50 });
  });

  it('is neutral today', () => {
    expect(todayStep(index)).toBe(2);
    expect(timeStop(index, 2, 40)).toMatchObject({ when: 'today', factor: 1, left: 100 });
  });

  it('compounds the chosen rate into the future', () => {
    expect(timeStop(index, 2 + 24, 100)).toMatchObject({ when: 'future', label: '2 yıl sonra', factor: 4, left: 25 });
    expect(timeStop(index, 2 + 6, 21).factor).toBeCloseTo(1.1, 10);
    expect(timeStop(index, 2 + 6, 21).label).toBe('6 ay sonra');
    expect(timeStop(index, 2 + 15, 21).label).toBe('1 yıl 3 ay sonra');
  });

  it('keeps year jumps inside the data', () => {
    expect(stepOfYear(index, 2025)).toBe(1);
    expect(stepOfYear(index, 2000)).toBe(0);
    expect(stepOfYear(index, 2040)).toBe(2);
  });

  it('agrees with the calculator used everywhere else, on the real data', () => {
    const real = buildCpiIndex(feed.cpi.rows);
    const step = stepOfYear(real, 2015);
    expect(timeStop(real, step, 0).factor).toBeCloseTo(tuikInflation(real, '2015-01-15', '2099-01-01').factor, 10);
  });
});

describe('an offered raise', () => {
  it('is weighed against the inflation since the last one', () => {
    expect(raiseReal(0.5, 0.25)).toBeCloseTo(0.2, 10);
    expect(raiseReal(0.2, 0.5)).toBeCloseTo(-0.2, 10);
  });
});
