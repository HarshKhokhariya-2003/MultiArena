import React, { useCallback, useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { PlayerId } from '../core/GameTypes';
import type { InputManager } from '../input/InputManager';
import { colors, useWidgetTouches, PLAYER_COLOR_FALLBACK } from './widgetKit';

export type HoldButtonProps = {
  player: PlayerId;
  input: InputManager;
  id: string;
  label: string;
  size?: number;
  /** Time to hold before `onHold` fires. */
  holdMs?: number;
  color?: string;
  rotated?: boolean;
  onHold?: () => void;
};

/** Button that fills while held and fires once when full. Releasing early cancels cleanly. */
export const HoldButton = React.memo(function HoldButton({ player, input, id, label, size = 84, holdMs = 700, color, rotated, onHold }: HoldButtonProps) {
  const tint = color ?? PLAYER_COLOR_FALLBACK[player];
  const fill = useSharedValue(0);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const clear = useCallback(() => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } }, []);
  const down = useCallback(() => {
    input.setVirtualButton(player, id, true);
    fill.value = withTiming(1, { duration: holdMs, easing: Easing.linear });
    clear();
    timer.current = setTimeout(() => { timer.current = null; onHold?.(); input.emit({ type: 'hold', player, id, durationMs: holdMs }); }, holdMs);
  }, [input, player, id, fill, holdMs, clear, onHold]);
  const up = useCallback(() => {
    clear();
    cancelAnimation(fill);
    fill.value = withTiming(0, { duration: 120 });
    input.setVirtualButton(player, id, false);
  }, [clear, fill, input, player, id]);
  useEffect(() => clear, [clear]);
  const { handlers } = useWidgetTouches({ onDown: down, onUp: up, onCancel: up }, true);
  const bar = useAnimatedStyle(() => ({ height: `${fill.value * 100}%` }));
  return (
    <View accessible accessibilityRole="button" accessibilityLabel={`${label}, hold`} style={[{ width: size, height: size }, rotated && styles.rotated]} {...handlers}>
      <View style={[styles.face, { borderRadius: size / 2 }, styles.baseFill]} pointerEvents="none">
        <Animated.View style={[styles.fill, { backgroundColor: tint }, bar]} />
        <Text style={styles.text}>{label}</Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  baseFill: { backgroundColor: 'rgba(11,11,18,0.45)' },
  face: { flex: 1, borderWidth: 3, borderColor: colors.ink, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  fill: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  text: { color: colors.text, fontSize: 13, fontWeight: '900', letterSpacing: 0.6, textTransform: 'uppercase', textShadowColor: colors.ink, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 },
  rotated: { transform: [{ rotate: '180deg' }] },
});
