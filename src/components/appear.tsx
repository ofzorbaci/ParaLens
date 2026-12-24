import { useState } from 'react';
import type { ViewProps } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';

export const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);

const ENTRANCES = {
  rise: {
    animationName: { from: { opacity: 0, transform: [{ translateY: 8 }] }, to: { opacity: 1, transform: [{ translateY: 0 }] } },
    animationDuration: 250,
    animationTimingFunction: EASE_OUT,
  },
  grow: {
    animationName: { from: { opacity: 0, transform: [{ scale: 0.95 }] }, to: { opacity: 1, transform: [{ scale: 1 }] } },
    animationDuration: 300,
    animationTimingFunction: EASE_OUT,
  },
} as const;

/** Plays one entrance when it mounts; with `play` false, or reduced motion on, the content is simply there. */
export function Appear({ entrance, play = true, style, ...rest }: ViewProps & { entrance: keyof typeof ENTRANCES; play?: boolean }) {
  const still = useReducedMotion();
  // Fixed at mount: a later re-render neither replays the entrance nor cuts it short.
  const [animate] = useState(play && !still);
  return <Animated.View {...rest} style={[style, animate && ENTRANCES[entrance]]} />;
}
