import { useReducedMotion } from 'react-native-reanimated';
import { useSettingsStore } from '../stores/useSettingsStore';

/** True when decorative motion is allowed: respects the OS setting and the in-app override. */
export function useMotionEnabled(): boolean {
  const systemReduced = useReducedMotion();
  const appReduced = useSettingsStore(s => s.reduceMotion);
  return !systemReduced && !appReduced;
}
