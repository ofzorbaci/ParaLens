import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card, Icon, IconButton, Screen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Everything the app asks the internet, why, and what goes out. The month of a purchase is the
 * only thing the user typed that leaves the phone, and only for funds, US assets and coins: never
 * with an amount, an asset name or an identifier.
 * Keep in step with feed/public/gizlilik.html and docs/gizlilik-ag-trafigi.md.
 */
const CALLS: { host: string; what: string; sends: string }[] = [
  { host: 'ofzorbaci.github.io', what: 'TÜFE, faiz, stopaj verisi ve TEFAS fon fiyatları (ParaLens veri akışı)', sends: 'Yalnızca gereken ay (geçmiş fiyat için alış ayı); hangi fon ya da hisse olduğu gitmez' },
  { host: 'www.tcmb.gov.tr', what: 'Yeni TÜFE açıklandı mı ve günün kuru (yedek)', sends: 'Hiçbir şey' },
  { host: 'api.frankfurter.dev', what: 'Dolar, euro, sterlin kuru (Avrupa Merkez Bankası)', sends: 'Hiçbir şey; herkese aynı istek, alış tarihin gitmez' },
  { host: 'cdn.jsdelivr.net · currency-api.pages.dev', what: 'Yedek kur, ana kaynak yanıt vermezse', sends: 'Hiçbir şey' },
  { host: 'api.gold-api.com · api.goldprice.dev', what: 'Altının ons fiyatı (ikincisi yedek)', sends: 'Hiçbir şey' },
  { host: 'RevenueCat · App Store · Google Play', what: 'Aboneliğin geçerli mi', sends: 'Yalnızca Premium ekranını açar ya da geri yüklersen: rastgele bir kullanıcı kimliği, abonelik durumu, cihaz ve uygulama sürümü, ülke' },
];

const NEVER = [
  'Varlıkların ve tutarları',
  'Harcamaların, gelirlerin, hesap bakiyelerin',
  'İçe aktardığın ekstre ve Excel dosyaları',
  'Kişisel enflasyonun ve sepet cevapların',
  'Adın, e-postan, telefon numaran (hesap açtırmayız)',
];

/** "Verin telefondan çıkmaz", shown rather than said. */
export default function PrivacyProofScreen() {
  const theme = useTheme();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/profile'));
  return (
    <Screen tabs={false}>
      <View style={styles.header}>
        <IconButton name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} label="Geri" onPress={close} />
        <ThemedText style={styles.title}>Verin nerede?</ThemedText>
      </View>

      <View style={[styles.box, { backgroundColor: theme.info }]}>
        <Icon name={{ ios: 'iphone', android: 'smartphone', web: 'smartphone' }} size={22} color={theme.infoText} />
        <ThemedText style={[styles.flex, styles.lead, { color: theme.infoText }]}>
          Hesap açtırmıyoruz ve sunucumuz yok. Kayıtların bu telefonda, uygulamanın kendi klasöründe duruyor.
        </ThemedText>
      </View>

      <Card>
        <ThemedText style={styles.h}>Uygulamanın internete sorduğu her şey</ThemedText>
        {CALLS.map((c) => (
          <View key={c.host} style={[styles.call, { borderColor: theme.border }]}>
            <ThemedText type="smallBold">{c.host}</ThemedText>
            <ThemedText type="small">{c.what}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Giden: {c.sends}
            </ThemedText>
          </View>
        ))}
      </Card>

      <Card>
        <ThemedText style={styles.h}>Hiçbir zaman gitmeyenler</ThemedText>
        {NEVER.map((n) => (
          <View key={n} style={styles.row}>
            <Icon name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={16} color={theme.accent} />
            <ThemedText type="small" style={styles.flex}>
              {n}
            </ThemedText>
          </View>
        ))}
      </Card>

      <Card>
        <ThemedText style={styles.h}>Kendin dene</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Telefonunu uçak moduna al ve uygulamayı kullan: varlık ekle, harcama yaz, ekstre içe aktar, kişisel
          enflasyonunu hesapla. Hepsi çalışır; internet yalnızca yeni kur ve TÜFE verisini almak için gerekir. Yedeğini de
          sen alırsın: Profil › Yedek ve verilerim, şifreli dosyayı nereye kaydedeceğini sen seçersin.
        </ThemedText>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  title: { fontSize: 26, lineHeight: 32, fontWeight: 800, flex: 1 },
  box: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, borderRadius: 16, padding: Spacing.three },
  lead: { fontSize: 15, lineHeight: 21, fontWeight: 600 },
  h: { fontSize: 18, lineHeight: 24, fontWeight: 700 },
  call: { borderTopWidth: 1, paddingTop: Spacing.two, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
});
