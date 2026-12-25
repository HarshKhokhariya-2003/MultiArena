import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { Canvas, Picture, Skia, createPicture, type SkPicture } from '@shopify/react-native-skia';
import { useSharedValue } from 'react-native-reanimated';
import { Painter } from '../../shared/rendering/Painter';
import { Gfx } from '../../shared/rendering/premium/Gfx';
import { SphereRenderer, spin, yawMatrix, type Mat3 } from '../../shared/precisionSports/SphereBall';
import { GOLF, GolfSim, moverStates } from '../GolfPhysics';
import { BALL_R, type GolfBall, type GolfEvent, type HoleDef, type Pt } from '../GolfTypes';
import { drawAimGuide, drawBurst, drawGolfBall, drawHoleStatic, drawMovers, drawPutter, drawWaterActive, golfLayout, gx, gy, toWorld, type BallDesign, type PutterDesign } from '../GolfRender';
import type { CourseTheme } from '../courses/CourseRegistry';

const EMPTY: SkPicture = createPicture(() => undefined, Skia.XYWHRect(0, 0, 1, 1));

export interface GolfAim { visible: boolean; angle: number; /** 0..1 */ pull: number }
export interface Splash { x: number; y: number; at: number; color: string }
export interface GolfViewProps {
  hole: HoleDef; theme: CourseTheme; design: BallDesign; putter: PutterDesign;
  /** The ball at rest (when no stroke is running). */
  ball: GolfBall;
  sim: GolfSim | null;
  /** Obstacle clock when no stroke is running. */
  clock: number;
  lowQuality: boolean; aim: GolfAim; guide: Pt[]; guideColor: string; zoom: boolean;
  interactive: boolean; frozen: boolean; strokeKey: number;
  onPointer: (kind: 'down' | 'move' | 'up', x: number, y: number, px: number, py: number) => void;
  onEvents: (events: GolfEvent[]) => void;
  onDone: () => void;
  testID?: string;
}

