import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { openPaywall, useTasteDaysLeft } from '@/components/premium-gate';
import { ThemedText } from '@/components/themed-text';
import { Button, Card } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useMasked } from '@/hooks/use-masked';
import { usePortfolio } from '@/hooks/use-portfolio';
import { useTheme } from '@/hooks/use-theme';
import { defaultWithholding, depositValue, isTlDeposit } from '@/lib/deposit';
import { salaryPower } from '@/lib/budget/month-end';
import { founderYearly } from '@/lib/entitlements';
import { formatMonth, formatPct, formatRate, formatTL, todayISO } from '@/lib/format';
import { assetCode } from '@/lib/lookup';
import { fundVsDeposit, isEven, isMoneyMarket } from '@/lib/money-market';
import { scheduleTrialReport } from '@/lib/notify';
import { loadPlans, type Plan } from '@/lib/purchases';
import { averageRateFor, compoundToSimple } from '@/lib/renew-forward';
import { analyzePortfolio } from '@/lib/returns';
import { fundInfo } from '@/lib/securities';
import { depositGapPerYear, dollarTermsLira, showTrialReport, trialReportAt } from '@/lib/trial-report';
import { usdReal } from '@/lib/usd-real';
import { useBudget } from '@/state/budget';
import { maybeAskForReview, updateSettings, useStore } from '@/state/store';

const FX_GOLD = new Set(['usd', 'eur', 'gbp', 'gold']);

/**
 * "14 günlük karnen": on the last free day and for a week after, the user's own numbers from the
 * free fortnight, then the choice. Closing it is the moment a store review may be asked.
 */
