import React, { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, RadialGradient, Stop } from 'react-native-svg';
import { darken, lighten } from '../rendering/premium/Gfx';
import type { PlayerId } from '../core/GameTypes';
import type { InputManager } from '../input/InputManager';
import { ControlGlyph, iconFor, type ControlIconName } from './ControlIcons';
import { useWidgetTouches, PLAYER_COLOR_FALLBACK } from './widgetKit';

export type ActionButtonProps = {
  player: PlayerId;
  input: InputManager;
  /** Button id reported to the game. */
  id: string;
  label: string;
  size?: number;
  color?: string;
  rotated?: boolean;
  /** Icon art; chosen from the label when omitted. */
  icon?: ControlIconName;
  /** 0..1 fraction recharged; a partial ring shows the cooldown. Omit for buttons without one. */
  charge?: number;
  /** Fired on press-down, e.g. a haptic tick. */
  onPressIn?: () => void;
  onPressOut?: () => void;
  disabled?: boolean;
};

/** Multi-finger-safe button: pressed while any owned finger is down, released on lift/cancel/unmount. */
export const ActionButton = React.memo(function ActionButton({ player, input, id, label, size = 76, color, rotated, icon, charge, onPressIn, onPressOut, disabled }: ActionButtonProps) {
  const tint = color ?? PLAYER_COLOR_FALLBACK[player];
  const sink = useSharedValue(0);
  const down = useCallback(() => {
    if (disabled) return;
    sink.value = withTiming(1, { duration: 60 });
    input.setVirtualButton(player, id, true);
    onPressIn?.();
  }, [disabled, input, player, id, sink, onPressIn]);
  const up = useCallback(() => {
    sink.value = withTiming(0, { duration: 90 });
    input.setVirtualButton(player, id, false);
    onPressOut?.();
  }, [input, player, id, sink, onPressOut]);
  const { handlers } = useWidgetTouches({ onDown: down, onUp: up, onCancel: up }, true);
  const face = useAnimatedStyle(() => ({ transform: [{ translateY: sink.value * 3 }, { scale: 1 - sink.value * 0.04 }] }));
  const glow = useAnimatedStyle(() => ({ opacity: sink.value }));

  const art = icon ?? iconFor(label);
  const S = 100; // viewBox size
  const ready = charge === undefined || charge >= 1;
  const ringLen = 2 * Math.PI * 46;
  const iconSize = size * (size > 64 ? 0.4 : 0.44);
  const showLabel = size >= 56 && art !== 'left' && art !== 'right';

  return (
    <View
      accessible
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={[{ width: size, height: size }, rotated && styles.rotated, disabled && styles.disabled]}
      {...handlers}>
      <Animated.View style={[StyleSheet.absoluteFill, face]} pointerEvents="none">
        <Svg width={size} height={size} viewBox={`0 0 ${S} ${S}`}>
          <Defs>
            <LinearGradient id="bezel" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#E8EDF5" />
              <Stop offset="0.5" stopColor="#5B6577" />
              <Stop offset="1" stopColor="#1A1E27" />
            </LinearGradient>
            <RadialGradient id="face" cx="0.38" cy="0.3" rx="0.8" ry="0.8">
              <Stop offset="0" stopColor={lighten(tint, 0.5)} />
              <Stop offset="0.55" stopColor={tint} />
              <Stop offset="1" stopColor={darken(tint, 0.5)} />
            </RadialGradient>
          </Defs>
          <Circle cx={52} cy={56} r={46} fill="#000" opacity={0.35} />
          <Circle cx={50} cy={50} r={48} fill="url(#bezel)" />
          <Circle cx={50} cy={50} r={41} fill="#0E1118" />
          <Circle cx={50} cy={50} r={38} fill="url(#face)" />
          <Circle cx={50} cy={50} r={38} fill="none" stroke="#FFFFFF" strokeOpacity={0.25} strokeWidth={1.5} />
          <G opacity={0.55}>
            <Circle cx={38} cy={30} r={11} fill="#FFFFFF" opacity={0.35} />
          </G>
          {charge !== undefined && !ready ? (
            <Circle cx={50} cy={50} r={46} fill="none" stroke="#FFE14D" strokeWidth={4} strokeLinecap="round" strokeDasharray={`${ringLen * Math.max(0.02, charge)} ${ringLen}`} transform="rotate(-90 50 50)" />
          ) : null}
        </Svg>
        <Animated.View style={[styles.pressGlow, { borderRadius: size / 2, backgroundColor: lighten(tint, 0.6) }, glow]} />
        <View style={styles.center}>
          <View style={showLabel ? styles.iconWithLabel : undefined}>
            <Svg width={iconSize} height={iconSize} viewBox="0 0 24 24"><ControlGlyph name={art} color="#10141C" /></Svg>
            {showLabel ? <Text style={[styles.text, { fontSize: Math.max(8, size * 0.13) }]} numberOfLines={1}>{label}</Text> : null}
          </View>
        </View>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  iconWithLabel: { alignItems: 'center', marginTop: 1 },
  text: { color: '#10141C', fontWeight: '900', letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 1 },
  pressGlow: { ...StyleSheet.absoluteFill, opacity: 0, margin: 6, backgroundColor: '#fff' },
  rotated: { transform: [{ rotate: '180deg' }] },
  disabled: { opacity: 0.4 },
});
