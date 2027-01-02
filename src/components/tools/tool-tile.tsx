import { Pressable, StyleSheet, View } from 'react-native';
import type { SymbolViewProps } from 'expo-symbols';
import Animated from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Icon, Radius, usePressScale } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** A tool as a tile: what it is, and the user's own latest result when there is one. */
export function ToolTile({ icon, title, value, note, onPress }: { icon: SymbolViewProps['name']; title: string; value?: string; note: string; onPress: () => void }) {
  const theme = useTheme();
  const { scale, handlers } = usePressScale();
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={[title, value, note].filter(Boolean).join(', ')}
      onPress={onPress}
      {...handlers}
      style={[styles.tile, scale, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
      <View style={styles.top}>
        <View style={[styles.icon, { backgroundColor: theme.info }]}>
          <Icon name={icon} size={22} color={theme.accent} />
        </View>
        {value && <ThemedText style={[styles.value, { color: theme.accent }]}>{value}</ThemedText>}
      </View>
      <View>
        <ThemedText style={styles.title}>{title}</ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {note}
        </ThemedText>
      </View>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  tile: { flexGrow: 1, flexBasis: '46%', minHeight: 132, borderRadius: Radius.card, borderWidth: 1, padding: Spacing.three, gap: Spacing.three, justifyContent: 'space-between' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  icon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  value: { fontSize: 20, lineHeight: 26, fontWeight: 800 },
  title: { fontSize: 16, lineHeight: 22, fontWeight: 700 },
});