export function TrialReportCard() {
  const theme = useTheme();
  useMasked();
  const firstOpenAt = useStore((s) => s.meta.firstOpenAt);
  const subscribed = useStore((s) => s.premium.active);
  const closed = useStore((s) => !!s.settings.trialReportClosed);
  const prices = useStore((s) => s.prices);
  const feed = useStore((s) => s.feed);
  const left = useTasteDaysLeft();
  const { items, ownItems, ownRate, settings } = usePortfolio();
  const index = useStore((s) => s.cpi.index);
  const txs = useBudget((s) => s.transactions);
  const accounts = useBudget((s) => s.accounts);
  const [plans, setPlans] = useState<Plan[]>([]);
  useEffect(() => {
    loadPlans()
      .then(setPlans)
      .catch(() => setPlans([]));
  }, []);

  // The "karnen hazır" notification for day 14, set once while the free fortnight runs.
  useEffect(() => {
    if (firstOpenAt && !subscribed) void scheduleTrialReport(trialReportAt(firstOpenAt));
  }, [firstOpenAt, subscribed]);

  const own = items.filter((i) => !i.holding.sample);
  if (!showTrialReport(firstOpenAt, new Date(), subscribed, closed) || own.length === 0) return null;

  const fxGold = own.filter((i) => FX_GOLD.has(i.holding.kind));
  const dollars = dollarTermsLira(fxGold.map((i) => ({ analysis: i.analysis, usdReal: usdReal(i.holding, i.analysis, prices, feed) })));
  const funds = own
    .map((i) => {
      const code = i.holding.kind === 'fund' ? assetCode(i.holding.name) : undefined;
      const f = code ? fundInfo(code) : undefined;
      return f && isMoneyMarket(f) ? fundVsDeposit(f, feed.depositRates, i.holding.quantity * f.price) : undefined;
    })
    .filter((x) => x !== undefined);
  const fundGap = funds.reduce((s, r) => s + r.lira, 0);

  // TL deposits against TCMB's average for the same term, both as the yearly simple rate banks quote.
  const today = todayISO();
  const gap = depositGapPerYear(
    own.flatMap(({ holding: h }) => {
      const term = h.termDays ?? 32;
      const average = averageRateFor(feed.depositRates, term);
      return isTlDeposit(h) && h.grossRate !== undefined && average !== undefined
        ? [{ value: depositValue(h, today), grossRate: h.grossRate, withholding: h.withholding ?? defaultWithholding(term), averageRate: compoundToSimple(average, term) }]
        : [];
    }),
  );
  const total = analyzePortfolio(own.map((i) => i.analysis));
  const mine = ownItems && analyzePortfolio(ownItems.filter((i) => !i.holding.sample).map((i) => i.analysis));
  const salary = salaryPower(txs, accounts, prices, settings, index);
  const yearly = plans.find((p) => p.period === 'yearly');
  const lifetime = plans.find((p) => p.period === 'lifetime');

  const close = () => {
    updateSettings({ trialReportClosed: true });
    void maybeAskForReview(true);
  };

  return (
    <Card style={{ borderColor: theme.accent }}>
      <ThemedText style={styles.title}>14 günlük karnen</ThemedText>
      <ThemedText type="caption" themeColor="textSecondary">
        {left > 0 ? 'Ücretsiz dönemin yarın bitiyor. ' : 'Ücretsiz dönemin bitti. '}Aldığın günden bugüne:
      </ThemedText>
      {total && (
        <Line
          label={settings.inflationSource === 'tuik' ? 'Birikimin, TÜFE’ye karşı' : 'Birikimin, senin enflasyonuna karşı'}
          value={`${formatPct(total.real)} · ${total.realGain >= 0 ? '+' : '−'}${formatTL(Math.abs(total.realGain))}`}
          good={total.real >= 0}
        />
      )}
      {mine && ownRate !== undefined && (
        <Line label={`Senin enflasyonuna karşı (${formatRate(ownRate)})`} value={formatPct(mine.real)} good={mine.real >= 0} />
      )}
      {salary && (
        <Line
          label={`Maaşının alım gücü, ${formatMonth(salary.baseMonth)} maaşına göre${salary.provisional ? ' (geçici)' : ''}`}
          value={formatPct(salary.real)}
          good={salary.real >= 0}
        />
      )}
      {dollars !== undefined && (
        <Line
          label="Döviz ve altının, dolar bazında"
          value={dollars >= 0 ? `+${formatTL(dollars)} korudu` : `${formatTL(-dollars)} eridi`}
          good={dollars >= 0}
        />
      )}
      {gap !== undefined && (
        <Line
          label="Mevduatın, TCMB ortalama faizine göre (net)"
          value={isEven(gap) ? 'başa baş' : gap >= 0 ? `yılda ≈ ${formatTL(gap)} fazla` : `yılda ≈ ${formatTL(-gap)} eksik`}
          good={gap >= 0}
        />
      )}
      {funds.length > 0 && (
        <Line
          label="Para piyasası fonun, mevduata göre"
          value={isEven(fundGap) ? 'başa baş' : fundGap >= 0 ? `ayda +${formatTL(fundGap)} önde` : `ayda ${formatTL(-fundGap)} geride`}
          good={fundGap >= 0}
        />
      )}
      {/* Yearly Kurucu and the one-time lifetime price side by side: many do not want a subscription. */}
      <Button
        title={yearly ? `${founderYearly(feed.offer?.launchedAt, today).open ? 'Yıllık Kurucu' : 'Yıllık'} · ${yearly.priceString}` : 'Premium’la devam et'}
        onPress={() => openPaywall(undefined, 'yearly')}
      />
      {lifetime && (
        <Button
          title={`Ömür boyu · ${lifetime.priceString} tek seferlik`}
          kind="secondary"
          onPress={() => openPaywall(undefined, 'lifetime')}
        />
      )}
      <Button title="Kapat" kind="secondary" onPress={close} />
    </Card>
  );
}

function Line({ label, value, good }: { label: string; value: string; good: boolean }) {
  const theme = useTheme();
  return (
    <View style={styles.line}>
      <ThemedText type="small" style={styles.flex}>
        {label}
      </ThemedText>
      <ThemedText type="smallBold" style={{ color: good ? theme.positive : theme.negative }}>
        {value}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 20, lineHeight: 26, fontWeight: 800 },
  flex: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingVertical: 4 },
});
