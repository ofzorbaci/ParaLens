// The shape of the main store and its storage keys, kept apart so store.ts stays readable.

import type { CachedFundBook } from '@/lib/fund-service';
import type { AlertState } from '@/lib/alerts';
import type { CpiIndex } from '@/lib/cpi';
import type { CpiRow } from '@/lib/cpi-parse';
import type { PremiumStatus } from '@/lib/entitlements';
import type { Feed } from '@/lib/feed-types';
import type { PriceBook } from '@/lib/prices';
import type { Holding, LivePrices, Settings } from '@/lib/types';
import type { FeedOrigin } from '@/state/feed-patch';

export type State = {
  ready: boolean;
  /** every holding, in every portfolio; this is what is saved */
  allHoldings: Holding[];
  /** the holdings of the portfolio being viewed */
  holdings: Holding[];
  /** what the user chose; kept even when Premium lapses */
  settings: Settings;
  /** what the calculations use: Premium-only choices fall back to the free defaults */
  calcSettings: Settings;
  premium: PremiumStatus;
  /** the store subscription, before the development switch is applied */
  storePremium: PremiumStatus;
  /** development builds only: pretend to be Premium to test gated screens */
  devPremium: boolean;
  /** last automatic snapshot (native only) */
  autoBackupAt?: string;
  /** set when the holdings were recovered from the automatic snapshot at launch */
  restoredFromSnapshot?: boolean;
  meta: Meta;
  /** official data: CPI, policy rate, PPK calendar, expectations, withholding */
  feed: Feed;
  /** 'bundled' until a downloaded feed replaces it */
  feedOrigin: FeedOrigin;
  cpi: { rows: CpiRow[]; index: CpiIndex; live: boolean };
  rateSchedule: Date[];
  /** plain numbers for the calculators */
  prices: LivePrices;
  /** the same prices with source and time */
  priceBook: PriceBook;
  priceError?: string;
  /** TEFAS fund prices (funds/latest.json) and when this phone last downloaded them */
  funds?: CachedFundBook;
};

export const KEYS = {
  holdings: 'gg.holdings.v1',
  settings: 'gg.settings.v1',
  feed: 'gg.feed.v1',
  cpi: 'gg.cpi.v1',
  prices: 'gg.prices.v1',
  devPremium: 'gg.devPremium.v1',
  meta: 'gg.meta.v1',
};

/** `firstOpenAt` starts the 14-day free taste (lib/taste.ts). */
export type Meta = { opens: number; firstOpenAt?: string; reviewAskedAt?: string; alerts?: AlertState };