/** The course: cached static hole, live obstacles, ball, putter and guide, with the physics run at a fixed step. */
export const GolfView = React.memo(function GolfView(props: GolfViewProps) {
  const picture = useSharedValue<SkPicture>(EMPTY);
  const dims = useRef({ w: 0, h: 0 });
  const painter = useMemo(() => new Painter(), []);
  const gfx = useMemo(() => new Gfx(), []);
  const sph = useMemo(() => new SphereRenderer(), []);
  const latest = useRef(props); latest.current = props;
  const raf = useRef<number | null>(null);
  const orient = useRef<Mat3>(yawMatrix(0.7));
  const lastT = useRef(0); const acc = useRef(0); const drain = useRef(0);
  const doneFor = useRef<GolfSim | null>(null);
  const effects = useRef<Splash[]>([]);
  const idleClock = useRef(0);

  useEffect(() => () => { if (raf.current !== null) cancelAnimationFrame(raf.current); painter.dispose(); gfx.dispose(); sph.dispose(); }, [painter, gfx, sph]);

  const layoutFor = (pr: GolfViewProps) => { const b = pr.sim ? pr.sim.ball : pr.ball; return golfLayout(dims.current.w, dims.current.h, pr.hole, pr.zoom ? 1.9 : 1, pr.zoom ? { x: b.x, y: b.y } : undefined); };

  const draw = useCallback((): boolean => {
    const pr = latest.current; const d = dims.current; if (d.w <= 0 || d.h <= 0) return false;
    const now = Date.now(); const dt = lastT.current ? Math.min(0.05, (now - lastT.current) / 1000) : 0; lastT.current = now;
    const sim = pr.sim; let events: GolfEvent[] | null = null; let animating = false;
    const hasMovers = (pr.hole.movers ?? []).some(m => m.t !== 'block' && m.t !== 'bumper') || (pr.hole.hazards ?? []).some(h => h.timed);
    if (sim && !pr.frozen) {
      animating = true; acc.current += dt; let steps = 0;
      while (acc.current >= GOLF.dt && steps < 16 && sim.outcome === null) { sim.step(); acc.current -= GOLF.dt; steps++; }
      if (acc.current > GOLF.dt * 16) acc.current = 0;
      const b = sim.ball; const sp = Math.hypot(b.vx, b.vy);
      if (sp > 1 && b.z === 0) orient.current = spin(orient.current, b.vy / BALL_R, -b.vx / BALL_R, 0, dt);
      if (sim.events.length) { events = sim.events.slice(); sim.events.length = 0; for (const e of events) { if (e.type === 'splash') effects.current.push({ x: e.x, y: e.y, at: now, color: '#BFEAFF' }); else if (e.type === 'hole') effects.current.push({ x: pr.hole.hole.x, y: pr.hole.hole.y, at: now, color: '#FFE066' }); else if ((e.type === 'wall' || e.type === 'bumper' || e.type === 'blade') && e.speed > 90) effects.current.push({ x: e.x, y: e.y, at: now, color: '#FFFFFF' }); } }
      if (sim.outcome !== null) { drain.current += dt; if (drain.current > 0.5 && doneFor.current !== sim) { doneFor.current = sim; setTimeout(() => latest.current.onDone(), 0); } animating = drain.current <= 0.6; } else drain.current = 0;
    } else if (!sim) { acc.current = 0; drain.current = 0; if (!pr.frozen) idleClock.current += dt; }
    const t = sim ? sim.t : pr.clock + idleClock.current;
    const layout = layoutFor(pr); const low = pr.lowQuality; const th = pr.theme; const h = pr.hole;
    const ball = sim ? sim.ball : pr.ball;
    effects.current = effects.current.filter(e => now - e.at < 600);
    picture.value = createPicture(c => {
      gfx.cached(c, `${h.id}|${Math.round(layout.w)}|${Math.round(layout.h)}|${layout.zoom}|${Math.round(layout.ox)}|${Math.round(layout.oy)}|${low}`, layout.w, layout.h, cc => drawHoleStatic(cc, painter, gfx, layout, h, th, low));
      drawWaterActive(c, painter, layout, h, t);
      drawMovers(c, painter, gfx, layout, h, th, t);
      if (!sim && pr.aim.visible && pr.guide.length > 1) drawAimGuide(c, painter, layout, pr.guide, pr.aim.pull, '#FFFFFF');
      if (!ball.holed || (sim && sim.outcome === 'holed' && drain.current < 0.25)) {
        const sunk = sim && sim.outcome === 'holed' ? Math.max(0, 1 - drain.current / 0.25) : 1;
        drawGolfBall(c, painter, gfx, sph, layout, 1, ball, pr.design, orient.current, sunk, low);
      }
      if (!sim && pr.aim.visible) drawPutter(c, painter, gfx, layout, ball, pr.putter, pr.aim.angle, pr.aim.pull, 1);
      for (const e of effects.current) drawBurst(c, painter, gx(layout, e.x), gy(layout, e.y), (now - e.at) / 600, e.color);
    }, Skia.XYWHRect(0, 0, d.w, d.h));
    if (events) pr.onEvents(events);
    void moverStates;
    return animating || hasMovers || effects.current.length > 0;
  }, [picture, painter, gfx, sph]);

  const loop = useCallback(() => { raf.current = null; if (draw()) raf.current = requestAnimationFrame(loop); else lastT.current = 0; }, [draw]);
  const kick = useCallback(() => { if (raf.current === null) { lastT.current = Date.now(); raf.current = requestAnimationFrame(loop); } }, [loop]);
  useEffect(() => { idleClock.current = 0; }, [props.hole, props.clock, props.strokeKey]);
  useEffect(() => { draw(); kick(); }, [props.ball, props.sim, props.aim, props.guide, props.hole, props.theme, props.design, props.putter, props.lowQuality, props.zoom, props.frozen, props.clock, draw, kick]);

  const onLayout = useCallback((e: LayoutChangeEvent) => { dims.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height }; gfx.clearPictures(); draw(); kick(); }, [draw, gfx, kick]);
  const down = useRef(false);
  const handle = (kind: 'down' | 'move' | 'up') => (e: GestureResponderEvent) => {
    if (!latest.current.interactive) return;
    if (kind === 'down') down.current = true; else if (!down.current) return;
    const px = e.nativeEvent.locationX; const py = e.nativeEvent.locationY; const w = toWorld(layoutFor(latest.current), px, py);
    latest.current.onPointer(kind, w.x, w.y, px, py);
    if (kind === 'up') down.current = false;
  };
  return (
    <View style={styles.fill} onLayout={onLayout} testID={props.testID}
      onStartShouldSetResponder={() => props.interactive} onMoveShouldSetResponder={() => props.interactive}
      onResponderGrant={handle('down')} onResponderMove={handle('move')} onResponderRelease={handle('up')} onResponderTerminate={handle('up')} onResponderTerminationRequest={() => false}>
      <Canvas style={styles.fill} pointerEvents="none"><Picture picture={picture} /></Canvas>
    </View>
  );
});
const styles = StyleSheet.create({ fill: { flex: 1 } });
