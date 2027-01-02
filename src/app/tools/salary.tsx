import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DateField } from '@/components/date-field';
import { ThemedText } from '@/components/themed-text';
import { DotGrid } from '@/components/tools/dot-grid';
import { Card, Disclaimer, Field, IconButton, Pct, Row, Screen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useMasked } from '@/hooks/use-masked';
import { useTheme } from '@/hooks/use-theme';
import { formatMonth, formatPct, formatTL, parseAmount, todayISO } from '@/lib/format';
import { raiseReal, salaryErosion } from '@/lib/salary';
import { useStore } from '@/state/store';

/** How far a salary has melted since the last raise, and whether an offered raise makes up for it. */
export default function SalaryScreen() {
  useMasked();
  const theme = useTheme();
  const settings = useStore((s) => s.calcSettings);
  const index = useStore((s) => s.cpi.index);
  const [salary, setSalary] = useState('');
  const [raiseDate, setRaiseDate] = useState<string>();
  const [offer, setOffer] = useState('');
  const today = todayISO();
  const amount = parseAmount(salary);
  const result = amount && raiseDate ? salaryErosion(amount, raiseDate, today, settings, index) : undefined;
  const raise = parseAmount(offer);
  const offered = result && raise !== undefined ? raiseReal(raise / 100, result.raiseNeeded) : undefined;

  return (
    <Screen tabs={false}>
      <View style={styles.header}>
        <IconButton name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} label="Geri" onPress={() => (router.canGoBack() ? router.back() : router.replace('/araclar'))} />
        <ThemedText style={styles.title}>Maaşın ne kadar eridi?</ThemedText>
      </View>

      <Card style={styles.form}>
        <Field label="Aylık net maaş" prefix="₺" keyboardType="decimal-pad" placeholder="50.000" value={salary} onChangeText={setSalary} />
        <DateField label="Son zam tarihi" value={raiseDate} onChange={setRaiseDate} max={today} />
      </Card>

      {amount && result && (
        <>
          <View style={[styles.hero, { backgroundColor: theme.hero }]}>
            <ThemedText type="small" style={{ color: theme.heroMuted }}>
              Aynı alım gücü için gereken zam
            </ThemedText>
            <ThemedText style={[styles.big, { color: theme.heroText }]}>{formatPct(result.raiseNeeded, false)}</ThemedText>
            <DotGrid left={100 / (1 + result.raiseNeeded)} />
            <ThemedText type="smallBold" style={{ color: theme.heroText }}>
              Maaşının her 100 lirası, zam ayının {Math.round(100 / (1 + result.raiseNeeded))} lirası kadar alıyor.
            </ThemedText>
            {!result.inflation.complete && settings.inflationSource === 'tuik' && (
              <ThemedText type="caption" style={{ color: theme.heroMuted }}>
                TÜFE {formatMonth(index.last)} verisine kadar hesaplandı.
              </ThemedText>
            )}
          </View>

          <Card>
            <Row label="Gereken maaş" value={formatTL(result.needed)} strong />
            <Row label="Her ay kaybettiğin alım gücü" value={formatTL(result.monthlyLoss)} strong />
          </Card>

          <Card>
            <ThemedText style={styles.cardTitle}>Teklif edilen zam yeter mi?</ThemedText>
            <Field label="Zam oranı" suffix="%" keyboardType="decimal-pad" placeholder="25" value={offer} onChangeText={setOffer} />
            {offered !== undefined && raise !== undefined && (
              <>
                <View style={styles.verdict}>
                  <ThemedText type="smallBold" style={styles.flex}>
                    {Math.abs(offered) < 0.0005 ? 'Tam yetiyor: alım gücün aynı kalır' : offered > 0 ? 'Yetiyor: alım gücün artar' : 'Yetmiyor: alım gücün düşük kalır'}
                  </ThemedText>
                  <Pct ratio={offered} size={26} />
                </View>
                <Row label="Yeni maaşın" value={formatTL(amount * (1 + raise / 100))} strong />
              </>
            )}
          </Card>
        </>
      )}

      <Disclaimer />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  title: { fontSize: 24, lineHeight: 30, fontWeight: 800, flex: 1 },
  form: { gap: Spacing.three },
  hero: { borderRadius: 24, padding: Spacing.four, gap: Spacing.two },
  big: { fontSize: 44, lineHeight: 54, fontWeight: 800 },
  cardTitle: { fontSize: 19, lineHeight: 26, fontWeight: 700 },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
});
