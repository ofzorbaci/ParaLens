// A backup file can come from anywhere: someone may send a crafted one. Before anything is saved,
// every holding, setting and budget row is checked, so one bad field can never break the app on
// every launch. Entries that would crash a screen are dropped; bad optional fields are removed.

import type { Account, BudgetData, BudgetPrefs, Planned, Transaction } from './budget/types';
import { category } from './budget/categories';
import { isRealDate } from './format';
import type { Basket } from './basket';
import { ALERT_ASSETS, type PriceAlert } from './price-alerts';
import { KIND_LABELS, type Holding, type HoldingKind, type Settings } from './types';

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isTime = (v: unknown): v is string => isStr(v) && Number.isFinite(Date.parse(v));

const KINDS = Object.keys(KIND_LABELS) as HoldingKind[];
const NUMBER_FIELDS = ['currentPrice', 'usdUnitCost', 'currentPriceUsd', 'grossRate', 'withholding', 'depositRate', 'dividends'] as const;
/** Ten years, the longest term the forms accept. */
const MAX_TERM_DAYS = 3650;

/** A holding the screens can show safely, or undefined. */
export function cleanHolding(raw: unknown): Holding | undefined {
  if (!isObj(raw)) return undefined;
  const h = { ...raw } as Obj;
  if (!isStr(h.id) || !KINDS.includes(h.kind as HoldingKind) || !isRealDate(h.buyDate)) return undefined;
  if (!isNum(h.quantity) || !(h.quantity > 0) || !isNum(h.unitCost) || h.unitCost < 0) return undefined;
  if (!isStr(h.name)) h.name = '';
  for (const k of NUMBER_FIELDS) if (h[k] !== undefined && !isNum(h[k])) delete h[k];
  if (h.termDays !== undefined && !(Number.isInteger(h.termDays) && (h.termDays as number) >= 1 && (h.termDays as number) <= MAX_TERM_DAYS)) {
    delete h.termDays;
  }
  if (h.depositCurrency !== undefined && h.depositCurrency !== 'usd' && h.depositCurrency !== 'eur') delete h.depositCurrency;
  if (h.priceUpdatedAt !== undefined && !isTime(h.priceUpdatedAt)) delete h.priceUpdatedAt;
  for (const k of ['goldType', 'portfolioId'] as const) if (h[k] !== undefined && !isStr(h[k])) delete h[k];
  if (h.sample !== undefined && typeof h.sample !== 'boolean') delete h.sample;
  return h as unknown as Holding;
}

export function cleanHoldings(raw: unknown): Holding[] {
  return Array.isArray(raw) ? raw.map(cleanHolding).filter((h): h is Holding => !!h) : [];
}

function cleanList<T>(raw: unknown, ok: (v: Obj) => boolean): T[] | undefined {
  return Array.isArray(raw) ? (raw.filter((v) => isObj(v) && ok(v)) as T[]) : undefined;
}

function cleanBasket(raw: unknown): Basket | undefined {
  if (!isObj(raw) || !isObj(raw.weights) || !isObj(raw.rates)) return undefined;
  const nums = (o: Obj) => Object.values(o).every(isNum);
  return nums(raw.weights) && nums(raw.rates) ? (raw as unknown as Basket) : undefined;
}

const BOOLEANS = ['notifyCpi', 'notifyRate', 'notifyMaturity', 'appLock', 'hideAmounts', 'trialReportClosed', 'alertRealBelowZero'] as const;

