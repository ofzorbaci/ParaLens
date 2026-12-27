import { isRunningInExpoGo } from 'expo';

/**
 * The "simulate Premium" switch: on the development server and in Expo Go, where a published
 * preview is not __DEV__ and nothing can be bought. A store build is never Expo Go, so there the
 * switch is hidden and a saved "on" is ignored.
 */
export const CAN_SIMULATE_PREMIUM = __DEV__ || isRunningInExpoGo();
