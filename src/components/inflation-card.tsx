import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { usePremium } from '@/components/premium-gate';
import { ThemedText } from '@/components/themed-text';
import { Card, Choice, Field } from '@/components/ui';
import { parseAmount } from '@/lib/format';
import type { InflationSource } from '@/lib/types';
import { updateSettings, useStore } from '@/state/store';

const num = (n: number | undefined) => (n === undefined ? '' : String(Math.round(n * 100) / 100).replace('.', ','));

/**
 * The yardstick. Anyone can enter an ENAG/personal rate and see it as the second mark on the
 * summary's dial; applying it to every holding is Premium.
 */
export function InflationCard() {
  const premium = usePremium();
  const settings = useStore((s) => s.settings);
  const [rate, setRate] = useState(settings.customAnnualRate ? num(settings.customAnnualRate) : '');

  // "Benim oranım": switch to it when it exists and Premium allows; otherwise work it out first.
  const choose = (source: InflationSource) => {
    if (source === 'tuik') return updateSettings({ inflationSource: 'tuik' });
    if (premium && settings.customAnnualRate > 0) return updateSettings({ inflationSource: 'custom' });
    router.push('/my-inflation');
  };

  return (
    <Card>
      <ThemedText style={styles.title}>Enflasyon ölçüsü</ThemedText>
      <ThemedText type="caption" themeColor="textSecondary">
        Hesaplarda hangi enflasyon kullanılsın?
      </ThemedText>
      <Choice<InflationSource>
        options={[
          { value: 'tuik', label: 'TÜİK (resmi)' },
          { value: 'custom', label: 'Benim oranım' },
        ]}
        value={premium ? settings.inflationSource : 'tuik'}
        onChange={choose}
      />

      <Field
        label="Kendi oranın (ör. ENAG)"
        suffix="%"
        keyboardType="decimal-pad"
        placeholder="ör. 60"
        value={rate}
        onChangeText={(t) => {
          setRate(t);
          const n = parseAmount(t);
          if (t.trim() === '') updateSettings({ customAnnualRate: 0 });
          else if (n !== undefined && n < 1000) updateSettings({ customAnnualRate: n });
        }}
        hint={
          premium
            ? 'Özet’teki kadranda ikinci işaret olur.'
            : 'Özet’teki kadranda ikinci işaret olur. Tüm hesaplarda kullanmak Premium.'
        }
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 19, lineHeight: 26, fontWeight: 700 },
});
