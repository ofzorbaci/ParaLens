import { router } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, Screen } from '@/components/ui';

/** An old or mistyped link: say so in Turkish and lead back to the summary. */
export default function NotFoundScreen() {
  return (
    <Screen tabs={false}>
      <Card>
        <ThemedText type="smallBold">Bu sayfa bulunamadı</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Bağlantı eski ya da hatalı olabilir. Verilerin yerinde duruyor.
        </ThemedText>
        <Button title="Özet’e dön" onPress={() => router.replace('/')} />
      </Card>
    </Screen>
  );
}
