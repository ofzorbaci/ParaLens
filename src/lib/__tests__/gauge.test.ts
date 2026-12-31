import { describe, expect, it } from 'vitest';

import { gaugeRange, race } from '../gauge';

describe('gauges', () => {
  it('picks the smallest round scale that fits', () => {
    expect(gaugeRange([0.07, 0.389])).toBe(0.5);
    expect(gaugeRange([-0.04])).toBe(0.1);
    expect(gaugeRange([])).toBe(0.1);
    expect(gaugeRange([250])).toBe(250);
  });

  it('places a return above inflation past the inflation mark', () => {
    const r = race(0.4, 0.3);
    expect(r).toEqual({ zero: 0, nominal: 1, inflation: 0.3 / 0.4 });
  });

  it('keeps a loss on the track', () => {
    const r = race(-0.1, 0.3);
    expect(r.nominal).toBe(0);
    expect(r.zero).toBeCloseTo(0.25);
    expect(r.inflation).toBeCloseTo(1);
  });
});
