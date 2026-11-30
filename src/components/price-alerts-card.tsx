import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { usePremium } from '@/components/premium-gate';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, Choice, Field } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { formatTL, parseAmount } from '@/lib/format';
import { newId } from '@/lib/ids';
import { notifyNow, requestNotificationPermission } from '@/lib/notify';
import { ALERT_ASSETS, describeAlert, dueAlerts, type AlertAsset, type PriceAlert } from '@/lib/price-alerts';
import { storeSnapshot, updateSettings, useStore } from '@/state/store';

const NONE: PriceAlert[] = [];

/** Rings due alarms whenever prices refresh. Mounted on Özet, which is always there. */
export function usePriceAlertWatcher() {
  const premium = usePremium();
  const prices = useStore((s) => s.prices);
  // A new alarm is checked at once too, not only at the next price refresh.
  const alertCount = useStore((s) => s.settings.priceAlerts?.length ?? 0);
  useEffect(() => {
    const alerts = storeSnapshot().settings.priceAlerts ?? NONE;
    if (!premium || alertCount === 0) return;
    const due = dueAlerts(alerts, prices);
    if (due.length === 0) return;
    const firedAt = new Date().toISOString();
    const ids = new Set(due.map((d) => d.alert.id));
    updateSettings({ priceAlerts: alerts.map((a) => (ids.has(a.id) ? { ...a, firedAt } : a)) });
    for (const d of due) void notifyNow(d.title, d.body, '/araclar');
  }, [premium, prices, alertCount]);
}

/** Döviz ve altın alarmı: set, list and remove. */
export function PriceAlertsCard() {
  const alerts = useStore((s) => s.settings.priceAlerts) ?? NONE;
  const prices = useStore((s) => s.prices);
  const [asset, setAsset] = useState<AlertAsset>('usd');
  const [above, setAbove] = useState('above');
  const [price, setPrice] = useState('');
  const amount = parseAmount(price);
  const now = prices[asset];

  const add = async () => {
    if (!amount || amount <= 0) return;
    if (Platform.OS !== 'web') await requestNotificationPermission();
    updateSettings({ priceAlerts: [...alerts, { id: newId(), asset, above: above === 'above', price: amount }] });
    setPrice('');
  };
  const remove = (id: string) => updateSettings({ priceAlerts: alerts.filter((a) => a.id !== id) });

  return (
    <Card>
      <ThemedText style={styles.title}>Döviz ve altın alarmı</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Belirlediğin fiyata gelince haber verelim. Fiyatlar uygulama açıldığında ve açıkken güncellenir; alarm o anda
        bir kez çalar.
      </ThemedText>
      <Choice options={ALERT_ASSETS} value={asset} onChange={setAsset} />
      <Choice
        options={[
          { value: 'above', label: 'Üstüne çıkınca' },
          { value: 'below', label: 'Altına inince' },
        ]}
        value={above}
        onChange={setAbove}
      />
      <Field
        label={now ? `Fiyat (şu an ${formatTL(now, true)})` : 'Fiyat'}
        prefix="₺"
        keyboardType="decimal-pad"
        decimals={2}
        value={price}
        onChangeText={setPrice}
      />
      <Button title="Alarm kur" disabled={!amount || amount <= 0} onPress={() => void add()} />
      {alerts.map((a) => (
        <View key={a.id} style={styles.row}>
          <ThemedText type="small" style={styles.flex}>
            {describeAlert(a)}
            {a.firedAt ? ' · çaldı' : ''}
          </ThemedText>
          <Button title="Sil" kind="secondary" compact onPress={() => remove(a.id)} />
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 19, lineHeight: 26, fontWeight: 700 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1 },
});
