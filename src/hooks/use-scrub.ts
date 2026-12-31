import { useState } from 'react';
import { usePanGesture } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { tick } from '@/lib/haptics';

/**
 * A finger sliding sideways over a chart picks the nearest of its `count` points; lifting it goes
 * back to the last one. Vertical drags stay with the page. React only hears about a new point.
 */
export function useScrub(count: number, width: number, padX: number) {
  const [picked, setPicked] = useState<number>();
  const at = useSharedValue(-1);
  const pick = (i: number) => {
    setPicked(i < 0 ? undefined : i);
    if (i >= 0) tick();
  };
  const gesture = usePanGesture({
    activeOffsetX: [-6, 6],
    failOffsetY: [-12, 12],
    enabled: count > 1,
    onUpdate: (e) => {
      'worklet';
      const share = (e.x - padX) / Math.max(1, width - padX * 2);
      const i = Math.max(0, Math.min(count - 1, Math.round(share * (count - 1))));
      if (i !== at.get()) {
        at.set(i);
        scheduleOnRN(pick, i);
      }
    },
    onFinalize: () => {
      'worklet';
      if (at.get() !== -1) {
        at.set(-1);
        scheduleOnRN(pick, -1);
      }
    },
  });
  // A shorter period may have fewer points than the one picked.
  return { gesture, picked: picked !== undefined && picked < count ? picked : undefined };
}
