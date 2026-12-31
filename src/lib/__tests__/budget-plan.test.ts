import { describe, expect, it } from 'vitest';

import { cleanBudget } from '../backup-validate';
import { categoriesByUse, frequent, monthLeft, pace, paceGap, searchTransactions } from '../budget/plan';
import type { Account, Planned, Transaction } from '../budget/types';

const accounts: Account[] = [
  { id: 'bank', name: 'Banka', type: 'bank', currency: 'TRY', opening: 0, createdAt: '2026-01-01' },
  { id: 'usd', name: 'Dolar', type: 'bank', currency: 'usd', opening: 0, createdAt: '2026-01-01' },
];
const rates = { usd: 40 };
let n = 0;
const tx = (over: Partial<Transaction>): Transaction => ({
  id: `t${n++}`, type: 'expense', amount: 100_00, accountId: 'bank', categoryId: 'market', date: '2026-11-03', createdAt: `2026-11-03T${n}`, ...over,
});
const bill = (over: Partial<Planned>): Planned => ({
  id: `p${n++}`, name: 'Fatura', kind: 'bill', amount: 500_00, currency: 'TRY', categoryId: 'bills', dueDate: '2026-11-25', repeat: 'monthly', anchorDay: 25, createdAt: '2026-01-01', ...over,
});
const base = { accounts, rates, planned: [] as Planned[], today: '2026-11-21' };

describe('monthLeft', () => {
  const income = tx({ type: 'income', amount: 10_000_00, categoryId: 'salary', date: '2026-11-01' });

  it('takes spending and unpaid bills off this month’s income', () => {
    const r = monthLeft({ ...base, txs: [income, tx({ amount: 4_500_00 })], planned: [bill({}), bill({ dueDate: '2026-12-02' })] })!;
    expect(r).toMatchObject({ basis: 10_000, source: 'income', spent: 4_500, due: 500, left: 5_000, days: 10, perDay: 500 });
  });

  it('counts overdue, weekly and dollar payments', () => {
    const planned = [bill({ dueDate: '2026-11-10', repeat: 'none' }), bill({ amount: 10_00, currency: 'usd', dueDate: '2026-11-22', repeat: 'weekly' })];
    expect(monthLeft({ ...base, txs: [income], planned })!.due).toBe(500 + 2 * 400);
  });

  it('uses last month’s income until this month’s arrives, and the user’s budget before both', () => {
    const last = { ...income, date: '2026-10-15' };
    expect(monthLeft({ ...base, txs: [last] })).toMatchObject({ basis: 10_000, source: 'lastIncome' });
    expect(monthLeft({ ...base, txs: [income], monthlyBudget: 3_000_00 })).toMatchObject({ basis: 3_000, source: 'budget' });
    expect(monthLeft({ ...base, txs: [tx({})] })).toBeUndefined();
  });

  it('goes below zero but never suggests a negative day', () => {
    expect(monthLeft({ ...base, txs: [income, tx({ amount: 12_000_00 })] })).toMatchObject({ left: -2_000, perDay: 0 });
  });

  it('counts today on the last day of the month', () => {
    expect(monthLeft({ ...base, today: '2026-11-30', txs: [income] })).toMatchObject({ days: 1, perDay: 10_000 });
  });
});

describe('pace', () => {
  it('runs both months up day by day; a 31st joins the last day', () => {
    const p = pace([tx({ date: '2026-11-02' }), tx({ date: '2026-11-05' }), tx({ date: '2026-10-04' }), tx({ date: '2026-10-31' })], accounts, rates, '2026-11-05');
    expect(p.now).toEqual([0, 100, 100, 100, 200]);
    expect(p.before).toHaveLength(30);
    expect([p.before![2], p.before![3], p.before![28], p.before![29]]).toEqual([0, 100, 100, 200]);
  });

  it('compares the same days, and says nothing without last month', () => {
    const txs = [tx({ amount: 300_00 }), tx({ date: '2026-10-02' }), tx({ date: '2026-10-28', amount: 900_00 })];
    expect(paceGap(txs, accounts, rates, '2026-11-05')).toBe(200);
    expect(paceGap([tx({})], accounts, rates, '2026-11-05')).toBeUndefined();
    expect(pace([tx({})], accounts, rates, '2026-11-05').before).toBeUndefined();
  });
});

describe('faster entry', () => {
  it('puts used categories first and keeps the rest', () => {
    const c = categoriesByUse([tx({ categoryId: 'fun' }), tx({ categoryId: 'fun' }), tx({ categoryId: 'food' })], 'expense', base.today);
    expect(c.slice(0, 3).map((x) => x.id)).toEqual(['fun', 'food', 'market']);
    expect(c).toHaveLength(13);
  });

  it('offers only entries that repeat, not paid bills', () => {
    const coffee = { note: 'Kahve', amount: 85_00, categoryId: 'food' };
    const txs = [tx(coffee), tx(coffee), tx({}), tx({ amount: 5_00, plannedId: 'p' }), tx({ amount: 5_00, plannedId: 'p' })];
    expect(frequent(txs, 'expense', base.today).map((t) => t.note)).toEqual(['Kahve']);
  });
});

it('searches note, category and account the Turkish way, newest first', () => {
  const txs = [tx({ note: 'İSKİ su', categoryId: 'bills' }), tx({ date: '2026-11-09' }), tx({ accountId: 'usd' })];
  expect(searchTransactions(txs, accounts, 'iski')).toHaveLength(1);
  expect(searchTransactions(txs, accounts, 'market dolar')).toHaveLength(1);
  expect(searchTransactions(txs, accounts, '')[0].date).toBe('2026-11-09');
});

it('keeps good limits from a backup and drops bad ones', () => {
  const raw = { accounts: [], transactions: [], planned: [], prefs: { monthlyBudget: 5, categoryLimits: { market: 100, food: -1, nope: 5, fun: 'x' } } };
  expect(cleanBudget(raw)!.prefs).toEqual({ monthlyBudget: 5, categoryLimits: { market: 100 } });
  expect(cleanBudget({ ...raw, prefs: { monthlyBudget: 0, categoryLimits: [] } })!.prefs).toEqual({});
});
