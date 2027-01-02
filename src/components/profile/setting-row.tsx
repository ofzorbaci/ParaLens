import type { SymbolViewProps } from 'expo-symbols';
import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card, Icon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Rows under one heading, with a line between them. */
export function SettingGroup({ title, children }: { title: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.group}>
      <ThemedText style={styles.heading}>{title}</ThemedText>
      <Card style={styles.card}>
        {Children.toArray(children).map((child, i) => (
          <Fragment key={i}>
            {i > 0 && <View style={[styles.line, { backgroundColor: theme.border }]} />}
            {child}
          </Fragment>
        ))}
      </Card>
    </View>
  );
}

/** One setting: what it is, how it stands now, and a tap to change it. */
export function SettingRow({ icon, title, value, onPress }: { icon: SymbolViewProps['name']; title: string; value?: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, value].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.backgroundSelected }]}>
      <View style={[styles.icon, { backgroundColor: theme.info }]}>
        <Icon name={icon} size={20} color={theme.accent} />
      </View>
      <View style={styles.flex}>
        <ThemedText style={styles.title}>{title}</ThemedText>
        {value && (
          <ThemedText type="caption" themeColor="textSecondary">
            {value}
          </ThemedText>
        )}
      </View>
      <Icon name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={18} color={theme.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  group: { gap: Spacing.two, marginTop: Spacing.two },
  heading: { fontSize: 19, lineHeight: 26, fontWeight: 700 },
  card: { padding: 0, gap: 0, overflow: 'hidden' },
  line: { height: 1, marginLeft: 68 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: Spacing.three, paddingVertical: 12, minHeight: 64 },
  icon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 16, lineHeight: 22, fontWeight: 600 },
});
