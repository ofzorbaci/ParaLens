import { useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { compareSummary } from '@/lib/chart-summary';

import { ThemedText } from '@/components/themed-text';
import { Card, Choice, Pct } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useScrub } from '@/hooks/use-scrub';
import { useMasked } from '@/hooks/use-masked';
import { useTheme } from '@/hooks/use-theme';
import { COMPARE_LABELS, COMPARE_PERIODS, compareSeries, type CompareKey, type CompareLine } from '@/lib/compare';
import { formatMonth, formatTL, todayISO } from '@/lib/format';
import { useStore } from '@/state/store';

const HEIGHT = 200;
const PAD = { top: 12, bottom: 12, x: 6 };

function shortMonth(month: string): string {
  const [name, year] = formatMonth(month).split(' ');
  return `${name.slice(0, 3)} ${year}`;
}

/** The portfolio against dollar, gram gold, deposit and cash, in today's purchasing power. */
export function CompareCard() {
  const theme = useTheme();
  useMasked();
  const holdings = useStore((s) => s.holdings);
  const prices = useStore((s) => s.prices);
  const feed = useStore((s) => s.feed);
  const settings = useStore((s) => s.calcSettings);
  const index = useStore((s) => s.cpi.index);
  const [months, setMonths] = useState('12');
  const [width, setWidth] = useState(0);
  // Seven lines at once is a lot: any of them can be hidden by tapping its row.
  const [hidden, setHidden] = useState<Set<CompareKey>>(new Set());
  const toggle = (k: CompareKey) =>
    setHidden((h) => {
      const next = new Set(h);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const c = compareSeries({ holdings, months: Number(months), today: todayISO(), prices, feed, settings, index });
  const color: Record<CompareKey, string> = {
    portfolio: theme.accent,
    usd: theme.text,
    eur: theme.chartEur,
    bist100: theme.chartBist,
    gold: theme.chartGold,
    deposit: theme.chartMuted,
    cash: theme.negative,
  };

  const visible = c.lines.filter((l) => !hidden.has(l.key));
  const values = visible.flatMap((l) => l.points.map((p) => p.value));
  const min = Math.min(100, ...values);
  const max = Math.max(100, ...values);
  const span = max - min || 1;
  const innerW = Math.max(1, width - PAD.x * 2);
  const count = c.lines[0]?.points.length ?? 1;
  const x = (i: number) => PAD.x + (count === 1 ? innerW : (i / (count - 1)) * innerW);
  const y = (v: number) => PAD.top + (1 - (v - min) / span) * (HEIGHT - PAD.top - PAD.bottom);
  const path = (l: CompareLine) => l.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const { gesture, picked } = useScrub(count, width, PAD.x);
  // While a finger is on the chart the rows read that month instead of today.
  const realAt = (l: CompareLine) => (picked === undefined ? l.real : l.points[picked].value / 100 - 1);
  const sorted = [...c.lines].sort((a, b) => b.real - a.real);
  const tm = c.timeMachine;

  return (
    <Card>
      <ThemedText style={styles.title}>Kıyas: bugünün lirasıyla</ThemedText>
      <ThemedText type="caption" themeColor="textSecondary">
        Hepsi 100’den başlar. 100’ün üstü enflasyonu yendi, altı alım gücü kaybetti.
      </ThemedText>
      <Choice options={COMPARE_PERIODS.map((p) => ({ value: String(p.months), label: p.label }))} value={months} onChange={setMonths} />

      <GestureDetector gesture={gesture}>
      <View
        collapsable={false}
        onLayout={onLayout}
        style={{ height: HEIGHT }}
        accessible
        accessibilityRole="image"
        accessibilityLabel={compareSummary(
          COMPARE_PERIODS.find((p) => String(p.months) === months)?.label ?? '',
          visible.map((l) => ({ label: COMPARE_LABELS[l.key], real: l.real })),
        )}>
        {width > 0 && count > 1 && (
          <Svg width={width} height={HEIGHT}>
            <Line x1={PAD.x} x2={width - PAD.x} y1={y(100)} y2={y(100)} stroke={theme.border} strokeDasharray="3 4" />
            {visible
              .filter((l) => l.key !== 'portfolio')
              .map((l) => (
                <Path
                  key={l.key}
                  d={path(l)}
                  stroke={color[l.key]}
                  strokeWidth={2}
                  strokeDasharray={l.key === 'cash' ? '6 5' : undefined}
                  fill="none"
                />
              ))}
            {visible
              .filter((l) => l.key === 'portfolio')
              .map((l) => (
                <Path key={l.key} d={path(l)} stroke={color.portfolio} strokeWidth={3.5} strokeLinejoin="round" fill="none" />
              ))}
            {picked !== undefined && (
              <>
                <Line x1={x(picked)} x2={x(picked)} y1={4} y2={HEIGHT - 4} stroke={theme.text} strokeWidth={1.5} />
                {visible.map((l) => (
                  <Circle key={l.key} cx={x(picked)} cy={y(l.points[picked].value)} r={5} fill={color[l.key]} stroke={theme.backgroundElement} strokeWidth={2} />
                ))}
              </>
            )}
          </Svg>
        )}
      </View>
      </GestureDetector>
      <View style={styles.axis}>
        <ThemedText type="caption" themeColor="textSecondary">
          {shortMonth(c.start)}
        </ThemedText>
        {picked !== undefined && c.lines[0] && <ThemedText type="smallBold">{formatMonth(c.lines[0].points[picked].month)}</ThemedText>}
        <ThemedText type="caption" themeColor="textSecondary">
          Bugün
        </ThemedText>
      </View>

      <View style={styles.rows}>
        {sorted.map((l) => {
          const off = hidden.has(l.key);
          return (
            <Pressable
              key={l.key}
              accessibilityRole="switch"
              accessibilityState={{ checked: !off }}
              accessibilityLabel={`${COMPARE_LABELS[l.key]} çizgisi`}
              onPress={() => toggle(l.key)}
              style={[styles.row, off && styles.off]}>
              <View style={[styles.swatch, { backgroundColor: off ? theme.border : color[l.key] }]} />
              <ThemedText style={[styles.rowLabel, l.key === 'portfolio' && styles.bold]}>{COMPARE_LABELS[l.key]}</ThemedText>
              <Pct ratio={realAt(l)} size={16} />
            </Pressable>
          );
        })}
        <ThemedText type="caption" themeColor="textSecondary">
          Gizlemek için satıra dokun.
        </ThemedText>
      </View>

      {tm && (
        <View style={[styles.machine, { backgroundColor: theme.info }]}>
          <ThemedText type="smallBold" style={{ color: theme.infoText }}>
            Zaman makinesi
          </ThemedText>
          <ThemedText type="small" style={{ color: theme.infoText }}>
            {formatMonth(tm.month)} sonunda birikimin {formatTL(tm.then)} idi. Bugünün fiyatlarıyla bu{' '}
            {formatTL(tm.thenToday)} eder. Bugün {formatTL(tm.now)}:{' '}
            {tm.now >= tm.thenToday
              ? `alım gücün ${formatTL(tm.now - tm.thenToday)} arttı.`
              : `alım gücün ${formatTL(tm.thenToday - tm.now)} eridi.`}
          </ThemedText>
        </View>
      )}

      <ThemedText type="caption" themeColor="textSecondary">
        {!c.lines.some((l) => l.key === 'portfolio')
          ? 'Birikimin çizgisi için daha kısa bir dönem seç. '
          : c.excluded > 0
            ? `Dönem içinde aldığın ${c.excluded} varlık dahil değil. `
            : ''}
        Kaynak: ECB, Dünya Bankası, Borsa İstanbul, TCMB.{c.estimated ? ' Ara aylar tahmini.' : ''} Geçmiş, geleceği göstermez.
      </ThemedText>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 19, lineHeight: 26, fontWeight: 700 },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
  rows: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  rowLabel: { flex: 1, fontSize: 15 },
  bold: { fontWeight: 700 },
  off: { opacity: 0.45 },
  swatch: { width: 14, height: 4, borderRadius: 2 },
  machine: { borderRadius: 14, padding: Spacing.three, gap: 4 },
});
