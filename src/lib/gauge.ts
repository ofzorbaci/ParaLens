/** Numbers behind the drawn gauges: the dial, the bars around the inflation line, the return race. */

const RANGES = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];

/** The smallest round scale (±10%, ±20%, ±50%…) that fits every value. */
export function gaugeRange(values: number[]): number {
  const top = Math.max(0, ...values.map(Math.abs));
  return RANGES.find((r) => top <= r) ?? top;
}

export type Race = {
  /** where zero, the return and inflation sit on the track, 0–1 */
  zero: number;
  nominal: number;
  inflation: number;
};

/** The holding's return and the period's inflation on one shared track. */
export function race(nominal: number, inflation: number): Race {
  const min = Math.min(0, nominal, inflation);
  const span = Math.max(0, nominal, inflation) - min || 1;
  const at = (v: number) => (v - min) / span;
  return { zero: at(0), nominal: at(nominal), inflation: at(inflation) };
}
