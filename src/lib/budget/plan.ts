// What is left of this month, how it goes against the last one, and shortcuts for faster entry.

import { category, categoriesFor } from './categories';
import { addDays, comparableRange, monthRange, previousRange, toTry, totals, type Rates } from './calc';
import { occurrences } from './planned';
import type { Account, Category, CategoryKind, Planned, Transaction } from './types';

export type MonthLeft = {
  /** TRY the month starts from, and where that figure comes from */
  basis: number;
  source: 'budget' | 'income' | 'lastIncome';
  spent: number;
  /** planned payments still unpaid until the end of the month, overdue ones included */
  due: number;
  left: number;
  /** days until the end of the month, today included */
  days: number;
  perDay: number;
};

/**
 * The month's money minus what was spent and what is still to be paid. It starts from the user's own
 * monthly budget, else this month's income, else last month's (the salary may come later).
 */
export function monthLeft(
  { txs, planned, accounts, rates, today, monthlyBudget }: {
    txs: Transaction[];
    planned: Planned[];
    accounts: Account[];
    rates: Rates;
    today: string;
    /** minor TRY */
    monthlyBudget?: number;
  },
): MonthLeft | undefined {
  const range = monthRange(today.slice(0, 7));
  const now = totals(txs, range, accounts, rates);
  const lastIncome = totals(txs, previousRange('month', today), accounts, rates).income;
  const [basis, source] = monthlyBudget
    ? ([monthlyBudget / 100, 'budget'] as const)
    : now.income > 0
      ? ([now.income, 'income'] as const)
      : ([lastIncome, 'lastIncome'] as const);
  if (basis <= 0) return undefined;
  const due = planned.reduce(
    (sum, p) => sum + (toTry(p.amount, p.currency, rates) ?? 0) * occurrences(p, '2000-01-01', range.to).length,
    0,
  );
  const left = basis - now.expense - due;
  const days = Number(range.to.slice(8)) - Number(today.slice(8)) + 1;
  return { basis, source, spent: now.expense, due, left, days, perDay: Math.max(0, left) / days };
}

export type Pace = {
  /** running total of spending per day of this month, up to today */
  now: number[];
  /** the same for last month, one entry per day of this month; undefined without spending then */
  before?: number[];
};

export function pace(txs: Transaction[], accounts: Account[], rates: Rates, today: string): Pace {
  const daysThisMonth = Number(monthRange(today.slice(0, 7)).to.slice(8));
  const running = (from: string, length: number, until: string) => {
    const byId = new Map(accounts.map((a) => [a.id, a]));
    const perDay = new Array<number>(length).fill(0);
    for (const t of txs) {
      if (t.type !== 'expense' || t.date < from || t.date > until) continue;
      const a = byId.get(t.accountId);
      const v = a && toTry(t.amount, a.currency, rates);
      // The 31st of a longer month lands on this month's last day, so the end is the whole month.
      if (v !== undefined) perDay[Math.min(length, Number(t.date.slice(8))) - 1] += v;
    }
    let sum = 0;
    return perDay.map((v) => (sum += v));
  };
  const last = previousRange('month', today);
  const before = running(last.from, daysThisMonth, last.to);
  return {
    now: running(`${today.slice(0, 7)}-01`, Number(today.slice(8)), today),
    before: before[before.length - 1] > 0 ? before : undefined,
  };
}

/** Spending this month minus spending in the same days of last month; undefined without last month. */
export function paceGap(txs: Transaction[], accounts: Account[], rates: Rates, today: string): number | undefined {
  const then = totals(txs, comparableRange('month', today), accounts, rates).expense;
  if (then <= 0) return undefined;
  return totals(txs, monthRange(today.slice(0, 7)), accounts, rates).expense - then;
}

/** Categories with the ones used most in the last 90 days first. */
export function categoriesByUse(txs: Transaction[], kind: CategoryKind, today: string): Category[] {
  const since = addDays(today, -90);
  const uses = new Map<string, number>();
  for (const t of txs) if (t.type === kind && t.date >= since) uses.set(category(t.categoryId).id, (uses.get(category(t.categoryId).id) ?? 0) + 1);
  return [...categoriesFor(kind)].sort((a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0));
}

/** Entries typed at least twice in the last 60 days (same category, note, amount and account), most frequent first. */
export function frequent(txs: Transaction[], kind: CategoryKind, today: string, limit = 4): Transaction[] {
  const since = addDays(today, -60);
  const seen = new Map<string, { t: Transaction; count: number }>();
  for (const t of txs) {
    if (t.type !== kind || t.date < since || t.plannedId) continue;
    const key = [t.categoryId, t.note ?? '', t.amount, t.accountId].join('|');
    const row = seen.get(key) ?? { t, count: 0 };
    row.count++;
    seen.set(key, row);
  }
  return [...seen.values()]
    .filter((r) => r.count > 1)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map((r) => r.t);
}

/** Transactions matching every word of `query` in their note, category or account, newest first. */
export function searchTransactions(txs: Transaction[], accounts: Account[], query: string): Transaction[] {
  const names = new Map(accounts.map((a) => [a.id, a.name]));
  const words = query.toLocaleLowerCase('tr-TR').split(/\s+/).filter(Boolean);
  return txs
    .filter((t) => {
      const text = [t.note, t.type === 'transfer' ? 'Transfer' : category(t.categoryId).name, names.get(t.accountId), t.toAccountId && names.get(t.toAccountId)]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase('tr-TR');
      return words.every((w) => text.includes(w));
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}
