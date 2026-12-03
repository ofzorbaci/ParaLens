// Exchange rates from Frankfurter (European Central Bank reference rates, no key needed).
// Weekends and holidays resolve to the previous business day.

import { fetchWithTimeout } from './http';

const BASE = 'https://api.frankfurter.dev/v1';

export type Currency = 'usd' | 'eur' | 'gbp';

const cache = new Map<string, number>();

/** TRY per 1 unit of `currency` on `date` ('YYYY-MM-DD' or 'latest'). */
export async function fetchTryRate(currency: Currency, date: string): Promise<number> {
  const key = `${currency}:${date}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;

  const res = await fetchWithTimeout(`${BASE}/${date}?base=${currency.toUpperCase()}&symbols=TRY`);
  if (!res.ok) throw new Error(`Kur alınamadı (${res.status})`);
  const body = (await res.json()) as { rates?: { TRY?: number } };
  const rate = body.rates?.TRY;
  if (typeof rate !== 'number' || !(rate > 0)) throw new Error('Kur yanıtı geçersiz');

  cache.set(key, rate);
  return rate;
}

/** Daily TRY rates between two dates, keyed by 'YYYY-MM-DD' (business days only). */
export async function fetchTryRateSeries(currency: Currency, from: string, to: string): Promise<Map<string, number>> {
  const res = await fetchWithTimeout(`${BASE}/${from}..${to}?base=${currency.toUpperCase()}&symbols=TRY`);
  if (!res.ok) throw new Error(`Kur serisi alınamadı (${res.status})`);
  const body = (await res.json()) as { rates?: Record<string, { TRY?: number }> };
  const out = new Map<string, number>();
  for (const [date, r] of Object.entries(body.rates ?? {})) {
    if (typeof r.TRY === 'number') out.set(date, r.TRY);
  }
  return out;
}

/** What `amountTry` invested on `fromDate` in `currency` would be worth today, in TRY. */
export async function currencyBenchmark(currency: Currency, amountTry: number, fromDate: string): Promise<number> {
  const [then, now] = await Promise.all([fetchTryRate(currency, fromDate), fetchTryRate(currency, 'latest')]);
  return (amountTry / then) * now;
}
