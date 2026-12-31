import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, Field } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { decryptBackup, MIN_PASSWORD, type BackupData } from '@/lib/backup';
import { exportBackup, pickBackupText } from '@/lib/backup-file';
import { useTheme } from '@/hooks/use-theme';
import { formatLongDate, formatStamp } from '@/lib/format';
import { budgetData, restoreBudget, useBudget } from '@/state/budget';
import { restoreData, updateSettings, useStore } from '@/state/store';

/** Password-protected backup to a file the user keeps (Files, iCloud Drive, Google Drive). */
export function BackupCard() {
  const theme = useTheme();
  const holdings = useStore((s) => s.allHoldings);
  const autoBackupAt = useStore((s) => s.autoBackupAt);
  const lastEncrypted = useStore((s) => s.settings.lastEncryptedBackupAt);
  const settings = useStore((s) => s.settings);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string>();
  const [pending, setPending] = useState<BackupData>();
  const shortPassword = password.length < MIN_PASSWORD;
  // Someone who only keeps a budget has data worth a backup too.
  const nothing = useBudget((s) => s.accounts.length === 0 && s.planned.length === 0) && holdings.length === 0;

  const run = async (label: string, job: () => Promise<void>) => {
    setBusy(true);
    setStatus(label);
    try {
      await job();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Bir şeyler ters gitti');
    } finally {
      setBusy(false);
    }
  };

  const onExport = () =>
    run('Şifreleniyor…', async () => {
      await exportBackup({ holdings, settings, budget: budgetData(), exportedAt: new Date().toISOString() }, password);
      updateSettings({ lastEncryptedBackupAt: new Date().toISOString() });
      setStatus('Yedek hazır. Kaydettiğin yeri ve şifreni unutma; şifre olmadan açılamaz.');
    });

  const onPick = () =>
    run('Yedek açılıyor…', async () => {
      const text = await pickBackupText();
      if (!text) return setStatus(undefined);
      const data = await decryptBackup(text, password);
      setPending(data);
      setStatus(undefined);
    });

  return (
    <Card>
      <ThemedText style={styles.title}>Yedekleme</ThemedText>
      <ThemedText type="caption" themeColor="textSecondary">
        Verilerin otomatik yedeklenir ve telefonunun iCloud/Google yedeğine dahildir. Telefon değiştirirken şifreli yedek de alabilirsin.
      </ThemedText>
      <ThemedText type="caption" themeColor="textSecondary">
        {lastEncrypted ? `Son şifreli yedek: ${formatStamp(lastEncrypted)}` : 'Henüz şifreli yedek almadın.'}
      </ThemedText>
      {autoBackupAt && (
        <ThemedText type="smallBold" style={{ color: theme.accent }}>
          Son otomatik yedek: {formatStamp(autoBackupAt)}
        </ThemedText>
      )}
      <Field
        label="Yedek şifresi"
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        value={password}
        onChangeText={setPassword}
        hint={`En az ${MIN_PASSWORD} karakter. Şifreyi kaybedersen yedek açılamaz.`}
      />
      <View style={styles.row}>
        <View style={styles.flex}>
          <Button title="Yedek oluştur" compact disabled={busy || shortPassword || nothing} onPress={onExport} />
        </View>
        <View style={styles.flex}>
          <Button title="Geri yükle" kind="secondary" compact disabled={busy || password.length === 0} onPress={onPick} />
        </View>
      </View>
      {status && (
        <ThemedText type="small" themeColor="textSecondary">
          {status}
        </ThemedText>
      )}
      {pending && (
        <View style={styles.confirm}>
          <ThemedText type="smallBold">
            {pending.exportedAt ? `${formatLongDate(pending.exportedAt.slice(0, 10))} tarihli yedekte` : 'Yedekte'} {pending.holdings.length} varlık
            {pending.budget?.transactions.length ? ` ve ${pending.budget.transactions.length} bütçe işlemi` : ''} var.
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Şu anki {holdings.length} varlığın{pending.budget ? ' ve bütçe kayıtların' : ''} yerine geçecek.
          </ThemedText>
          <Button
            title="Yedeği yükle"
            kind="danger"
            onPress={() => {
              restoreData(pending.holdings, pending.settings);
              if (pending.budget) restoreBudget(pending.budget);
              setPending(undefined);
              setStatus('Yedek geri yüklendi.');
            }}
          />
          <Button title="Vazgeç" kind="secondary" onPress={() => setPending(undefined)} />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 19, lineHeight: 26, fontWeight: 700 },
  row: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
  confirm: { gap: Spacing.two, marginTop: Spacing.two },
});
