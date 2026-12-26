import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { Canvas, Picture, Skia, createPicture, type SkPicture } from '@shopify/react-native-skia';
import { useSharedValue } from 'react-native-reanimated';
import { Painter } from '../../shared/rendering/Painter';
import { Gfx } from '../../shared/rendering/premium/Gfx';
import { probeEnd, probeStart } from '../InputProbe';
import { areaFor } from '../QuickTapLayout';
import type { QuickTapEngine } from '../QuickTapEngine';
import { perfNow } from '../ReactionTimer';
import type { Owner, QtEnv, QtEvent } from '../QuickTapTypes';
import { SIGNAL } from './QuickTapArt';
import { QuickTapFx } from './QuickTapFx';
import { drawScene, padGeometry } from './QuickTapScene';

const EMPTY: SkPicture = createPicture(() => undefined, Skia.XYWHRect(0, 0, 1, 1));

export type QuickTapViewProps = {
  engine: QuickTapEngine | null;
  env: QtEnv;
  lowQuality: boolean;
  calm: boolean;
  colors: readonly [string, string];
  names: readonly [string, string];
  headline: string;
  subline: string;
  /** The frame pump runs only while true (not paused, not finished). */
  running: boolean;
  onSize: (w: number, h: number) => void;
  /** Called from the frame pump AFTER the frame was handed to Skia, so audio for GO always follows the visual. */
  onEvents: (events: QtEvent[], now: number) => void;
  testID?: string;
};

type TouchLike = { identifier: number; locationX: number; locationY: number; timestamp?: number };

/**
 * The play surface. One animation-frame callback does: read the clock, advance the engine (which stamps the GO moment),
 * paint the frame, then hand the events to the screen. Touches are read from the raw touch events of this view, converted
 * with the engine's calibrated clock, and written straight into the engine: no React state in the timing path.
 */
