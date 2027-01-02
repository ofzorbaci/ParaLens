import { useEffect } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedProps, useReducedMotion, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';

import { Brand, fontFor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatPct } from '@/lib/format';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedLine = Animated.createAnimatedComponent(Line);

const SIZE = 280;
const RADIUS = 122;
const CENTER = { x: SIZE / 2, y: 136 };
const HEIGHT = 200;
/** Room above the arc for the label of the top. */
const HEAD = 26;
/** What the screen edge and the card take from the width, both sides together. */
const MARGINS = 80;
/** Degrees from the top to either end of the scale. */
const SWEEP = 108;
/** Dots on each side of the middle one. */
const SIDE = 12;
const NEEDLE = 86;

const end = (n: number) => formatPct(n).replace(',0', '');

function point(degrees: number, radius: number) {
  'worklet';
  const a = (degrees * Math.PI) / 180;
  return { x: CENTER.x + radius * Math.sin(a), y: CENTER.y - radius * Math.cos(a) };
}

/**
 * The dial from the logo, as a working gauge: the top is `zeroLabel`, right of it is above, left is
 * below. The dots between the top and the needle light up. The needle starts at `from` and settles
 * on `value`, then follows `value` when it changes. `mark` puts a ring on the arc: a second
 * yardstick beside the one at the top.
 */
export function Dial({ value, from = 0, range, zeroLabel, mark: second }: { value: number; from?: number; range: number; zeroLabel: string; mark?: number }) {
  const theme = useTheme();
  const still = useReducedMotion();
  const { width: screen } = useWindowDimensions();
  // An exact size: iOS and the web disagree on `aspectRatio` with a `maxWidth`.
  const width = Math.min(SIZE, screen - MARGINS);
  const height = (width * (HEIGHT + HEAD)) / SIZE;
  const mark = { fontFamily: fontFor(700), fontSize: 16 };
  const target = Math.max(-1, Math.min(1, value / range)) * SWEEP;
  const angle = useSharedValue(still ? target : Math.max(-1, Math.min(1, from / range)) * SWEEP);
  useEffect(() => {
    angle.set(still ? target : withSpring(target, { duration: 550, dampingRatio: 0.85 }));
  }, [angle, still, target]);

  const needle = useAnimatedProps(() => {
    const tip = point(angle.get(), NEEDLE);
    return { x2: tip.x, y2: tip.y };
  });

  return (
    <View style={{ width, height, alignSelf: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height} viewBox={`0 ${-HEAD} ${SIZE} ${HEIGHT + HEAD}`}>
        {Array.from({ length: SIDE * 2 + 1 }, (_, i) => {
          const step = i - SIDE;
          const degrees = (step / SIDE) * SWEEP;
          return step === 0 ? (
            <Circle key={i} cx={point(0, RADIUS).x} cy={point(0, RADIUS).y} r={6} fill={Brand.gold} />
          ) : (
            <Dot key={i} degrees={degrees} angle={angle} off={theme.heroTrack} on={step > 0 ? theme.heroAccent : theme.heroNegative} />
          );
        })}
        {second !== undefined && (
          <Circle
            cx={point(Math.max(-1, Math.min(1, second / range)) * SWEEP, RADIUS).x}
            cy={point(Math.max(-1, Math.min(1, second / range)) * SWEEP, RADIUS).y}
            r={9}
            fill={theme.hero}
            stroke={theme.heroText}
            strokeWidth={3}
          />
        )}
        <AnimatedLine x1={CENTER.x} y1={CENTER.y} animatedProps={needle} stroke={Brand.gold} strokeWidth={7} strokeLinecap="round" />
        <Circle cx={CENTER.x} cy={CENTER.y} r={11} fill={Brand.gold} />
        {/* Part of the drawing, so they cannot drift away from the arc. */}
        <SvgText {...mark} x={CENTER.x} y={-6} textAnchor="middle" fill={Brand.gold}>{zeroLabel}</SvgText>
        <SvgText {...mark} fontSize={14} x={2} y={HEIGHT - 3} fill={theme.heroMuted}>{end(-range)}</SvgText>
        <SvgText {...mark} fontSize={14} x={SIZE - 2} y={HEIGHT - 3} textAnchor="end" fill={theme.heroMuted}>{end(range)}</SvgText>
      </Svg>
    </View>
  );
}

function Dot({ degrees, angle, off, on }: { degrees: number; angle: SharedValue<number>; off: string; on: string }) {
  const { x, y } = point(degrees, RADIUS);
  const lit = useAnimatedProps(() => ({
    opacity: degrees > 0 ? (angle.get() >= degrees - 1 ? 1 : 0) : angle.get() <= degrees + 1 ? 1 : 0,
  }));
  return (
    <>
      <Circle cx={x} cy={y} r={4.5} fill={off} />
      <AnimatedCircle cx={x} cy={y} r={5} fill={on} animatedProps={lit} />
    </>
  );
}
