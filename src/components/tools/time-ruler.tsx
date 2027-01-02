import { useIsFocused } from 'expo-router';
import { memo, useEffect, useImperativeHandle, useRef, useState, type ComponentRef, type Ref } from 'react';
import { ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Brand } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { tick } from '@/lib/haptics';

/** Width of one month. */
const STEP = 9;
const HEIGHT = 58;
const YEAR = 12;

export type RulerHandle = { goTo: (step: number) => void };

/**
 * A ruler of months that slides under a fixed gold needle. It stops on whole months and ticks under
 * the finger; the first time it is on screen it glides to `start` by itself.
 */
export function TimeRuler({
  ref,
  firstYear,
  today,
  steps,
  start,
  step,
  label,
  onStep,
}: {
  ref: Ref<RulerHandle>;
  /** year of step 0, which is a January */
  firstYear: number;
  today: number;
  steps: number;
  start: number;
  step: number;
  /** what the needle points at, for screen readers */
  label: string;
  onStep: (step: number) => void;
}) {
  const still = useReducedMotion();
  const focused = useIsFocused();
  const [width, setWidth] = useState(0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const touched = useRef(false);
  const opened = useRef(false);
  const last = useRef(0);

  const goTo = (s: number) => {
    touched.current = false;
    scroll.current?.scrollTo({ x: Math.max(0, Math.min(steps - 1, s)) * STEP, animated: !still });
  };
  useImperativeHandle(ref, () => ({ goTo }));

  useEffect(() => {
    // Every tab is mounted at launch: wait until this one is opened.
    if (!focused || width === 0 || opened.current) return;
    opened.current = true;
    scroll.current?.scrollTo({ x: start * STEP, animated: !still });
  }, [focused, width, start, still]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.max(0, Math.min(steps - 1, Math.round(e.nativeEvent.contentOffset.x / STEP)));
    if (next === last.current) return;
    last.current = next;
    if (touched.current) tick();
    onStep(next);
  };

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width || width)}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Zaman çubuğu"
      accessibilityValue={{ text: label }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => goTo(step + (e.nativeEvent.actionName === 'increment' ? YEAR : -YEAR))}>
      <ScrollView
        ref={scroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={STEP}
        scrollEventThrottle={16}
        onScrollBeginDrag={() => {
          touched.current = true;
        }}
        onMomentumScrollEnd={() => {
          touched.current = false;
        }}
        onScroll={onScroll}
        contentContainerStyle={{ paddingHorizontal: width / 2 }}>
        <Scale firstYear={firstYear} today={today} steps={steps} />
      </ScrollView>
      <View pointerEvents="none" style={[styles.needle, { left: width / 2 - 1.5 }]} />
    </View>
  );
}

/** The marks themselves: calendar years up to today, "+1, +2…" after it. Drawn once. */
const Scale = memo(function Scale({ firstYear, today, steps }: { firstYear: number; today: number; steps: number }) {
  const theme = useTheme();
  // One drawing per stretch of a year: a single one would be wider than Android can draw.
  const blocks: { from: number; to: number; label: string; future: boolean }[] = [];
  for (let s = 0; s < today; s += YEAR) blocks.push({ from: s, to: Math.min(s + YEAR, today), label: String(firstYear + s / YEAR), future: false });
  for (let s = today; s < steps - 1; s += YEAR) blocks.push({ from: s, to: Math.min(s + YEAR, steps - 1), label: s === today ? 'Bugün' : `+${(s - today) / YEAR}`, future: true });
  return (
    <View style={{ width: (steps - 1) * STEP, height: HEIGHT, flexDirection: 'row' }}>
      {blocks.map((b) => {
        const count = b.to - b.from;
        const marks = (from: number, to: number, height: number) =>
          Array.from({ length: to - from }, (_, i) => `M${(from + i) * STEP + 1},0v${height}`).join('');
        const color = b.future ? theme.heroNegative : theme.heroMuted;
        // The last part of a year too short for its own label leaves room for "Bugün".
        const crowded = !b.future && count < 6;
        return (
          <View key={b.from} style={{ width: count * STEP }}>
            <Svg width={count * STEP} height={28}>
              <Path d={marks(1, count, 12)} stroke={color} strokeWidth={1.5} opacity={0.55} />
              <Path d={marks(0, 1, 24)} stroke={color} strokeWidth={2} />
            </Svg>
            {!crowded && (
              <ThemedText type="caption" numberOfLines={1} style={[styles.year, { color }]}>
                {b.label}
              </ThemedText>
            )}
          </View>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  needle: { position: 'absolute', top: -6, width: 3, height: 38, borderRadius: 2, backgroundColor: Brand.gold },
  year: { position: 'absolute', top: 32, left: 0, width: 60 },
});