export const QuickTapView = React.memo(function QuickTapView(props: QuickTapViewProps) {
  const picture = useSharedValue<SkPicture>(EMPTY);
  const painter = useMemo(() => new Painter(), []);
  const gfx = useMemo(() => new Gfx(), []);
  const fx = useMemo(() => new QuickTapFx(), []);
  const latest = useRef(props);
  latest.current = props;
  const raf = useRef<number | null>(null);
  const pressAt = useRef<[number, number]>([-1e9, -1e9]);

  fx.particleScale = props.lowQuality ? 0.3 : 1;
  fx.calm = props.calm;

  useEffect(() => () => { if (raf.current !== null) cancelAnimationFrame(raf.current); painter.dispose(); gfx.dispose(); }, [painter, gfx]);

  const applyFx = useCallback((events: QtEvent[], now: number) => {
    const eng = latest.current.engine;
    if (!eng) return;
    const L = eng.layout;
    const colors = latest.current.colors;
    const pad = (o: Owner) => padGeometry(areaFor(L, o));
    for (const e of events) {
      switch (e.k) {
        case 'tap': if (e.valid) { pressAt.current[e.who] = now; const g = pad(e.who); fx.ripple(e.who, g.cx, g.cy, colors[e.who], now, g.r * 0.9, 360); } break;
        case 'reaction': if (!e.late) { pressAt.current[e.who] = now; const g = pad(e.who); fx.ripple(e.who, g.cx, g.cy, SIGNAL.good, now, g.r * 1.1, 520); } break;
        case 'falseStart': { const g = pad(e.who); fx.popup(e.who, g.cx, g.cy, 'FALSE START', SIGNAL.bad, now, 26); fx.ripple(e.who, g.cx, g.cy, SIGNAL.bad, now, g.r * 1.1, 520); break; }
        case 'wrong': { const g = pad(e.who); fx.popup(e.who, g.cx, g.cy, 'WRONG', SIGNAL.bad, now, 26); break; }
        case 'hit': fx.ripple(e.who, e.x, e.y, SIGNAL.good, now, 52, 420); fx.popup(e.who, e.x, e.y - 14, `+${e.points}`, e.kind === 'bonus' ? SIGNAL.gold : '#FFFFFF', now, e.mult > 1 ? 26 : 22); break;
        case 'miss': fx.ripple(e.who, e.x, e.y, SIGNAL.bad, now, 36, 360); if (e.points < 0) fx.popup(e.who, e.x, e.y - 12, `${e.points}`, SIGNAL.bad, now, 18); break;
        case 'distractor': fx.ripple(e.who, e.x, e.y, SIGNAL.bad, now, 56, 420); fx.popup(e.who, e.x, e.y - 14, `${e.points}`, SIGNAL.bad, now, 24); break;
        case 'judge': { const g = pad(e.who); const col = e.j === 'perfect' ? SIGNAL.gold : e.j === 'miss' ? SIGNAL.bad : SIGNAL.good; fx.ripple(e.who, g.cx, g.cy, col, now, g.r, 480); if (e.j === 'perfect') fx.confetti(e.who, g.cx, g.cy, now, 14, [SIGNAL.gold, '#FFFFFF']); break; }
        case 'roundEnd': if (e.winner !== null) { const g = pad(e.winner); fx.confetti(e.winner, g.cx, g.cy, now, 16, [colors[e.winner], SIGNAL.gold, '#FFFFFF']); } break;
        case 'matchEnd': {
          const r = eng.mode.result();
          const w: Owner | null = r.winner === 'p1' ? 0 : r.winner === 'p2' ? 1 : null;
          if (w !== null) { const g = pad(w); fx.confetti(w, g.cx, g.cy, now, 60, [colors[w], SIGNAL.gold, '#FFFFFF', '#3DFFA0']); }
          break;
        }
        default: break;
      }
    }
  }, [fx]);

  const paint = useCallback((now: number) => {
    const pr = latest.current;
    const eng = pr.engine;
    if (!eng) return;
    const L = eng.layout;
    fx.prune(now);
    const held: [number, number] = [eng.pointers.countFor(0), eng.pointers.countFor(1)];
    picture.value = createPicture(c => {
      drawScene(c, painter, gfx, { engine: eng, now, env: pr.env, low: pr.lowQuality, calm: pr.calm, colors: pr.colors, names: pr.names, pressAt: pressAt.current, held, fx, headline: pr.headline, subline: pr.subline });
    }, Skia.XYWHRect(0, 0, L.w, L.h));
  }, [fx, gfx, painter, picture]);

  const frame = useCallback(() => {
    raf.current = null;
    const pr = latest.current;
    const eng = pr.engine;
    if (!eng || eng.isDisposed) return;
    const now = perfNow();
    eng.tick(now);
    paint(now);
    const events = eng.drain();
    if (events.length) { applyFx(events, now); pr.onEvents(events, now); }
    if (latest.current.running) raf.current = requestAnimationFrame(frame);
  }, [applyFx, paint]);

  useEffect(() => {
    if (raf.current !== null) { cancelAnimationFrame(raf.current); raf.current = null; }
    if (props.engine) { if (props.running) raf.current = requestAnimationFrame(frame); else paint(perfNow()); }
  }, [props.engine, props.running, frame, paint]);

  // Re-paint when static inputs change while idle.
  useEffect(() => { if (!props.running && props.engine) paint(perfNow()); }, [props.env, props.lowQuality, props.headline, props.running, props.engine, paint]);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    gfx.clearPictures();
    latest.current.onSize(width, height);
  }, [gfx]);

  const onTouchStart = useCallback((e: GestureResponderEvent) => {
    const t0 = probeStart();
    const handlerNow = perfNow();
    const eng = latest.current.engine;
    if (!eng) return;
    const ne = e.nativeEvent;
    const changed = ne.changedTouches as unknown as readonly TouchLike[];
    let ids: number[] | undefined;
    if (eng.pointers.size > 0) { ids = []; const all = ne.touches as unknown as readonly TouchLike[]; for (let i = 0; i < all.length; i++) ids.push(all[i].identifier); }
    for (let i = 0; i < changed.length; i++) {
      const tc = changed[i];
      eng.touchDown(tc.identifier, tc.locationX, tc.locationY, tc.timestamp ?? ne.timestamp, handlerNow, ids);
    }
    const ts = changed.length ? changed[0].timestamp ?? ne.timestamp : undefined;
    probeEnd(t0, typeof ts === 'number' ? handlerNow - eng.touchClock.convert(ts, handlerNow) : 0, eng.touchClock.offsetMs);
  }, []);
  const onTouchEnd = useCallback((e: GestureResponderEvent) => {
    const eng = latest.current.engine;
    if (!eng) return;
    const changed = e.nativeEvent.changedTouches as unknown as readonly TouchLike[];
    for (let i = 0; i < changed.length; i++) eng.touchUp(changed[i].identifier);
  }, []);
  const onTouchCancel = useCallback((e: GestureResponderEvent) => {
    const eng = latest.current.engine;
    if (!eng) return;
    const changed = e.nativeEvent.changedTouches as unknown as readonly TouchLike[];
    for (let i = 0; i < changed.length; i++) eng.touchCancel(changed[i].identifier);
  }, []);

  return (
    <View style={styles.fill} onLayout={onLayout} testID={props.testID} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onTouchCancel={onTouchCancel}>
      <Canvas style={styles.fill} pointerEvents="none"><Picture picture={picture} /></Canvas>
    </View>
  );
});

const styles = StyleSheet.create({ fill: { flex: 1 } });
