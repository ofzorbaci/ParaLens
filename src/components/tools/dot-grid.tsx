import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';

const COLUMNS = 20;
const ROWS = 5;

/** One circle as path commands, so a hundred of them are only two shapes to draw. */
const circle = (x: number, y: number, r: number) => `M${x - r},${y}a${r},${r} 0 1,0 ${r * 2},0a${r},${r} 0 1,0 ${-r * 2},0`;

/** A hundred lira as a hundred dots: the lit ones are what it can still buy. For dark panels. */
export function DotGrid({ left }: { left: number }) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const lit = Math.max(0, Math.min(100, Math.round(left)));
  const cell = width / COLUMNS;
  const dots = (from: number, to: number) =>
    Array.from({ length: to - from }, (_, k) => {
      const i = from + k;
      return circle(((i % COLUMNS) + 0.5) * cell, (Math.floor(i / COLUMNS) + 0.5) * cell, cell * 0.34);
    }).join('');
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width || width)}
      style={{ width: '100%', maxWidth: 440, aspectRatio: COLUMNS / ROWS }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {width > 0 && (
        <Svg width={width} height={cell * ROWS}>
          <Path d={dots(lit, 100)} fill={theme.heroTrack} />
          <Path d={dots(0, lit)} fill={theme.heroAccent} />
        </Svg>
      )}
    </View>
  );
}