/** Settings with every field of the wrong shape removed; the app's defaults fill the gaps. */
export function cleanSettings(raw: unknown): Partial<Settings> {
  if (!isObj(raw)) return {};
  const s = { ...raw } as Obj;
  if (s.inflationSource !== 'tuik' && s.inflationSource !== 'custom') delete s.inflationSource;
  // Below −100% there is no price level left to divide by.
  if (!isNum(s.customAnnualRate) || s.customAnnualRate <= -100) delete s.customAnnualRate;
  for (const k of BOOLEANS) if (s[k] !== undefined && typeof s[k] !== 'boolean') delete s[k];
  for (const k of ['lastEncryptedBackupAt', 'backupReminderSnoozedAt'] as const) if (s[k] !== undefined && !isTime(s[k])) delete s[k];
  if (s.theme !== 'light' && s.theme !== 'dark') delete s.theme;
  if (s.activePortfolio !== undefined && !isStr(s.activePortfolio)) delete s.activePortfolio;
  if (s.basket !== undefined) s.basket = cleanBasket(s.basket);
  s.renewLog = cleanList(s.renewLog, (e) => isStr(e.id) && isRealDate(e.maturity) && isNum(e.diff));
  s.bankOffers = cleanList(s.bankOffers, (e) => isStr(e.bank) && isNum(e.rate) && isStr(e.date));
  s.portfolios = cleanList(s.portfolios, (e) => isStr(e.id) && isStr(e.name));
  s.priceAlerts = cleanList<PriceAlert>(
    s.priceAlerts,
    (e) =>
      isStr(e.id) &&
      ALERT_ASSETS.some((a) => a.value === e.asset) &&
      typeof e.above === 'boolean' &&
      isNum(e.price) &&
      (e.firedAt === undefined || isTime(e.firedAt)),
  );
  if (s.goal !== undefined && !(isObj(s.goal) && isNum(s.goal.amount) && isRealDate(s.goal.setAt))) delete s.goal;
  for (const k of Object.keys(s)) if (s[k] === undefined) delete s[k];
  return s as Partial<Settings>;
}

const CURRENCIES = ['TRY', 'usd', 'eur', 'gbp'];
const okAccount = (a: Obj) => isStr(a.id) && isStr(a.name) && isStr(a.type) && CURRENCIES.includes(a.currency as string) && isNum(a.opening);

/** Budget rows that would corrupt balances (zero amounts, unknown accounts, self-transfers) are dropped. */
export function cleanBudget(raw: unknown): BudgetData | undefined {
  if (!isObj(raw) || !Array.isArray(raw.accounts) || !Array.isArray(raw.transactions) || !Array.isArray(raw.planned)) return undefined;
  const accounts = cleanList<Account>(raw.accounts, okAccount) ?? [];
  const ids = new Set(accounts.map((a) => a.id));
  const transactions = cleanList<Transaction>(
    raw.transactions,
    (t) =>
      isStr(t.id) &&
      (t.type === 'expense' || t.type === 'income' || t.type === 'transfer') &&
      isNum(t.amount) &&
      t.amount > 0 &&
      ids.has(t.accountId as string) &&
      isRealDate(t.date) &&
      (t.type !== 'transfer' || (ids.has(t.toAccountId as string) && t.toAccountId !== t.accountId)) &&
      (t.toAmount === undefined || (isNum(t.toAmount) && t.toAmount > 0)),
  ) ?? [];
  const planned = cleanList<Planned>(
    raw.planned,
    (p) =>
      isStr(p.id) &&
      isStr(p.name) &&
      isNum(p.amount) &&
      p.amount > 0 &&
      CURRENCIES.includes(p.currency as string) &&
      isRealDate(p.dueDate) &&
      (p.repeat === 'none' || p.repeat === 'weekly' || p.repeat === 'monthly' || p.repeat === 'yearly') &&
      Number.isInteger(p.anchorDay) &&
      (p.anchorDay as number) >= 1 &&
      (p.anchorDay as number) <= 31,
  ) ?? [];
  const p = isObj(raw.prefs) ? raw.prefs : {};
  const prefs: BudgetPrefs = {};
  if (isNum(p.weeklyLimit) && p.weeklyLimit > 0) prefs.weeklyLimit = p.weeklyLimit;
  if (isNum(p.monthlyBudget) && p.monthlyBudget > 0) prefs.monthlyBudget = p.monthlyBudget;
  if (isObj(p.categoryLimits)) {
    const limits = Object.entries(p.categoryLimits).filter((e): e is [string, number] => category(e[0]).id === e[0] && isNum(e[1]) && e[1] > 0);
    if (limits.length > 0) prefs.categoryLimits = Object.fromEntries(limits);
  }
  if (typeof p.remindPayments === 'boolean') prefs.remindPayments = p.remindPayments;
  return { accounts, transactions, planned, prefs };
}
