import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Appear } from '@/components/appear';
import { ImportButtons } from '@/components/import-buttons';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, Choice, Field, Pct } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useMasked } from '@/hooks/use-masked';
import { useTheme } from '@/hooks/use-theme';
import { formatTL, parseAmount, todayISO } from '@/lib/format';
import { analyzeHolding } from '@/lib/returns';
import { QUICK_PERIODS, quickStartDate, samplePortfolio } from '@/lib/samples';
import type { Holding } from '@/lib/types';
import { scheduleBudgetNudge } from '@/lib/notify';
import { newId } from '@/lib/ids';
import { addHoldings, saveHolding, updateSettings, useStore } from '@/state/store';

const privacyUrl = (Constants.expoConfig?.extra?.legal as { privacyUrl?: string } | undefined)?.privacyUrl;

/**
 * The first screen a new user sees: one deposit in three fields and the answer right away,
 * or an example portfolio clearly marked as such.
 */
export function QuickStart() {
  const theme = useTheme();
  const settings = useStore((s) => s.calcSettings);
  useMasked();
  const index = useStore((s) => s.cpi.index);
  const prices = useStore((s) => s.prices);
  const [amount, setAmount] = useState('');
  const [gross, setGross] = useState('');
  const [term, setTerm] = useState('32');
  const [months, setMonths] = useState<string>('12');
  const savedEnag = useStore((s) => s.settings.customAnnualRate);
  const [enag, setEnag] = useState(savedEnag ? String(savedEnag).replace('.', ',') : '');
  // The result is recalculated on every key; it slides in only the first time it is shown.
  const [resultShown, setResultShown] = useState(false);
  const today = todayISO();

  const principal = parseAmount(amount);
  const rate = parseAmount(gross);
  const days = parseAmount(term);
  const holding: Holding | undefined =
    principal && rate !== undefined && days
      ? {
          id: newId(),
          kind: 'deposit',
          name: 'TL mevduat',
          buyDate: quickStartDate(today, Number(months)),
          quantity: 1,
          unitCost: principal,
          grossRate: rate,
          termDays: Math.round(days),
        }
      : undefined;
  const result = holding ? analyzeHolding(holding, today, prices, settings, index) : undefined;
  const enagRate = parseAmount(enag);
  // The same deposit against ENAG (or the user's own rate): the second yardstick, free.
  const enagResult =
    holding && enagRate ? analyzeHolding(holding, today, prices, { ...settings, inflationSource: 'custom', customAnnualRate: enagRate }, index) : undefined;

  return (
    <>
      {/* KVKK notice, not consent: nothing here is processed on consent, so there is no checkbox. */}
      {!!privacyUrl && (
        <Pressable accessibilityRole="link" hitSlop={10} onPress={() => WebBrowser.openBrowserAsync(privacyUrl)}>
          <ThemedText type="small" themeColor="textSecondary">
            Varlıkların ve harcamaların telefonunda kalır.{' '}
            <ThemedText type="small" style={{ color: theme.accent }}>
              KVKK aydınlatma metni ›
            </ThemedText>
          </ThemedText>
        </Pressable>
      )}

      {/* The lens that sells: the household budget's own inflation comes first, savings second. */}
      <Card>
        <ThemedText style={styles.title}>Hangi harcaman enflasyonunu yükseltiyor?</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Harcamalarından sana özel enflasyonu hesaplayalım. Hesap açman gerekmez.
        </ThemedText>
        <Button title="Kendi enflasyonumu hesapla" onPress={() => router.push('/my-inflation')} />
        <Button title="Harcamalarımı gir" kind="secondary" onPress={() => router.push('/butce')} />
      </Card>

      <Card>
        <ThemedText style={styles.title}>Birikimin enflasyonu yeniyor mu?</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Mevduatını gir, TÜFE’ye ve ENAG’a karşı gerçekte ne kazandığını 30 saniyede gör.
        </ThemedText>
        <Field label="Mevduattaki tutar" prefix="₺" keyboardType="decimal-pad" placeholder="100.000" value={amount} onChangeText={setAmount} />
        <View style={styles.pair}>
          <Field style={styles.flex} label="Yıllık brüt faiz" prefix="%" keyboardType="decimal-pad" placeholder="42" value={gross} onChangeText={setGross} />
          <Field style={styles.flex} label="Vade" suffix="gün" keyboardType="number-pad" value={term} onChangeText={setTerm} />
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          Ne zamandır bu hesapta?
        </ThemedText>
        <Choice options={QUICK_PERIODS.map((p) => ({ value: String(p.months), label: p.label }))} value={months} onChange={setMonths} />

        <Field
          label="ENAG ya da kendi yıllık oranın (isteğe bağlı)"
          suffix="%"
          keyboardType="decimal-pad"
          placeholder="ör. 60"
          value={enag}
          onChangeText={setEnag}
        />

        {result?.real !== undefined && result.realGain !== undefined && (
          <Appear
            entrance="rise"
            play={!resultShown}
            onLayout={() => setResultShown(true)}
            style={[styles.result, { backgroundColor: theme.info }]}>
            <ThemedText type="small" style={{ color: theme.infoText }}>
              Bugünün lirasıyla
            </ThemedText>
            <View style={styles.resultRow}>
              <Pct ratio={result.real} size={30} />
              <ThemedText style={[styles.verdict, { color: theme.infoText }]}>
                {result.real >= 0 ? 'kazandın' : 'kaybettin'}
              </ThemedText>
            </View>
            <ThemedText type="small" style={{ color: theme.infoText }}>
              {result.realGain >= 0
                ? `Alım gücün ${formatTL(result.realGain)} arttı.`
                : `Alım gücün ${formatTL(-result.realGain)} eridi; faiz enflasyonu karşılamadı.`}{' '}
              (TÜFE’ye göre)
            </ThemedText>
            {enagResult?.real !== undefined && (
              <ThemedText type="small" style={{ color: theme.infoText }}>
                ENAG / senin oranınla (%{String(enagRate).replace('.', ',')}):{' '}
                <ThemedText type="smallBold" style={{ color: theme.infoText }}>
                  {enagResult.real >= 0 ? '+' : '−'}%{Math.abs(enagResult.real * 100).toFixed(1).replace('.', ',')}
                </ThemedText>
              </ThemedText>
            )}
          </Appear>
        )}

        <Button
          title="Kaydet ve devam et"
          disabled={!holding}
          onPress={() => {
            if (!holding) return;
            saveHolding(holding);
            if (enagRate) updateSettings({ customAnnualRate: enagRate });
            void scheduleBudgetNudge();
          }}
        />
        <ImportButtons />
        <Button
          title="Örnek birikimle dene"
          kind="secondary"
          onPress={() => addHoldings(samplePortfolio(today, newId))}
        />
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 22, lineHeight: 28, fontWeight: 800 },
  pair: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
  result: { borderRadius: 16, padding: Spacing.three, gap: 4 },
  resultRow: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two },
  verdict: { fontSize: 18, fontWeight: 700 },
});
