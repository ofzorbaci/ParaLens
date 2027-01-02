import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { StyleSheet } from 'react-native';

import { SettingsScreen } from '@/components/profile/settings-screen';
import { ThemedText } from '@/components/themed-text';
import { Button, Card } from '@/components/ui';

const legal = (Constants.expoConfig?.extra?.legal ?? {}) as { termsUrl?: string; privacyUrl?: string; licensesUrl?: string };

export default function AboutScreen() {
  return (
    <SettingsScreen title="Hakkında ve yasal">
      <Card>
        <ThemedText style={styles.cardTitle}>ParaLens’i kim yaptı?</ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          ParaLens’i Serbest Piyasa Analiz’den Ömer Faruk Zorbacı yaptı. Soru ve önerilerin için “Hata bildir”.
        </ThemedText>
        <Button
          title="Kanalı aç"
          kind="secondary"
          icon={{ ios: 'play.rectangle', android: 'smart_display', web: 'smart_display' }}
          onPress={() => WebBrowser.openBrowserAsync('https://www.youtube.com/@SerbestPiyasaAnaliz')}
        />
      </Card>

      <Card>
        <ThemedText style={styles.cardTitle}>Yasal</ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          ParaLens bir hesaplama aracıdır; yatırım tavsiyesi vermez. Geçmiş, geleceği garanti etmez.
        </ThemedText>
        {!!legal.termsUrl && (
          <Button title="Kullanım koşulları" kind="secondary" onPress={() => WebBrowser.openBrowserAsync(legal.termsUrl!)} />
        )}
        {!!legal.privacyUrl && (
          <Button
            title="Gizlilik politikası ve KVKK aydınlatma metni"
            kind="secondary"
            onPress={() => WebBrowser.openBrowserAsync(legal.privacyUrl!)}
          />
        )}
        {!!legal.licensesUrl && (
          <Button title="Açık kaynak lisansları" kind="secondary" onPress={() => WebBrowser.openBrowserAsync(legal.licensesUrl!)} />
        )}
      </Card>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  cardTitle: { fontSize: 19, lineHeight: 26, fontWeight: 700 },
});
