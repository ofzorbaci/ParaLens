import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Card, Icon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatStamp } from '@/lib/format';
import { protection } from '@/lib/protection';
import { useStore } from '@/state/store';

const SIZE = 84;
const R = 37;
/** Degrees left open between two arcs. */
const GAP = 22;

/** One third of the ring, starting at the top. */
function arc(i: number): string {
  const at = (deg: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return `${SIZE / 2 + R * Math.cos(a)},${SIZE / 2 + R * Math.sin(a)}`;
  };
  return `M${at(i * 120 + GAP / 2)}A${R},${R} 0 0,1 ${at((i + 1) * 120 - GAP / 2)}`;
}

/** What keeps the records safe, and what is still missing; each line opens the place to fix it. */
export function ProtectionCard() {
  const theme = useTheme();
  const appLock = useStore((s) => s.settings.appLock);
  const lastBackupAt = useStore((s) => s.settings.lastEncryptedBackupAt);
  const autoBackupAt = useStore((s) => s.autoBackupAt);
  const p = protection({ appLock, lastBackupAt, autoBackupAt, now: new Date() });
  const items: { title: string; detail: string; done: boolean; to: Href }[] = [
    { title: 'Uygulama kilidi', detail: p.lock ? 'Açık' : 'Kapalı', done: p.lock, to: '/settings/security' },
    {
      title: 'Şifreli yedek',
      detail: lastBackupAt ? `${p.backup ? '' : 'Eskidi · '}${formatStamp(lastBackupAt)}` : 'Henüz yok',
      done: p.backup,
      to: '/settings/backup',
    },
    { title: 'Otomatik yedek', detail: autoBackupAt ? formatStamp(autoBackupAt) : 'İlk kaydınla başlar', done: p.auto, to: '/settings/backup' },
  ];

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <View style={styles.ring} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
            {items.map((item, i) => (
              <Path key={item.title} d={arc(i)} fill="none" stroke={item.done ? theme.accent : theme.border} strokeWidth={9} strokeLinecap="round" />
            ))}
          </Svg>
          <Icon name={{ ios: 'checkmark.shield', android: 'verified_user', web: 'verified_user' }} size={30} color={p.done ? theme.accent : theme.textSecondary} />
        </View>
        <View style={styles.flex}>
          <ThemedText type="small" themeColor="textSecondary">
            Koruma durumun
          </ThemedText>
          <ThemedText style={styles.count}>{p.done} / 3</ThemedText>
          <ThemedText type="smallBold">{p.done === 3 ? 'Her şey yerinde' : `${3 - p.done} adım kaldı`}</ThemedText>
        </View>
      </View>
      <View>
        {items.map((item) => (
          <Pressable
            key={item.title}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}: ${item.detail}`}
            onPress={() => router.push(item.to)}
            style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
            <Icon
              name={
                item.done
                  ? { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }
                  : { ios: 'circle', android: 'radio_button_unchecked', web: 'radio_button_unchecked' }
              }
              size={22}
              color={item.done ? theme.accent : theme.textSecondary}
            />
            <ThemedText type="smallBold" style={styles.flex}>
              {item.title}
            </ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              {item.detail}
            </ThemedText>
            <Icon name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={16} color={theme.textSecondary} />
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: Spacing.three },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  ring: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  count: { fontSize: 30, lineHeight: 38, fontWeight: 800 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 44 },
});
