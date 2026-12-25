import { useCallback, useEffect, useRef } from 'react';
import type { GestureResponderEvent, LayoutChangeEvent } from 'react-native';
import { runOnJS } from 'react-native-reanimated';
import { gameColors as colors } from '../../../theme';
import { PLAYER_COLOR_FALLBACK } from './widgetColors';

export { PLAYER_COLOR_FALLBACK, colors, runOnJS };

type Touch = { id: number; x: number; y: number };
const read = (e: GestureResponderEvent, changed = true): Touch[] => {
  const list = changed ? e.nativeEvent.changedTouches : e.nativeEvent.touches;
  const out: Touch[] = [];
  for (let i = 0; i < list.length; i++) out.push({ id: list[i].identifier as unknown as number, x: list[i].locationX, y: list[i].locationY });
  return out;
};

export type WidgetHandlers = {
  onDown?: (t: Touch) => void;
  onMove?: (t: Touch) => void;
  onUp?: (t: Touch) => void;
  onCancel?: (t: Touch) => void;
};

/**
 * Tracks a widget's own fingers by identifier so two widgets (or two players) can be touched at the same time
 * without ever interfering. `single` makes the widget ignore extra fingers once it is held.
 */
export function useWidgetTouches(handlers: WidgetHandlers, single: boolean) {
  const h = useRef(handlers);
  h.current = handlers;
  const owner = useRef<number | null>(null);
  const held = useRef(new Set<number>());

  const onTouchStart = useCallback((e: GestureResponderEvent) => {
    for (const t of read(e)) {
      if (single && owner.current !== null) continue;
      if (single) owner.current = t.id;
      held.current.add(t.id);
      h.current.onDown?.(t);
    }
  }, [single]);
  const onTouchMove = useCallback((e: GestureResponderEvent) => {
    for (const t of read(e)) if (held.current.has(t.id) && (!single || owner.current === t.id)) h.current.onMove?.(t);
  }, [single]);
  const finish = useCallback((e: GestureResponderEvent, cancelled: boolean) => {
    for (const t of read(e)) {
      if (!held.current.has(t.id)) continue;
      held.current.delete(t.id);
      if (owner.current === t.id) owner.current = null;
      (cancelled ? h.current.onCancel : h.current.onUp)?.(t);
    }
  }, []);
  const onTouchEnd = useCallback((e: GestureResponderEvent) => finish(e, false), [finish]);
  const onTouchCancel = useCallback((e: GestureResponderEvent) => finish(e, true), [finish]);

  /** Release everything this widget holds (unmount, pause). */
  const releaseAll = useCallback(() => {
    held.current.forEach(id => h.current.onCancel?.({ id, x: 0, y: 0 }));
    held.current.clear();
    owner.current = null;
  }, []);
  useEffect(() => releaseAll, [releaseAll]);

  return { handlers: { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel }, releaseAll };
}

export const useLayoutSize = () => {
  const size = useRef({ width: 0, height: 0 });
  const onLayout = useCallback((e: LayoutChangeEvent) => { size.current = { width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height }; }, []);
  return { size, onLayout };
};
