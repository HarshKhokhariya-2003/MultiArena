import React, { useCallback, useRef } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { PlayerId } from '../core/GameTypes';
import type { InputManager } from '../input/InputManager';
import { useLayoutSize, useWidgetTouches } from './widgetKit';

export type DragControlZoneProps = {
  player: PlayerId;
  input: InputManager;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Called with the finger position normalised to the zone (0..1 on each axis). */
  onDrag?: (nx: number, ny: number, phase: 'start' | 'move' | 'end') => void;
  label?: string;
};

/** Single-finger drag area. The game receives normalised coordinates, independent of the zone's pixel size. */
export const DragControlZone = React.memo(function DragControlZone({ player, input, children, style, onDrag, label }: DragControlZoneProps) {
  const { size, onLayout } = useLayoutSize();
  const last = useRef({ x: 0, y: 0 });
  const norm = useCallback((x: number, y: number) => ({
    x: Math.max(0, Math.min(1, x / Math.max(1, size.current.width))),
    y: Math.max(0, Math.min(1, y / Math.max(1, size.current.height))),
  }), [size]);
  const emit = useCallback((x: number, y: number, phase: 'start' | 'move' | 'end') => {
    const n = norm(x, y);
    const dx = n.x - last.current.x;
    const dy = n.y - last.current.y;
    last.current = n;
    onDrag?.(n.x, n.y, phase);
    input.emit({ type: 'drag', player, x: n.x, y: n.y, dx: phase === 'start' ? 0 : dx, dy: phase === 'start' ? 0 : dy, phase });
  }, [norm, onDrag, input, player]);
  const { handlers } = useWidgetTouches({
    onDown: t => emit(t.x, t.y, 'start'),
    onMove: t => emit(t.x, t.y, 'move'),
    onUp: t => emit(t.x, t.y, 'end'),
    onCancel: t => emit(t.x, t.y, 'end'),
  }, true);
  return (
    <View accessible accessibilityLabel={label ?? 'Drag area'} style={[styles.fill, style]} onLayout={onLayout} {...handlers}>
      <View style={styles.fill} pointerEvents="none">{children}</View>
    </View>
  );
});

const styles = StyleSheet.create({ fill: { flex: 1 } });
