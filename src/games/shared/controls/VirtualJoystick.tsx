import React, { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { darken, lighten } from '../rendering/premium/Gfx';
import type { PlayerId } from '../core/GameTypes';
import type { InputManager } from '../input/InputManager';
import { useWidgetTouches, PLAYER_COLOR_FALLBACK } from './widgetKit';

export type JoystickProps = {
  player: PlayerId;
  input: InputManager;
  size?: number;
  color?: string;
  /** Fraction (0..1) of the radius ignored near the centre. */
  deadZone?: number;
  /** Output multiplier, clamped to 1. */
  sensitivity?: number;
  /** Fraction of the radius the knob may travel. */
  maxRange?: number;
  /** Which way the widget faces; flips its label for a player seated opposite. */
  rotated?: boolean;
  /** Report the axis from the player's own point of view (up on screen = up for them). */
  label?: string;
  onChange?: (x: number, y: number) => void;
};

const ARROWS = [0, 90, 180, 270];

/**
 * Single-finger joystick: a bezelled dish with direction notches and a glowing ring that brightens with deflection,
 * and a domed thumbstick with a soft shadow. The knob moves on the UI thread; only the input manager is updated from JS.
 */
export const VirtualJoystick = React.memo(function VirtualJoystick({ player, input, size = 132, color, deadZone = 0.12, sensitivity = 1, maxRange = 1, rotated, label, onChange }: JoystickProps) {
  const tint = color ?? PLAYER_COLOR_FALLBACK[player];
  const kx = useSharedValue(0);
  const ky = useSharedValue(0);
  const radius = size / 2;
  const travel = radius * 0.62 * maxRange;
  const source = `joystick-${player}`;

  const apply = useCallback((x: number, y: number) => {
    const dx = x - radius;
    const dy = y - radius;
    const len = Math.hypot(dx, dy);
    const n = Math.min(len / travel, 1);
    const k = len > 0 ? Math.min(len, travel) / len : 0;
    kx.value = dx * k;
    ky.value = dy * k;
    let ax = 0;
    let ay = 0;
    if (n >= deadZone && len > 0) {
      const mag = Math.min(1, ((n - deadZone) / (1 - deadZone)) * sensitivity);
      ax = (dx / len) * mag;
      ay = (dy / len) * mag;
    }
    input.setVirtualAxis(player, source, ax, ay);
    onChange?.(ax, ay);
  }, [radius, travel, deadZone, sensitivity, input, player, source, kx, ky, onChange]);

  const release = useCallback(() => {
    kx.value = withSpring(0, { damping: 14, stiffness: 260 });
    ky.value = withSpring(0, { damping: 14, stiffness: 260 });
    input.setVirtualAxis(player, source, 0, 0);
    onChange?.(0, 0);
  }, [input, player, source, kx, ky, onChange]);

  const { handlers } = useWidgetTouches({ onDown: t => apply(t.x, t.y), onMove: t => apply(t.x, t.y), onUp: release, onCancel: release }, true);
  const knobStyle = useAnimatedStyle(() => ({ transform: [{ translateX: kx.value }, { translateY: ky.value }] }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: 0.25 + 0.75 * Math.min(1, Math.hypot(kx.value, ky.value) / travel) }));
  const knobSize = size * 0.46;

  return (
    <View
      accessible
      accessibilityLabel={`${player === 'p1' ? 'Player 1' : 'Player 2'} joystick`}
      style={[{ width: size, height: size }, rotated && styles.rotated]}
      {...handlers}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id="jbezel" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#D5DBE6" />
              <Stop offset="0.5" stopColor="#4C5567" />
              <Stop offset="1" stopColor="#151922" />
            </LinearGradient>
            <RadialGradient id="jdish" cx="0.5" cy="0.5" rx="0.55" ry="0.55">
              <Stop offset="0" stopColor="#1C2230" />
              <Stop offset="0.8" stopColor="#0D1018" />
              <Stop offset="1" stopColor="#06080D" />
            </RadialGradient>
          </Defs>
          <Circle cx={50} cy={53} r={48} fill="#000" opacity={0.35} />
          <Circle cx={50} cy={50} r={48} fill="url(#jbezel)" />
          <Circle cx={50} cy={50} r={43} fill="url(#jdish)" />
          <G opacity={0.55}>
            {ARROWS.map(a => <Path key={a} d="M50 9 56 18H44z" fill="#E8EDF5" transform={`rotate(${a} 50 50)`} />)}
          </G>
          <Circle cx={50} cy={50} r={26} fill="none" stroke="#FFFFFF" strokeOpacity={0.1} strokeWidth={1.2} />
        </Svg>
        <Animated.View style={[StyleSheet.absoluteFill, glowStyle]}>
          <Svg width={size} height={size} viewBox="0 0 100 100">
            <Circle cx={50} cy={50} r={41} fill="none" stroke={tint} strokeWidth={2.6} />
            <Circle cx={50} cy={50} r={44.5} fill="none" stroke={tint} strokeWidth={5} strokeOpacity={0.25} />
          </Svg>
        </Animated.View>
        {label ? <Text style={[styles.label, rotated && styles.labelFlip]}>{label}</Text> : null}
      </View>
      <View style={styles.knobWrap} pointerEvents="none">
        <Animated.View style={[{ width: knobSize, height: knobSize }, knobStyle]}>
          <Svg width={knobSize} height={knobSize} viewBox="0 0 100 100">
            <Defs>
              <RadialGradient id="jknob" cx="0.36" cy="0.3" rx="0.8" ry="0.8">
                <Stop offset="0" stopColor={lighten(tint, 0.6)} />
                <Stop offset="0.5" stopColor={tint} />
                <Stop offset="1" stopColor={darken(tint, 0.55)} />
              </RadialGradient>
            </Defs>
            <Circle cx={54} cy={60} r={46} fill="#000" opacity={0.4} />
            <Circle cx={50} cy={50} r={46} fill="url(#jknob)" />
            <Circle cx={50} cy={50} r={46} fill="none" stroke="#FFFFFF" strokeOpacity={0.3} strokeWidth={2} />
            <Circle cx={50} cy={50} r={27} fill="none" stroke="#000" strokeOpacity={0.18} strokeWidth={2} />
            <Circle cx={39} cy={34} r={12} fill="#FFFFFF" opacity={0.32} />
          </Svg>
        </Animated.View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  knobWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  label: { position: 'absolute', top: 6, alignSelf: 'center', color: '#FFFFFF', fontSize: 10, fontWeight: '800', opacity: 0.8, letterSpacing: 1 },
  labelFlip: { transform: [{ rotate: '180deg' }] },
  rotated: { transform: [{ rotate: '180deg' }] },
});
