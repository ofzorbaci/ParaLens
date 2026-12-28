// Exchange rates from Frankfurter (European Central Bank reference rates, no key needed).
// Weekends and holidays resolve to the previous business day.
//
// The whole history is downloaded with one request that is the same for every user, and the day is
// looked up on the phone, so a purchase date or the currency someone holds never leaves the device.

import { fetchWithTimeout } from './http';
import { todayISO } from './format';

/** ECB rates for the new lira start in January 2005. About 60 KB compressed. */
const HISTORY_URL = 'https://api.frankfurter.dev/v1/2005-01-03..?base=EUR&symbols=TRY,USD,GBP';

export type Currency = 'usd' | 'eur' | 'gbp';

type Day = { date: string } & Record<Currency, number>;

let history: { day: string; rows: Promise<Day[]> } | undefined;

async function download(): Promise<Day[]> {
  const res = await fetchWithTimeout(HISTORY_URL);
  if (!res.ok) throw new Error(`Kur alınamadı (${res.status})`);
  const body = (await res.json()) as { rates?: Record<string, { TRY?: number; USD?: number; GBP?: number }> };
  const rows: Day[] = [];
  for (const [date, r] of Object.entries(body.rates ?? {})) {
    if (r.TRY && r.USD && r.GBP) rows.push({ date, eur: r.TRY, usd: r.TRY / r.USD, gbp: r.TRY / r.GBP });
  }
  if (rows.length === 0) throw new Error('Kur yanıtı geçersiz');
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

/** Kept for the day; a failed download is forgotten, so the next call tries again. */
function loadHistory(): Promise<Day[]> {
  const day = todayISO();
  if (history?.day !== day) {
    const entry = { day, rows: download() };
    history = entry;
    entry.rows.catch(() => {
      if (history === entry) history = undefined;
    });
  }
  return history!.rows;
}

/** TRY per 1 unit of `currency` on `date` ('YYYY-MM-DD' or 'latest'). */
export async function fetchTryRate(currency: Currency, date: string): Promise<number> {
  const rows = await loadHistory();
  const row = date === 'latest' ? rows.at(-1) : rows.findLast((r) => r.date <= date);
  if (!row) throw new Error('Bu tarih için kur yok');
  return row[currency];
}

/** Daily TRY rates between two dates, keyed by 'YYYY-MM-DD' (business days only). */
export async function fetchTryRateSeries(currency: Currency, from: string, to: string): Promise<Map<string, number>> {
  const rows = await loadHistory();
  return new Map(rows.filter((r) => r.date >= from && r.date <= to).map((r) => [r.date, r[currency]]));
}

/** What `amountTry` invested on `fromDate` in `currency` would be worth today, in TRY. */
export async function currencyBenchmark(currency: Currency, amountTry: number, fromDate: string): Promise<number> {
  const [then, now] = await Promise.all([fetchTryRate(currency, fromDate), fetchTryRate(currency, 'latest')]);
  return (amountTry / then) * now;
}
