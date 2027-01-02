import { useEffect, useMemo, useState } from 'react';

import { personalInflation } from '@/lib/budget/personal-inflation';
import { todayISO } from '@/lib/format';
import { compareAlternatives } from '@/lib/benchmark';
import { currencyBenchmark, fetchTryRateSeries } from '@/lib/fx';
import { analyzeHolding, analyzePortfolio, summarizeByKind } from '@/lib/returns';
import { depositTerms } from '@/lib/scenario';
import { marketHistory, purchasingPowerSeries, windowStart, type FxHistory } from '@/lib/series';
import { isCurrencyKind } from '@/lib/types';
import { useBudget } from '@/state/budget';
import { useStore } from '@/state/store';

/** The user's own yearly inflation, %: what they set, else what their spending or five answers say. */
function useOwnRate(): number | undefined {
  const set = useStore((s) => s.settings.customAnnualRate);
  const basket = useStore((s) => s.settings.basket);
  const groups = useStore((s) => s.feed.cpiGroups);
  const officialYoy = useStore((s) => s.cpi.rows[s.cpi.rows.length - 1].yoy);
  const rates = useStore((s) => s.prices);
  const txs = useBudget((s) => s.transactions);
  const accounts = useBudget((s) => s.accounts);
  const today = todayISO();
  return useMemo(() => {
    if (set > 0) return set;
    const p = personalInflation({ txs, accounts, rates, today, groups, basket, officialYoy });
    return p.source === 'none' ? undefined : Math.round(p.rate * 100) / 100;
  }, [set, txs, accounts, rates, today, groups, basket, officialYoy]);
}

export function usePortfolio() {
  const holdings = useStore((s) => s.holdings);
  const settings = useStore((s) => s.calcSettings);
  const own = useOwnRate();
  const index = useStore((s) => s.cpi.index);
  const prices = useStore((s) => s.prices);
  // Fund and stock prices come with the feed; a new feed must re-run the analysis.
  const securities = useStore((s) => s.feed.securities);
  const funds = useStore((s) => s.funds);
  const today = todayISO();

  return useMemo(() => {
    const items = holdings
      .map((h) => ({ holding: h, analysis: analyzeHolding(h, today, prices, settings, index) }))
      .sort((a, b) => b.holding.buyDate.localeCompare(a.holding.buyDate));
    // The user's own inflation as a second yardstick: the free second mark on the dial.
    const ownRate = settings.inflationSource === 'tuik' ? own : undefined;
    const ownItems =
      ownRate === undefined
        ? undefined
        : holdings.map((h) => ({ holding: h, analysis: analyzeHolding(h, today, prices, { ...settings, inflationSource: 'custom', customAnnualRate: ownRate }, index) }));
    return {
      items,
      ownItems,
      ownTotal: ownItems && analyzePortfolio(ownItems.map((i) => i.analysis)),
      ownRate,
      total: analyzePortfolio(items.map((i) => i.analysis)),
      byKind: summarizeByKind(items),
      cpiLast: index.last,
      settings,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdings, settings, own, index, prices, securities, funds, today]);
}

/** Monthly "what the account shows" vs "what it buys", over the last 12 months. */
export function usePowerSeries() {
  const holdings = useStore((s) => s.holdings);
  const settings = useStore((s) => s.calcSettings);
  const index = useStore((s) => s.cpi.index);
  const prices = useStore((s) => s.prices);
  const markets = useStore((s) => s.feed.markets);
  const funds = useStore((s) => s.funds);
  const today = todayISO();
  const [fx, setFx] = useState<{ key: string; data: FxHistory }>({ key: '', data: {} });

  const currencies = [...new Set(holdings.map((h) => (h.kind === 'deposit' ? h.depositCurrency : h.kind)))].filter(isCurrencyKind);
  const from = holdings.length ? `${windowStart(holdings, today)}-01` : today;
  const key = `${currencies.join(',')}:${from}:${today}`;

  useEffect(() => {
    if (currencies.length === 0) return;
    let cancelled = false;
    Promise.allSettled(currencies.map((c) => fetchTryRateSeries(c, from, today))).then((results) => {
      if (cancelled) return;
      const data: FxHistory = {};
      results.forEach((r, i) => {
        if (r.status === 'fulfilled') data[currencies[i]] = r.value;
      });
      setFx({ key, data });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return useMemo(
    // Month-end history from the feed (gold, and currencies while offline); daily rates win.
    () => purchasingPowerSeries(holdings, today, prices, { ...marketHistory(markets), ...(fx.key === key ? fx.data : {}) }, settings, index),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [holdings, today, prices, fx, key, settings, index, markets, funds],
  );
}

/** The portfolio against "kept it in dollars" and "kept it in a deposit". */
export function useAlternatives() {
  const { items } = usePortfolio();
  const holdings = useStore((s) => s.holdings);
  const today = todayISO();
  const priced = items.filter((i) => i.analysis.value !== undefined && i.analysis.cost > 0);
  const key = priced.map((i) => `${i.holding.id}:${i.holding.buyDate}:${i.analysis.cost}`).join('|');
  const [usd, setUsd] = useState<{ key: string; value?: number }>({ key: '' });

  useEffect(() => {
    if (priced.length === 0) return;
    let cancelled = false;
    Promise.all(priced.map((i) => currencyBenchmark('usd', i.analysis.cost, i.holding.buyDate)))
      .then((xs) => !cancelled && setUsd({ key, value: xs.reduce((a, b) => a + b, 0) }))
      .catch(() => !cancelled && setUsd({ key }));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const terms = depositTerms(holdings);
  return {
    terms,
    loading: priced.length > 0 && usd.key !== key,
    list: compareAlternatives(items, usd.key === key ? usd.value : undefined, terms, today),
  };
}
