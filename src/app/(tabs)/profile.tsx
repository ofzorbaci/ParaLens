import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { PremiumCard } from '@/components/premium-card';
import { MemberCard } from '@/components/profile/member-card';
import { ProtectionCard } from '@/components/profile/protection-card';
import { SettingGroup, SettingRow } from '@/components/profile/setting-row';
import { ThemedText } from '@/components/themed-text';
import { Choice, Disclaimer, Screen, ScreenHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { formatMonth, formatRate } from '@/lib/format';
import { bugReportUrl, SUPPORT_EMAIL } from '@/lib/support';
import { updateSettings, useStore } from '@/state/store';

/** Who the user is to ParaLens, how safe their records are, and the way to every setting. */
export default function ProfileScreen() {
  const settings = useStore((s) => s.settings);
  const calcSource = useStore((s) => s.calcSettings.inflationSource);
  const cpi = useStore((s) => s.cpi);
  const priceBook = useStore((s) => s.priceBook);
  const priceError = useStore((s) => s.priceError);
  const holdings = useStore((s) => s.allHoldings);
  const [status, setStatus] = useState<string>();
  const last = cpi.rows[cpi.rows.length - 1];
  const reminders = [settings.notifyCpi, settings.notifyRate, settings.notifyMaturity].filter(Boolean).length;

  const reportBug = () =>
    Linking.openURL(
      bugReportUrl({
        appVersion: Constants.expoConfig?.version ?? '?',
        platform: `${Platform.OS} ${Platform.Version}`,
        device: Device.modelName ?? undefined,
        settings,
        cpiLast: last.month,
        cpiLive: cpi.live,
        priceBook,
        priceError,
        holdings,
      }),
    ).catch(() => setStatus(`E-posta uygulaması açılamadı. ${SUPPORT_EMAIL} adresine yazabilirsin.`));

  return (
    <Screen>
      <ScreenHeader title="Profil" />

      <MemberCard />
      <ProtectionCard />
      <PremiumCard />

      <SettingGroup title="Uygulama">
        {/* The web preview follows the browser; only the phone can be told otherwise. */}
        {Platform.OS !== 'web' && (
          <View style={styles.look}>
            <ThemedText style={styles.lookTitle}>Görünüm</ThemedText>
            <Choice
              options={[
                { value: 'auto', label: 'Otomatik' },
                { value: 'light', label: 'Açık' },
                { value: 'dark', label: 'Koyu' },
              ]}
              value={settings.theme ?? 'auto'}
              onChange={(v) => updateSettings({ theme: v === 'auto' ? undefined : v })}
            />
          </View>
        )}
        <SettingRow
          icon={{ ios: 'lock', android: 'lock', web: 'lock' }}
          title="Güvenlik"
          value={`Kilit ${settings.appLock ? 'açık' : 'kapalı'} · Tutarlar ${settings.hideAmounts ? 'gizli' : 'görünüyor'}`}
          onPress={() => router.push('/settings/security')}
        />
        <SettingRow
          icon={{ ios: 'bell', android: 'notifications', web: 'notifications' }}
          title="Bildirimler"
          value={reminders ? `${reminders} hatırlatma açık` : 'Kapalı'}
          onPress={() => router.push('/settings/notifications')}
        />
        <SettingRow
          icon={{ ios: 'percent', android: 'percent', web: 'percent' }}
          title="Enflasyon ölçüsü"
          value={calcSource === 'custom' ? `Benim oranım · ${formatRate(settings.customAnnualRate)}` : 'TÜİK (resmi)'}
          onPress={() => router.push('/settings/inflation')}
        />
      </SettingGroup>

      <SettingGroup title="Verilerin">
        <SettingRow
          icon={{ ios: 'externaldrive', android: 'save', web: 'save' }}
          title="Yedek ve verilerim"
          value="Yedekle, geri yükle, Excel, sil"
          onPress={() => router.push('/settings/backup')}
        />
        <SettingRow
          icon={{ ios: 'iphone', android: 'smartphone', web: 'smartphone' }}
          title="Verin nerede?"
          value="Yalnızca bu telefonda · Kanıtını gör"
          onPress={() => router.push('/privacy-proof')}
        />
      </SettingGroup>

      <SettingGroup title="Bilgi ve destek">
        <SettingRow
          icon={{ ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' }}
          title="Veri ve kaynaklar"
          value={`Son TÜFE: ${formatMonth(last.month)}`}
          onPress={() => router.push('/settings/data')}
        />
        <SettingRow
          icon={{ ios: 'function', android: 'calculate', web: 'calculate' }}
          title="Nasıl hesaplıyoruz?"
          value="Formüller ve kaynakları"
          onPress={() => router.push('/method')}
        />
        <SettingRow
          icon={{ ios: 'ladybug', android: 'bug_report', web: 'bug_report' }}
          title="Hata bildir"
          value="Tutarların eklenmez"
          onPress={() => void reportBug()}
        />
        <SettingRow
          icon={{ ios: 'info.circle', android: 'info', web: 'info' }}
          title="Hakkında ve yasal"
          value="Kim yaptı, koşullar, gizlilik, lisanslar"
          onPress={() => router.push('/settings/about')}
        />
      </SettingGroup>
      {status && (
        <ThemedText type="small" themeColor="textSecondary">
          {status}
        </ThemedText>
      )}

      <Disclaimer
        text={`ParaLens ${Constants.expoConfig?.version ?? ''} · Alım gücünü ölç · Bir hesaplama aracıdır, yatırım tavsiyesi vermez.`}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  look: { padding: Spacing.three, gap: 12 },
  lookTitle: { fontSize: 16, lineHeight: 22, fontWeight: 600 },
});
