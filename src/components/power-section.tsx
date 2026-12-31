import { useIsFocused } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CompareCard } from '@/components/compare-card';
import { DateField } from '@/components/date-field';
import { PowerChart } from '@/components/power-chart';
import { ThemedText } from '@/components/themed-text';
import { PremiumGate } from '@/components/premium-gate';
import { Card, Field, Pct, Radius, Row } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { usePowerSeries } from '@/hooks/use-portfolio';
import { useMasked } from '@/hooks/use-masked';
import { useTheme } from '@/hooks/use-theme';
import { isLaunched } from '@/lib/entitlements';
import { formatMonth, formatPct, formatRate, formatTL, parseAmount, todayISO } from '@/lib/format';
import { salaryErosion } from '@/lib/salary';
import { depositTerms, scenarioReal } from '@/lib/scenario';
import { useStore } from '@/state/store';

/** What used to be the Alım gücü tab: the purchasing-power chart, comparisons, scenario and salary. */
export function PowerSection() {
  const series = usePowerSeries();
  const yearBack = series && series.points.length >= 12;

  return (
    <>
      <ThemedText style={styles.section}>Alım gücün</ThemedText>
      <ThemedText type="caption" themeColor="textSecondary">
        {yearBack ? 'Son 12 ay' : 'İlk yatırımdan bu yana'}
      </ThemedText>
      {series ? (
        <PremiumGate feature="powerChart" pitch="Birikiminin ay ay gerçek değeri.">
          <PowerCard series={series} />
        </PremiumGate>
      ) : (
        <EmptyPower />
      )}
      <PremiumGate feature="benchmarks" pitch="Birikimini dolar, altın, BIST 100 ve mevduatla aynı grafikte kıyasla.">
        <CompareCard />
      </PremiumGate>
      {isLaunched('scenario') && (
        <PremiumGate feature="scenario" pitch="Enflasyon farklı gelirse mevduatın ne kazandırır?">
          <ScenarioCard />
        </PremiumGate>
      )}
      <SalaryCard />
    </>
  );
}

function EmptyPower() {
  return (
    <Card>
      <ThemedText type="small" themeColor="textSecondary">
        Varlık ekledikçe alım gücün burada görünecek.
      </ThemedText>
    </Card>
  );
}

function PowerCard({ series }: { series: NonNullable<ReturnType<typeof usePowerSeries>> }) {
  const theme = useTheme();
  useMasked();
  const last = series.points[series.points.length - 1];
  // Every tab is mounted at launch: the line waits until this one is opened.
  const focused = useIsFocused();
  return (
    <Card>
      {series.points.length < 2 && (
      <ThemedText style={styles.sentence}>
        Hesabında <ThemedText style={[styles.sentence, styles.bold]}>{formatTL(last.nominal)}</ThemedText> görünüyor.{' '}
        {formatMonth(series.start)} fiyatlarıyla bu,{' '}
        <ThemedText style={[styles.sentence, styles.bold, { color: theme.accent }]}>{formatTL(last.real)}</ThemedText>{' '}
        ediyor.
      </ThemedText>
      )}
      {series.points.length > 1 ? (
        <>
          <PowerChart points={series.points} visible={focused} />
          <ThemedText type="caption" themeColor="textSecondary">
            Gerçek alım gücü {formatMonth(series.start)} fiyatlarıyla.
          </ThemedText>
        </>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          Grafik için en az bir ay geçmesi gerekiyor.
        </ThemedText>
      )}
      {series.estimated && (
        <ThemedText type="caption" themeColor="textSecondary">
          Hisse ve fonlarda ara aylar alış ile bugünkü fiyat arasında tahmin edilmiştir.
        </ThemedText>
      )}
    </Card>
  );
}

