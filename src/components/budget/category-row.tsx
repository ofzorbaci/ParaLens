import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Badge } from '@/components/budget/parts';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { BreakdownRow } from '@/lib/budget/calc';
import { formatTL } from '@/lib/format';

/** A lira amount against its limit: a bar that turns to the loss colour once passed, and what is left. */
export function LimitBar({ spent, limit, color }: { spent: number; limit: number; color: string }) {
  const theme = useTheme();
  const over = spent > limit;
  return (
    <>
      <View style={[styles.track, { backgroundColor: theme.border }]}>
        <View style={[styles.fill, { backgroundColor: over ? theme.negative : color, width: `${Math.min(100, (spent / limit) * 100)}%` }]} />
      </View>
      <ThemedText type="caption" style={{ color: over ? theme.negative : theme.textSecondary }}>
        {over ? `Limiti ${formatTL(spent - limit)} aştın` : `${formatTL(limit)} limitten ${formatTL(limit - spent)} kaldı`}
      </ThemedText>
    </>
  );
}

/** A category's spending this month, against its limit when it has one. Tapping lists its transactions. */
export function CategoryRow({ row, limit }: { row: Pick<BreakdownRow, 'id' | 'label' | 'color' | 'icon' | 'amount' | 'share'>; limit?: number }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/budget/transactions', params: { category: row.id } })}
      style={styles.row}>
      <Badge icon={row.icon} color={row.color} size={36} />
      <View style={styles.body}>
        <View style={styles.head}>
          <ThemedText style={[styles.name, styles.flex]} numberOfLines={1}>
            {row.label}
          </ThemedText>
          <ThemedText style={styles.name}>{formatTL(row.amount)}</ThemedText>
        </View>
        {limit ? (
          <LimitBar spent={row.amount} limit={limit} color={row.color} />
        ) : (
          <View style={[styles.track, { backgroundColor: theme.border }]}>
            <View style={[styles.fill, { backgroundColor: row.color, width: `${Math.max(2, row.share * 100)}%` }]} />
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingVertical: 6 },
  body: { flex: 1, gap: 4 },
  head: { flexDirection: 'row', gap: Spacing.two },
  name: { fontSize: 16, fontWeight: 600 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
});
