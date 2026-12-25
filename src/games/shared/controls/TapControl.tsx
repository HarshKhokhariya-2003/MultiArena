import React, { useRef } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { PlayerId } from '../core/GameTypes';
import type { InputManager } from '../input/InputManager';
import { monotonicNow } from '../utils/timeUtils';
import { useWidgetTouches } from './widgetKit';

export type TapControlProps = {
  player: PlayerId;
  input: InputManager;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Maximum finger travel (px) for a touch to still count as a tap. */
  slop?: number;
  maxMs?: number;
  label?: string;
  onTap?: (x: number, y: number) => void;
};

/** A pad that turns quick touches into tap events. Rapid taps with several fingers are each counted. */
export const TapControl = React.memo(function TapControl({ player, input, children, style, slop = 14, maxMs = 300, label, onTap }: TapControlProps) {
  const starts = useRef(new Map<number, { x: number; y: number; t: number }>());
  const { handlers } = useWidgetTouches({
    onDown: t => { starts.current.set(t.id, { x: t.x, y: t.y, t: monotonicNow() }); },
    onUp: t => {
      const s = starts.current.get(t.id);
      starts.current.delete(t.id);
      if (!s || Math.hypot(t.x - s.x, t.y - s.y) > slop || monotonicNow() - s.t > maxMs) return;
      onTap?.(t.x, t.y);
      input.emit({ type: 'tap', player, x: t.x, y: t.y });
    },
    onCancel: t => { starts.current.delete(t.id); },
  }, false);
  return (
    <View accessible accessibilityRole="button" accessibilityLabel={label ?? 'Tap'} style={[styles.fill, style]} {...handlers}>
      <View style={styles.fill} pointerEvents="none">{children}</View>
    </View>
  );
});

const styles = StyleSheet.create({ fill: { flex: 1 } });
