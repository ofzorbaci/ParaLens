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
import { formatPct, formatTL, todayISO } from '@/lib/format';
import { assetCode } from '@/lib/lookup';
import { fundVsDeposit, isMoneyMarket } from '@/lib/money-market';
import { scheduleTrialReport } from '@/lib/notify';
import { loadPlans, type Plan } from '@/lib/purchases';
import { averageRateFor, compoundToSimple } from '@/lib/renew-forward';
import { fundInfo } from '@/lib/securities';
import { dollarTermsLira, missedPerYear, showTrialReport, trialReportAt } from '@/lib/trial-report';
import { usdReal } from '@/lib/usd-real';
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
  const { items, total } = usePortfolio();
  const offers = useStore((s) => s.settings.bankOffers);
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

  // TL deposits against the best of the 32-day average and the offers the user typed.
  const today = todayISO();
  const deposits = own
    .filter((i) => isTlDeposit(i.holding) && i.holding.grossRate !== undefined)
    .map((i) => ({
      value: depositValue(i.holding, today),
      grossRate: i.holding.grossRate!,
      withholding: i.holding.withholding ?? defaultWithholding(i.holding.termDays ?? 32),
    }));
  const average = averageRateFor(feed.depositRates, 32);
  const candidates = [...(average === undefined ? [] : [compoundToSimple(average, 32)]), ...(offers ?? []).map((o) => o.rate)];
  const missed = deposits.length > 0 ? missedPerYear(deposits, candidates.length ? Math.max(...candidates) : undefined) : 0;
  const yearly = plans.find((p) => p.period === 'yearly');
  const lifetime = plans.find((p) => p.period === 'lifetime');

  const close = () => {
    updateSettings({ trialReportClosed: true });
    void maybeAskForReview(true);
  };

  return (
    <Card style={{ borderColor: theme.accent }}>
      <ThemedText style={styles.title}>14 günlük karnen</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {left > 0 ? 'Ücretsiz dönemin yarın bitiyor. ' : 'Ücretsiz dönemin bitti. '}İki haftada ParaLens’in senin
        rakamlarınla gösterdikleri:
      </ThemedText>
      {total && (
        <Line
          label="Birikimin enflasyona karşı"
          value={`${formatPct(total.real)} · ${total.realGain >= 0 ? '+' : '−'}${formatTL(Math.abs(total.realGain))}`}
          good={total.real >= 0}
        />
      )}
      {dollars !== undefined && (
        <Line
          label="Döviz ve altının, dolar bazında"
          value={dollars >= 0 ? `+${formatTL(dollars)} korudu` : `${formatTL(-dollars)} eridi`}
          good={dollars >= 0}
        />
      )}
      {missed > 0 && (
        <Line label="Mevduatın, en iyi faizle karşılaştırınca" value={`yılda ≈ ${formatTL(missed)} kaçırıyorsun`} good={false} />
      )}
      {funds.length > 0 && (
        <Line
          label="Para piyasası fonun, mevduata göre"
          value={fundGap >= 0 ? `ayda +${formatTL(fundGap)} önde` : `ayda ${formatTL(-fundGap)} geride`}
          good={fundGap >= 0}
        />
      )}
      <ThemedText type="small" themeColor="textSecondary">
        Premium’la bunları her ay, kalem kalem ve lira lira görmeye devam edersin; vade gününde banka teklifleri ve
        döviz ile altın alarmları da açık kalır.
      </ThemedText>
      {/* Yearly Kurucu and the one-time lifetime price side by side: many do not want a subscription. */}
      <Button
        title={yearly ? `Yıllık Kurucu · ${yearly.priceString}` : 'Premium’la devam et'}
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
