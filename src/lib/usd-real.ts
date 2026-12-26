// Real return in dollars: what the holding is worth in USD today against what it cost in USD,
// deflated by US inflation. A dollar kept under the mattress loses here too.

import { monthOf } from './cpi';
import type { Feed } from './feed-types';
import { valueAt } from './renew';
import type { HoldingAnalysis } from './returns';
import type { Holding, LivePrices } from './types';

export function usdReal(
  h: Holding,
  a: Pick<HoldingAnalysis, 'cost' | 'value' | 'income'>,
  prices: LivePrices,
  feed: Pick<Feed, 'markets' | 'usCpi'>,
): number | undefined {
  const usdNow = prices.usd;
  const cpi = feed.usCpi?.rows;
  if (a.value === undefined || !usdNow || !cpi?.length || a.cost <= 0) return undefined;
  const buyMonth = monthOf(h.buyDate);
  // A dollar holding's (or dollar deposit's) cost in dollars is exact; anything else is converted at the buy month's rate.
  const inDollars = h.kind === 'usd' || (h.kind === 'deposit' && h.depositCurrency === 'usd');
  const usdThen = inDollars ? undefined : feed.markets && valueAt(feed.markets.usdTry, buyMonth);
  // US stocks, ETFs and crypto bought in dollars: the dollar cost is known exactly too.
  const costUsd = inDollars ? h.quantity : h.usdUnitCost ? h.quantity * h.usdUnitCost : usdThen ? a.cost / usdThen : undefined;
  if (!costUsd) return undefined;
  const cpiThen = valueAt(cpi, buyMonth) ?? cpi[0].value;
  const cpiNow = cpi[cpi.length - 1].value;
  return (a.value + (a.income ?? 0)) / usdNow / costUsd / (cpiNow / cpiThen) - 1;
}
