import React, { useCallback, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { colors } from './widgetKit';

/** Bar that shows a 0..1 value driven by a shared value (no React re-render while it moves). */
export const PowerMeter = React.memo(function PowerMeter({ value, width = 200, height = 20, color = '#FFB52A', vertical }: { value: SharedValue<number>; width?: number; height?: number; color?: string; vertical?: boolean }) {
  const fill = useAnimatedStyle(() => (vertical ? { height: `${value.value * 100}%` } : { width: `${value.value * 100}%` }));
  return (
    <View style={[styles.track, { width, height, borderRadius: Math.min(width, height) / 2 }]} accessibilityRole="progressbar" accessibilityLabel="Power">
      <Animated.View style={[vertical ? styles.fillV : styles.fillH, { backgroundColor: color }, fill]} />
    </View>
  );
});

/** Charge-and-release helper: call `start` on press, `release` on lift. Power ramps 0 -> 1 over `durationMs`. */
export function usePowerCharge(durationMs = 900, onRelease?: (power: number) => void) {
  const power = useSharedValue(0);
  const charging = useRef(false);
  const start = useCallback(() => {
    charging.current = true;
    power.value = 0;
    power.value = withTiming(1, { duration: durationMs, easing: Easing.inOut(Easing.quad) });
  }, [power, durationMs]);
  const release = useCallback(() => {
    if (!charging.current) return;
    charging.current = false;
    const p = power.value;
    cancelAnimation(power);
    power.value = withTiming(0, { duration: 160 });
    onRelease?.(p);
  }, [power, onRelease]);
  return { power, start, release };
}

const styles = StyleSheet.create({
  track: { backgroundColor: 'rgba(11,11,18,0.55)', borderWidth: 3, borderColor: colors.ink, overflow: 'hidden', justifyContent: 'flex-end' },
  fillH: { height: '100%' },
  fillV: { width: '100%' },
});
