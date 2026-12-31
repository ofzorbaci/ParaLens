import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useMasked } from '@/hooks/use-masked';
import { useTheme } from '@/hooks/use-theme';
import type { MonthLeft } from '@/lib/budget/plan';
import type { Account } from '@/lib/budget/types';
import { formatTL } from '@/lib/format';

/** The month in one number: what is left after spending and the bills still to come, and that per day. */
export function MonthHero({ plan, month, total, missing }: {
  plan: MonthLeft | undefined;
  month: { income: number; expense: number };
  total: number;
  missing: Account[];
}) {
  const theme = useTheme();
  useMasked();
  const over = plan !== undefined && plan.left < 0;
  // Not `plan!.basis` inside `share`: the React Compiler reads it on every render, plan or not.
  const basis = plan?.basis ?? 1;
  const share = (n: number) => `${Math.min(1, n / basis) * 100}%` as const;
  return (
    <View style={[styles.hero, { backgroundColor: theme.hero }]}>
      <ThemedText type="small" style={{ color: theme.heroMuted }}>
        {plan ? (over ? 'Bu ay aşılan' : 'Ay sonuna kadar kalan') : 'Toplam bakiye'}
      </ThemedText>
      <ThemedText style={[styles.big, { color: over ? theme.heroNegative : theme.heroText }]} adjustsFontSizeToFit numberOfLines={1}>
        {plan ? formatTL(Math.abs(plan.left)) : formatTL(total, true)}
      </ThemedText>
      {plan && (
        <>
          {!over && (
            <ThemedText style={[styles.perDay, { color: theme.heroAccent }]}>
              Günde {formatTL(plan.perDay)} · {plan.days === 1 ? 'son gün' : `${plan.days} gün`}
            </ThemedText>
          )}
          <View style={[styles.bar, { backgroundColor: over ? theme.heroNegative : theme.heroAccent }]}>
            <View style={{ backgroundColor: theme.heroNegative, width: share(plan.spent) }} />
            <View style={{ backgroundColor: theme.heroMuted, width: share(Math.min(plan.due, Math.max(0, plan.basis - plan.spent))) }} />
          </View>
          <View style={styles.row}>
            <Stat color={theme.heroNegative} label="Harcanan" value={formatTL(plan.spent)} />
            <Stat color={theme.heroMuted} label="Ödenecek" value={formatTL(plan.due)} />
            <Stat
              label={plan.source === 'budget' ? 'Aylık bütçen' : plan.source === 'income' ? 'Bu ay gelir' : 'Geçen ay gelir'}
              value={formatTL(plan.basis)}
            />
          </View>
          <ThemedText type="caption" style={[styles.foot, { color: theme.heroMuted, borderTopColor: theme.heroTrack }]}>
            Hesaplarındaki toplam {formatTL(total, true)}
          </ThemedText>
        </>
      )}
      {!plan && (
        <View style={styles.row}>
          <Stat label="Bu ay gelir" value={formatTL(month.income)} />
          <Stat label="Bu ay gider" value={formatTL(month.expense)} />
        </View>
      )}
      {missing.length > 0 && (
        <ThemedText type="caption" style={{ color: theme.heroMuted }}>
          {missing.map((a) => a.name).join(', ')} kur gelene kadar toplama katılmadı.
        </ThemedText>
      )}
    </View>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  const theme = useTheme();
  return (
    <View style={styles.stat}>
      <View style={styles.statLabel}>
        {color ? <View style={[styles.dot, { backgroundColor: color }]} /> : null}
        <ThemedText type="caption" style={{ color: theme.heroMuted }}>
          {label}
        </ThemedText>
      </View>
      <ThemedText style={[styles.value, { color: theme.heroText }]} adjustsFontSizeToFit numberOfLines={1}>
        {value}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 28, padding: Spacing.four, gap: Spacing.one },
  big: { fontSize: 42, lineHeight: 52, fontWeight: 700, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  perDay: { fontSize: 17, lineHeight: 24, fontWeight: 700 },
  bar: { height: 12, borderRadius: 6, overflow: 'hidden', flexDirection: 'row', marginTop: Spacing.two },
  row: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.two },
  stat: { flex: 1, gap: 2 },
  statLabel: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  value: { fontSize: 17, lineHeight: 23, fontWeight: 700 },
  foot: { borderTopWidth: 1, paddingTop: Spacing.two, marginTop: Spacing.two },
});
