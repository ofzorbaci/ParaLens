import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SettingsScreen } from '@/components/profile/settings-screen';
import { quoteLabel } from '@/components/source-line';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, Disclaimer, Row } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { currentPolicyRate } from '@/lib/feed';
import { formatDate, formatMonth, formatRate, formatStamp, formatTL } from '@/lib/format';
import { refreshCpi, refreshFeed, refreshFunds, refreshPrices, rescheduleReminders, useStore } from '@/state/store';

/** Every official figure the app uses, where it came from and how fresh it is. */
export default function DataScreen() {
  const cpi = useStore((s) => s.cpi);
  const priceBook = useStore((s) => s.priceBook);
  const priceError = useStore((s) => s.priceError);
  const feed = useStore((s) => s.feed);
  const feedOrigin = useStore((s) => s.feedOrigin);
  const policy = currentPolicyRate(feed);
  const [status, setStatus] = useState<string>();
  const last = cpi.rows[cpi.rows.length - 1];

  const onRefresh = async () => {
    setStatus('Güncelleniyor…');
    const [ok] = await Promise.all([refreshCpi(), refreshPrices(), refreshFeed(), refreshFunds(true)]);
    await rescheduleReminders();
    setStatus(ok ? 'TÜFE ve fiyatlar güncellendi.' : 'Fiyatlar güncellendi; TÜFE için uygulama içi veri kullanılıyor.');
  };

  return (
    <SettingsScreen title="Veri ve kaynaklar">
      <Card>
        <ThemedText style={styles.cardTitle}>Veri durumu</ThemedText>
        <Row label="Son TÜFE" value={formatMonth(last.month)} />
        <Row label="Yıllık / aylık" value={`${formatRate(last.yoy)} / ${formatRate(last.mom)}`} />
        <Row label="TÜFE kaynağı" value={cpi.live ? 'TCMB (canlı)' : 'Uygulama içi'} />
        <Row label="Politika faizi (TCMB)" value={`${formatRate(policy.rate)} · ${formatDate(policy.from)}’den beri`} />
        <Row
          label="Veri akışı"
          value={`${feedOrigin === 'live' ? 'Güncel' : feedOrigin === 'cached' ? 'Kayıtlı' : 'Uygulama içi'} · ${formatStamp(feed.generatedAt)}`}
        />
        {(
          [
            ['usd', 'Dolar'],
            ['eur', 'Euro'],
            ['gbp', 'Sterlin'],
            ['gold', 'Gram altın'],
          ] as const
        ).map(([key, label]) => {
          const q = priceBook[key];
          return (
            <View key={key}>
              <Row label={label} value={q ? formatTL(q.value, true) : '—'} />
              {q && (
                <ThemedText type="caption" themeColor="textSecondary" style={styles.source}>
                  {quoteLabel(q)}
                  {q.asOf ? ` · ${formatDate(q.asOf)} kuru` : ''}
                </ThemedText>
              )}
            </View>
          );
        })}
        {priceError && (
          <ThemedText type="caption" themeColor="textSecondary">
            Bazı fiyatlar alınamadı: {priceError}
          </ThemedText>
        )}
        <View style={styles.gap} />
        <Button title="Verileri güncelle" kind="secondary" onPress={onRefresh} />
        {status && (
          <ThemedText type="small" themeColor="textSecondary">
            {status}
          </ThemedText>
        )}
      </Card>

      <Card>
        <ThemedText style={styles.cardTitle}>Mevduat stopajı</ThemedText>
        {feed.withholding.tiers.map((t, i) => {
          const prev = feed.withholding.tiers[i - 1]?.maxDays;
          const label =
            t.maxDays === null
              ? `${prev ?? 0} günden uzun`
              : i === 0
                ? `Vadesiz ve ${t.maxDays} güne kadar`
                : `${t.maxDays} güne kadar`;
          return <Row key={label} label={label} value={formatRate(t.rate)} />;
        })}
        {feed.withholding.checkedAt && (
          <ThemedText type="caption" themeColor="textSecondary">
            {formatDate(feed.withholding.checkedAt)} itibarıyla yürürlükte.
          </ThemedText>
        )}
      </Card>

      <Disclaimer text="Kaynaklar: TÜİK, TCMB (EVDS), Avrupa Merkez Bankası, gold-api.com, Finnhub, Alpha Vantage, Dünya Bankası, ENAG · Ayrıntı: Yöntem" />
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  cardTitle: { fontSize: 19, lineHeight: 26, fontWeight: 700 },
  gap: { height: Spacing.one },
  source: { textAlign: 'right' },
});
