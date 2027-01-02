// Shape of the data feed built by feed/build.mts and read by the app.
// Kept free of imports so the Node build script can load it directly.

export const FEED_VERSION = 1;

export type FeedCpiRow = { month: string; yoy: number; mom: number };

export type WithholdingTier = {
  /** applies to terms up to this many days; null for anything longer */
  maxDays: number | null;
  rate: number;
};

export type CpiGroupKey = 'housing' | 'food' | 'transport' | 'education' | 'health' | 'other';

/** One closing price: TRY per unit and the trading day it belongs to ('YYYY-MM-DD'). */
export type SecurityPrice = { price: number; date: string };

/** A US-listed price: USD per share or coin, its trading day, a display name; `etf` marks funds. */
export type UsQuote = { price: number; date: string; name?: string; etf?: boolean };

export type Feed = {
  version: typeof FEED_VERSION;
  generatedAt: string;
  cpi: { rows: FeedCpiRow[]; source: string };
  /** one-week repo rate, newest last */
  policyRate: { history: { from: string; rate: number }[]; source: string };
  rateDecisions: { dates: string[]; time: string; source: string };
  expectations: {
    /** 'YYYY-MM' survey month */
    month: string;
    next12m: { market: number; realSector: number; household: number };
    source: string;
  };
  /**
   * Deposit withholding rates. The decision that set them has no end date, so `checkedAt` is the day
   * they were last read against the Resmî Gazete (absent in older saved feeds) and `validUntil` only
   * says when the feed job asks for the next check.
   */
  withholding: { tiers: WithholdingTier[]; checkedAt?: string; validUntil: string; source: string };
  /** month-end USD/TRY (ECB) and monthly average gold, USD per troy ounce (World Bank), oldest first */
  markets?: {
    usdTry: { month: string; value: number }[];
    /** month-end EUR/TRY (ECB); absent in feeds built before it was added */
    eurTry?: { month: string; value: number }[];
    goldUsdOz: { month: string; value: number }[];
    source: string;
  };
  /** BIST 100 total-return index (XU100, dividends reinvested), month-end close, via TCMB EVDS */
  bist100?: { rows: { month: string; value: number }[]; source: string };
  /** US CPI-U (all items, not seasonally adjusted, as the official yearly rate) index by month, for dollar-based real returns */
  usCpi?: { rows: { month: string; value: number }[]; source: string };
  /** banks' weighted average TRY deposit rates for new deposits, latest week, by term */
  depositRates?: { date: string; byTerm: { maxDays: number | null; rate: number }[]; source: string };
  /** TÜİK CPI main groups mapped onto the personal basket: yearly change, % and 2026 weights, % */
  cpiGroups?: {
    month: string;
    yoy: Record<CpiGroupKey, number>;
    weights: Record<CpiGroupKey, number>;
    /** headline yearly CPI the groups add up to */
    general: number;
    source: string;
  };
  /**
   * End-of-day fund (TEFAS code) and stock (BIST ticker) prices from a licensed data provider,
   * TRY per unit, keyed by code. Absent until a provider is configured.
   */
  securities?: {
    funds: Record<string, SecurityPrice>;
    stocks: Record<string, SecurityPrice>;
    source: string;
  };
  /**
   * US stock, ETF and crypto closing prices in USD for the symbols in feed/us-universe.json
   * (Finnhub, Alpha Vantage as backup). Absent until an API key is configured.
   */
  usQuotes?: {
    stocks: Record<string, UsQuote>;
    crypto: Record<string, UsQuote>;
    source: string;
  };
  /** Türkiye's nationwide public holidays (Nager.Date), this year and next: deposits that mature on one pay the next business day */
  holidays?: { dates: { date: string; name: string }[]; source: string };
  /** latest yearly CPI change for Türkiye and a few other economies (World Bank), Türkiye first */
  worldInflation?: { items: { code: string; name: string; year: string; value: number }[]; source: string };
  /** ENAG's latest yearly rate, kept by hand in feed/enag.json; absent until set */
  enag?: { month: string; yoy: number };
  /** from feed/offer.json: lifetime seats left (shown only when set) and the store launch day, which starts the founder price's 30 days */
  offer?: { lifetimeSeatsLeft: number | null; launchedAt?: string };
  /** when each failing section first failed (ISO), so only a lasting failure fails the build */
  errorSince?: Record<string, string>;
  /** problems the last build ran into; the affected sections keep their previous values */
  errors: string[];
};
