import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { needsBackupReminder } from '@/lib/backup-reminder';
import { updateSettings, useStore } from '@/state/store';

/** Once there is data to lose, an occasional nudge to keep an encrypted backup somewhere else. */
export function BackupReminderCard() {
  const theme = useTheme();
  const hasData = useStore((s) => s.allHoldings.some((h) => !h.sample));
  const firstOpenAt = useStore((s) => s.meta.firstOpenAt);
  const lastBackupAt = useStore((s) => s.settings.lastEncryptedBackupAt);
  const snoozedAt = useStore((s) => s.settings.backupReminderSnoozedAt);
  if (!needsBackupReminder({ hasData, firstOpenAt, lastBackupAt, snoozedAt, now: new Date() })) return null;

  return (
    <View style={[styles.box, { backgroundColor: theme.info }]}>
      <ThemedText type="smallBold" style={{ color: theme.infoText }}>
        {lastBackupAt ? 'Şifreli yedeğin eskidi' : 'Verilerin yalnızca bu telefonda'}
      </ThemedText>
      <ThemedText type="small" style={{ color: theme.infoText }}>
        Telefon değiştirirsen ya da uygulamayı silersen kaybolmasın: şifreli bir yedek al.
      </ThemedText>
      <View style={styles.row}>
        <Button title="Yedek al" compact onPress={() => router.push('/settings/backup')} />
        <Button
          title="Sonra"
          kind="secondary"
          compact
          onPress={() => updateSettings({ backupReminderSnoozedAt: new Date().toISOString() })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 16, padding: Spacing.three, gap: Spacing.one },
  row: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.one },
});
