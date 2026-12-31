import { useEffect, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useScrub } from '@/hooks/use-scrub';
import { useMasked } from '@/hooks/use-masked';
import { useTheme } from '@/hooks/use-theme';
import { formatMonth, formatTL } from '@/lib/format';
import { powerSummary } from '@/lib/chart-summary';
import type { PowerPoint } from '@/lib/series';

const HEIGHT = 220;
const PAD = { top: 16, bottom: 24, x: 8 };

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function shortMonth(month: string): string {
  const [name, year] = formatMonth(month).split(' ');
  return `${name.slice(0, 3)} ${year}`;
}

export const linePath = (coords: number[][]) =>
  coords.map(([cx, cy], i) => `${i === 0 ? 'M' : 'L'}${cx.toFixed(1)},${cy.toFixed(1)}`).join(' ');

/**
 * Dashed grey: what the account shows. Solid blue: what it buys in start-month prices. The shaded
 * gap is what rising prices took. Sliding a finger along it reads any month.
 */
export function PowerChart({ points, visible = true }: { points: PowerPoint[]; visible?: boolean }) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  useMasked();
  // A hidden tab can report 0; keeping the last width keeps the line mounted, so it does not draw again.
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width || width);

  const values = points.flatMap((p) => [p.nominal, p.real]);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const innerW = Math.max(1, width - PAD.x * 2);
  const x = (i: number) => PAD.x + (points.length === 1 ? innerW : (i / (points.length - 1)) * innerW);
  const y = (v: number) => PAD.top + (1 - (v - min) / span) * (HEIGHT - PAD.top - PAD.bottom);

  const first = points[0];
  const last = points[points.length - 1];
  const { gesture, picked } = useScrub(points.length, width, PAD.x);
  const shown = picked === undefined ? last : points[picked];
  const gap =
    linePath(points.map((p, i) => [x(i), y(p.nominal)])) +
    points
      .map((p, i) => ` L${x(i).toFixed(1)},${y(p.real).toFixed(1)}`)
      .reverse()
      .join('') +
    ' Z';

  return (
    <View>
      <View style={styles.legend}>
        <Legend color={theme.chartMuted} dashed label="Görünen değer" value={formatTL(shown.nominal)} />
        <Legend color={theme.accent} label="Gerçek alım gücü" value={formatTL(shown.real)} />
      </View>
      <GestureDetector gesture={gesture}>
      <View collapsable={false} onLayout={onLayout} style={{ height: HEIGHT }} accessible accessibilityRole="image" accessibilityLabel={powerSummary(points)}>
        {width > 0 && (
          <Svg width={width} height={HEIGHT}>
            <Line
              x1={PAD.x}
              x2={width - PAD.x}
              y1={y(first.nominal)}
              y2={y(first.nominal)}
              stroke={theme.border}
              strokeDasharray="3 4"
            />
            <Path d={gap} fill={theme.chartMuted} opacity={0.14} />
            <Path d={linePath(points.map((p, i) => [x(i), y(p.nominal)]))} stroke={theme.chartMuted} strokeWidth={3} strokeDasharray="8 7" fill="none" />
            <Circle cx={x(points.length - 1)} cy={y(last.nominal)} r={5} fill={theme.chartMuted} />
            <RealLine coords={points.map((p, i) => [x(i), y(p.real)])} color={theme.accent} visible={visible} />
            <Circle cx={x(0)} cy={y(first.nominal)} r={4} fill={theme.accent} />
            {picked !== undefined && (
              <>
                <Line x1={x(picked)} x2={x(picked)} y1={4} y2={HEIGHT - 4} stroke={theme.text} strokeWidth={1.5} />
                <Circle cx={x(picked)} cy={y(shown.nominal)} r={6} fill={theme.chartMuted} stroke={theme.backgroundElement} strokeWidth={2} />
                <Circle cx={x(picked)} cy={y(shown.real)} r={7} fill={theme.accent} stroke={theme.backgroundElement} strokeWidth={2} />
              </>
            )}
          </Svg>
        )}
        <ThemedText
          type="small"
          themeColor="textSecondary"
          style={[styles.startLabel, { top: HEIGHT - 20 }]}>
          Başlangıç {formatTL(first.nominal)}
        </ThemedText>
      </View>
      </GestureDetector>
      <View style={styles.axis}>
        <ThemedText type="caption" themeColor="textSecondary">
          {shortMonth(first.month)}
        </ThemedText>
        <ThemedText type={picked === undefined ? 'small' : 'smallBold'} themeColor={picked === undefined ? 'textSecondary' : 'text'}>
          {picked === undefined ? 'Ay ay görmek için kaydır' : formatMonth(shown.month)}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {shortMonth(last.month)}
        </ThemedText>
      </View>
    </View>
  );
}

/**
 * The blue line draws itself from left to right once, the first time the chart is `visible`; its end
 * point shows when the line gets there. At 600 ms it is longer than other motion in the app on
 * purpose: the gap opening between the two lines is the point of the chart. Mounted only once the
 * chart's width is known, because the first frame uses the length of the first render.
 */
function RealLine({ coords, color, visible }: { coords: number[][]; color: string; visible: boolean }) {
  const drawn = useSharedValue(useReducedMotion() ? 1 : 0);
  useEffect(() => {
    if (visible) drawn.set(withTiming(1, { duration: 600, easing: Easing.bezier(0.23, 1, 0.32, 1) }));
  }, [visible, drawn]);
  // One dash as long as the whole line, shifted out of sight and slid in.
  const length = Math.ceil(
    coords.slice(1).reduce((sum, [cx, cy], i) => sum + Math.hypot(cx - coords[i][0], cy - coords[i][1]), 1),
  );
  const lineProps = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - drawn.get()) }));
  const endProps = useAnimatedProps(() => ({ opacity: drawn.get() > 0.99 ? 1 : 0 }));
  const [endX, endY] = coords[coords.length - 1];

  return (
    <>
      <AnimatedPath
        d={linePath(coords)}
        stroke={color}
        strokeWidth={3.5}
        fill="none"
        strokeLinejoin="round"
        strokeDasharray={[length, length]}
        animatedProps={lineProps}
      />
      <AnimatedCircle cx={endX} cy={endY} r={6} fill={color} animatedProps={endProps} />
    </>
  );
}

export function Legend({ color, label, value, dashed }: { color: string; label: string; value: string; dashed?: boolean }) {
  return (
    <View style={styles.legendItem}>
      <View style={styles.legendLabel}>
      <View style={styles.swatchRow}>
        <View style={[styles.swatch, { backgroundColor: color, width: dashed ? 9 : 22 }]} />
        {dashed ? <View style={[styles.swatch, { backgroundColor: color, width: 9 }]} /> : null}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      </View>
      <ThemedText style={styles.reading} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  startLabel: { position: 'absolute', left: PAD.x + 4 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: Spacing.one },
  legend: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.two },
  legendItem: { flex: 1, gap: 2 },
  legendLabel: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  reading: { fontSize: 20, lineHeight: 27, fontWeight: 700, fontVariant: ['tabular-nums'] },
  swatchRow: { flexDirection: 'row', gap: 4 },
  swatch: { height: 4, borderRadius: 2 },
});
