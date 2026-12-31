import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { LimitEditor } from '@/components/budget/limit-editor';
import { Legend, linePath } from '@/components/power-chart';
import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useMasked } from '@/hooks/use-masked';
import { useScrub } from '@/hooks/use-scrub';
import { useTheme } from '@/hooks/use-theme';
import { monthRange } from '@/lib/budget/calc';
import type { Pace } from '@/lib/budget/plan';
import { formatLongDate, formatTL } from '@/lib/format';
import { setBudgetPrefs } from '@/state/budget';

const HEIGHT = 150;
const PAD = 8;

/** This month's spending as it adds up, over last month's. Sliding a finger along it reads any day. */
export function PaceCard({ pace, gap, today, monthlyBudget }: { pace: Pace; gap: number | undefined; today: string; monthlyBudget?: number }) {
  const theme = useTheme();
  useMasked();
  const [width, setWidth] = useState(0);
  const { now, before } = pace;
  const days = Number(monthRange(today.slice(0, 7)).to.slice(8));
  const { gesture, picked } = useScrub(before ? days : now.length, before ? width : PAD * 2 + ((width - PAD * 2) * (now.length - 1)) / (days - 1), PAD);
  const day = picked ?? now.length - 1;
  const max = Math.max(1, ...now, ...(before ?? []));
  const x = (i: number) => PAD + (i / (days - 1)) * (width - PAD * 2);
  const y = (v: number) => HEIGHT - PAD - (v / max) * (HEIGHT - PAD * 2);
  const line = (values: number[]) => linePath(values.map((v, i) => [x(i), y(v)]));
  const end = now.length - 1;
  // Within ₺1 the two months are level.
  const verdict = gap === undefined ? undefined : Math.abs(gap) < 1 ? 'Geçen ayla aynı gidiyorsun.' : `Geçen ayın bu gününden ${formatTL(Math.abs(gap))} ${gap > 0 ? 'fazla' : 'az'} harcadın.`;

  return (
    <Card>
      <ThemedText style={styles.title}>Bu ayın gidişatı</ThemedText>
      {verdict && (
        <ThemedText type="smallBold" style={{ color: gap! >= 1 ? theme.negative : theme.positive }}>
          {verdict}
        </ThemedText>
      )}
      <View style={styles.legend}>
        <Legend color={theme.accent} label="Bu ay" value={day < now.length ? formatTL(now[day]) : '—'} />
        {before && <Legend color={theme.chartMuted} dashed label="Geçen ay" value={formatTL(before[day])} />}
      </View>
      <GestureDetector gesture={gesture}>
        <View
          collapsable={false}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width || width)}
          style={{ height: HEIGHT }}
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Bu ay ${formatTL(now[end])} harcandı. ${verdict ?? ''}`}>
          {width > 0 && (
            <Svg width={width} height={HEIGHT}>
              <Line x1={PAD} x2={width - PAD} y1={y(0)} y2={y(0)} stroke={theme.border} strokeWidth={1.5} />
              {before && <Path d={line(before)} stroke={theme.chartMuted} strokeWidth={2.5} strokeDasharray="7 6" fill="none" strokeLinejoin="round" />}
              <Path d={`${line(now)} L${x(end)},${y(0)} L${x(0)},${y(0)} Z`} fill={theme.accent} opacity={0.12} />
              <Path d={line(now)} stroke={theme.accent} strokeWidth={3.5} fill="none" strokeLinejoin="round" />
              {picked === undefined ? (
                <Circle cx={x(end)} cy={y(now[end])} r={6} fill={theme.accent} />
              ) : (
                <>
                  <Line x1={x(day)} x2={x(day)} y1={2} y2={HEIGHT - 2} stroke={theme.text} strokeWidth={1.5} />
                  {before && <Circle cx={x(day)} cy={y(before[day])} r={6} fill={theme.chartMuted} stroke={theme.backgroundElement} strokeWidth={2} />}
                  {day < now.length && <Circle cx={x(day)} cy={y(now[day])} r={7} fill={theme.accent} stroke={theme.backgroundElement} strokeWidth={2} />}
                </>
              )}
            </Svg>
          )}
        </View>
      </GestureDetector>
      <View style={styles.axis}>
        <ThemedText type="caption" themeColor="textSecondary">
          1
        </ThemedText>
        <ThemedText type={picked === undefined ? 'caption' : 'smallBold'} themeColor={picked === undefined ? 'textSecondary' : 'text'}>
          {picked === undefined ? 'Gün gün görmek için kaydır' : formatLongDate(`${today.slice(0, 7)}-${String(day + 1).padStart(2, '0')}`)}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {days}
        </ThemedText>
      </View>
      <LimitEditor
        label="Ayda ne kadar harcamak istiyorsun?"
        set="Aylık bütçe belirle"
        change="Aylık bütçeyi değiştir"
        placeholder="40.000"
        value={monthlyBudget}
        onSave={(minor) => setBudgetPrefs({ monthlyBudget: minor })}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 19, lineHeight: 26, fontWeight: 700 },
  legend: { flexDirection: 'row', gap: Spacing.two },
  axis: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 20 },
});