function ScenarioCard() {
  const theme = useTheme();
  const holdings = useStore((s) => s.holdings);
  const lastYoy = useStore((s) => s.cpi.rows[s.cpi.rows.length - 1].yoy);
  const expectations = useStore((s) => s.feed.expectations);
  const terms = depositTerms(holdings);
  const options = [
    { key: 'market', label: 'Piyasa beklentisi', cpi: expectations.next12m.market },
    { key: 'now', label: 'Bugünkü yıllık', cpi: lastYoy },
    { key: 'household', label: 'Hanehalkı beklentisi', cpi: expectations.next12m.household },
  ];
  const [selected, setSelected] = useState('market');

  return (
    <Card>
      <View style={styles.cardHead}>
        <ThemedText style={styles.cardTitle}>Senaryo: önümüzdeki 12 ay</ThemedText>
        <View style={[styles.badge, { backgroundColor: theme.info }]}>
          <ThemedText style={[styles.badgeText, { color: theme.infoText }]}>PREMIUM</ThemedText>
        </View>
      </View>
      <ThemedText type="caption" themeColor="textSecondary">
        Enflasyon şu olursa, aynı faizle mevduatın:
      </ThemedText>
      <View style={styles.options}>
        {options.map((o) => {
          const on = o.key === selected;
          return (
            <Pressable
              key={o.key}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => setSelected(o.key)}
              style={[
                styles.option,
                {
                  borderColor: on ? theme.accent : theme.border,
                  borderWidth: on ? 2 : 1,
                  backgroundColor: on ? theme.info : theme.backgroundElement,
                },
              ]}>
              <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1} adjustsFontSizeToFit>
                TÜFE {formatRate(o.cpi)}
              </ThemedText>
              <Pct ratio={scenarioReal(terms, o.cpi)} size={22} />
            </Pressable>
          );
        })}
      </View>
      <ThemedText type="caption" themeColor="textSecondary">
        {options.find((o) => o.key === selected)!.label}
        {selected === 'now' ? ' (TÜİK)' : ` (TCMB, ${formatMonth(expectations.month)} anketi)`} ·{' '}
        {terms.fromPortfolio ? 'Mevduatların' : 'Örnek mevduat'}: brüt {formatRate(terms.grossRate)}, {terms.termDays} gün
        vade, {formatRate(terms.withholding)} stopaj
      </ThemedText>
      <ThemedText type="caption" themeColor="textSecondary">
        Bu bir hesaplamadır, öneri değildir. Beta süresince ücretsiz.
      </ThemedText>
    </Card>
  );
}

function SalaryCard() {
  useMasked();
  const settings = useStore((s) => s.calcSettings);
  const index = useStore((s) => s.cpi.index);
  const [salary, setSalary] = useState('');
  const [raiseDate, setRaiseDate] = useState<string>();
  const today = todayISO();
  const amount = parseAmount(salary);
  const result = amount && raiseDate ? salaryErosion(amount, raiseDate, today, settings, index) : undefined;

  return (
    <Card>
      <ThemedText style={styles.cardTitle}>Maaşın ne kadar eridi?</ThemedText>
      <ThemedText type="caption" themeColor="textSecondary">
        Son zammından beri maaşın değişmediyse, aynı parayla bugün ne alabildiğini gör.
      </ThemedText>
      <Field label="Aylık net maaş" prefix="₺" keyboardType="decimal-pad" placeholder="50.000" value={salary} onChangeText={setSalary} />
      <DateField label="Son zam tarihi" value={raiseDate} onChange={setRaiseDate} max={today} />
      {result && (
        <View style={styles.result}>
          <Row label="Zam ayı fiyatlarıyla bugünkü değeri" value={formatTL(result.realValue)} strong />
          <Row label="Her ay kaybettiğin alım gücü" value={formatTL(result.monthlyLoss)} />
          <Row label="Aynı alım gücü için gereken maaş" value={formatTL(result.needed)} strong />
          <Row label="Gereken zam" value={formatPct(result.raiseNeeded)} />
          {!result.inflation.complete && settings.inflationSource === 'tuik' && (
            <ThemedText type="caption" themeColor="textSecondary">
              TÜFE {formatMonth(index.last)} verisine kadar hesaplandı.
            </ThemedText>
          )}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: 22, lineHeight: 28, fontWeight: 800, marginTop: Spacing.two },
  sentence: { fontSize: 18, lineHeight: 27 },
  bold: { fontWeight: 700 },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.two },
  cardTitle: { fontSize: 19, lineHeight: 26, fontWeight: 700, flexShrink: 1 },
  badge: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontSize: 12, fontWeight: 800, letterSpacing: 0.5 },
  options: { flexDirection: 'row', gap: 10 },
  option: { flex: 1, borderRadius: Radius.inner, paddingVertical: 14, paddingHorizontal: 6, alignItems: 'center', gap: 4 },
  result: { gap: Spacing.two, marginTop: Spacing.two },
});
