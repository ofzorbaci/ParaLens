import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** One light tick when a value steps: the lens switch, a chart moving to another month. */
export function tick() {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
}
