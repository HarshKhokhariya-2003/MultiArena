import { useCallback, useEffect, useRef } from 'react';
import type { GestureResponderEvent, LayoutChangeEvent } from 'react-native';
import type { InputManager } from '../input/InputManager';
import { monotonicNow } from '../utils/timeUtils';

type TouchEv = GestureResponderEvent['nativeEvent']['changedTouches'][number];

/**
 * Binds raw React Native touch events to an InputManager. Each finger keeps its own identifier, so two players can
 * touch at the same time. `locationX/Y` are relative to the surface, which must be the touch target (its children
 * should not intercept touches).
 */
export function useGameInput(input: InputManager | null) {
  const ref = useRef(input);
  ref.current = input;

  useEffect(() => () => ref.current?.cancelAll(), []);

  const each = (e: GestureResponderEvent, fn: (im: InputManager, t: TouchEv, now: number) => void) => {
    const im = ref.current;
    if (!im) return;
    const now = monotonicNow();
    const touches = e.nativeEvent.changedTouches;
    for (let i = 0; i < touches.length; i++) fn(im, touches[i], now);
  };

  const onTouchStart = useCallback((e: GestureResponderEvent) => each(e, (im, t, now) => im.pointerDown(t.identifier as unknown as number, t.locationX, t.locationY, now)), []);
  const onTouchMove = useCallback((e: GestureResponderEvent) => each(e, (im, t, now) => im.pointerMove(t.identifier as unknown as number, t.locationX, t.locationY, now)), []);
  const onTouchEnd = useCallback((e: GestureResponderEvent) => each(e, (im, t, now) => im.pointerUp(t.identifier as unknown as number, t.locationX, t.locationY, now)), []);
  const onTouchCancel = useCallback((e: GestureResponderEvent) => each(e, (im, t) => im.pointerCancel(t.identifier as unknown as number)), []);
  const onLayout = useCallback((e: LayoutChangeEvent) => ref.current?.setSurface(e.nativeEvent.layout.width, e.nativeEvent.layout.height), []);

  return { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel, onLayout };
}
