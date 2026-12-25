import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { Canvas, Picture, Skia, createPicture, type SkPicture } from '@shopify/react-native-skia';
import { useSharedValue } from 'react-native-reanimated';
import { Painter } from '../../shared/rendering/Painter';
import { Gfx } from '../../shared/rendering/premium/Gfx';
import { SphereRenderer, spin, yawMatrix, type Mat3 } from '../../shared/precisionSports/SphereBall';
import { PHYS, type PoolSim } from '../PoolPhysics';
import { POCKETS, type TableTheme } from '../PoolTables';
import type { CueDesign } from '../PoolCues';
import { drawBall, drawCue, drawGuide, drawPlacementZone, drawTable, makeLayout, toLogical, toScreen, type PoolLayout } from '../PoolRender';
import type { Prediction } from '../ShotPredictor';
import { TABLE, type BallBody, type PoolEvent } from '../PoolTypes';
import { SeededRandom } from '../../shared/ai/SeededRandom';

const EMPTY: SkPicture = createPicture(() => undefined, Skia.XYWHRect(0, 0, 1, 1));
const { R } = TABLE;

export interface AimView { visible: boolean; angle: number; /** 0..1 cue pull-back */ pull: number }
export interface StrikeAnim { start: number; pull: number; ms: number }

export interface PoolViewProps {
  balls: readonly BallBody[];
  sim: PoolSim | null;
  theme: TableTheme;
  cue: CueDesign;
  lowQuality: boolean;
  aim: AimView;
  prediction: Prediction | null;
  placing: { x: number; y: number; valid: boolean; zone: 'any' | 'head' } | null;
  zoom: boolean;
  calledPocket: number | null;
  strike: StrikeAnim | null;
  rackKey: number;
  interactive: boolean;
  /** Pause: the simulation stops advancing but the table stays drawn. */
  frozen: boolean;
  onPointer: (kind: 'down' | 'move' | 'up', x: number, y: number) => void;
  onSimEvents: (events: PoolEvent[]) => void;
  onSimDone: () => void;
  onStrikeDone: () => void;
  testID?: string;
}

const MAX_PULL_MM = 340;

/** The table surface: draws the cached table, the balls, cue and aim guide into one Skia picture and runs the physics at a fixed step. */
export const PoolView = React.memo(function PoolView(props: PoolViewProps) {
  const picture = useSharedValue<SkPicture>(EMPTY);
  const layoutRef = useRef({ w: 0, h: 0 });
  const painter = useMemo(() => new Painter(), []);
  const gfx = useMemo(() => new Gfx(), []);
  const spheres = useMemo(() => new SphereRenderer(), []);
  const latest = useRef(props); latest.current = props;
  const raf = useRef<number | null>(null);
  const orient = useRef<Map<number, Mat3>>(new Map());
  const orientKey = useRef(-1);
  const lastT = useRef(0);
  const acc = useRef(0);
  const drain = useRef(0);
  const doneFor = useRef<PoolSim | null>(null);
  const strikeDoneFor = useRef<StrikeAnim | null>(null);

  useEffect(() => () => { if (raf.current !== null) cancelAnimationFrame(raf.current); painter.dispose(); gfx.dispose(); spheres.dispose(); }, [painter, gfx, spheres]);

  const orientationOf = (id: number): Mat3 => {
    let m = orient.current.get(id);
    if (!m) { m = yawMatrix(new SeededRandom(id * 7919 + latest.current.rackKey).range(0, Math.PI * 2)); orient.current.set(id, m); }
    return m;
  };

  const layoutFor = (pr: PoolViewProps): PoolLayout => {
    const L = layoutRef.current;
    const cueBall = pr.sim ? pr.sim.balls[0] : pr.balls[0];
    return makeLayout(L.w, L.h, pr.zoom ? 1.55 : 1, pr.zoom && cueBall ? { x: cueBall.x, y: cueBall.y } : undefined);
  };

  const draw = useCallback((): boolean => {
    const pr = latest.current; const dims = layoutRef.current;
    if (dims.w <= 0 || dims.h <= 0) return false;
    if (orientKey.current !== pr.rackKey) { orient.current.clear(); orientKey.current = pr.rackKey; }
    const now = Date.now();
    const dt = lastT.current ? Math.min(0.05, (now - lastT.current) / 1000) : 0;
    lastT.current = now;
    let animating = false;
    const sim = pr.sim;
    let frameEvents: PoolEvent[] | null = null;

    if (sim && pr.frozen) { acc.current = 0; }
    else if (sim) {
      animating = true;
      acc.current += dt;
      let steps = 0;
      while (acc.current >= PHYS.dt && steps < 14) { sim.advance(PHYS.dt); acc.current -= PHYS.dt; steps++; if (!sim.isMoving()) break; }
      if (acc.current > PHYS.dt * 14) acc.current = 0;
      for (const b of sim.balls) if (b.status === 'live' && (b.wx || b.wy || b.wz)) orient.current.set(b.id, spin(orientationOf(b.id), b.wx, b.wy, b.wz, dt));
      if (sim.events.length) { frameEvents = sim.events.slice(); sim.clearEvents(); }
      if (!sim.isMoving()) {
        drain.current += dt;
        if (drain.current > 0.45 && doneFor.current !== sim) { doneFor.current = sim; animating = false; setTimeout(() => latest.current.onSimDone(), 0); }
      } else drain.current = 0;
    } else { acc.current = 0; drain.current = 0; }

    const layout = layoutFor(pr);
    const balls = sim ? sim.balls : pr.balls;
    const simTime = sim ? sim.time : 0;
    const low = pr.lowQuality;

    // strike animation
    let pullMm = pr.aim.pull * MAX_PULL_MM;
    let cueAlpha = 1;
    if (pr.strike) {
      const t = (now - pr.strike.start) / pr.strike.ms;
      animating = true;
      if (t >= 1) { if (strikeDoneFor.current !== pr.strike) { strikeDoneFor.current = pr.strike; setTimeout(() => latest.current.onStrikeDone(), 0); } cueAlpha = 0; pullMm = -40; }
      else { const e = t * t; pullMm = pr.strike.pull * MAX_PULL_MM * (1 - e) - 30 * e; }
    } else if (sim) cueAlpha = 0;

    picture.value = createPicture(c => {
      drawTable(c, painter, gfx, layout, pr.theme, low);
      if (pr.placing) drawPlacementZone(c, painter, layout, pr.placing.zone, pr.placing.valid, pr.placing);
      // called pocket marker
      if (pr.calledPocket !== null && pr.calledPocket >= 0) {
        const k = POCKETS[pr.calledPocket]; const q = toScreen(layout, k.x, k.y);
        painter.ring(c, q.x, q.y, 62 * layout.s, 4, '#FFD54A', 0.95);
        painter.ring(c, q.x, q.y, 74 * layout.s, 2, '#FFD54A', 0.5);
      }
      const cueBall = balls[0];
      if (!sim && pr.aim.visible && cueBall.status === 'live' && pr.prediction && !pr.placing) drawGuide(c, painter, layout, pr.prediction, cueBall);
      for (const b of balls) {
        if (b.status === 'live') drawBall(c, painter, gfx, spheres, b, orientationOf(b.id), layout, low, pr.placing && b.id === 0 ? 1 : 1, pr.placing && b.id === 0 ? 0.7 : 1, b.id === 0 && pr.placing ? toScreen(layout, pr.placing.x, pr.placing.y) : undefined);
        else if (sim && simTime - b.droppedAt < 0.34) {
          const t = Math.max(0, (simTime - b.droppedAt) / 0.34); const k = POCKETS[b.pocket];
          const from = toScreen(layout, b.x, b.y); const to = toScreen(layout, k.x, k.y);
          const at = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
          drawBall(c, painter, gfx, spheres, b, orientationOf(b.id), layout, true, 1 - 0.45 * t, 1 - t, at);
        }
      }
      if (pr.aim.visible && cueAlpha > 0 && balls[0].status === 'live' && !pr.placing) drawCue(c, painter, gfx, pr.cue, layout, balls[0], pr.aim.angle, pullMm, cueAlpha);
    }, Skia.XYWHRect(0, 0, dims.w, dims.h));
    if (frameEvents) pr.onSimEvents(frameEvents);
    return animating || (pr.strike !== null);
  }, [picture, painter, gfx, spheres]);

  const loop = useCallback(() => { raf.current = null; if (draw()) raf.current = requestAnimationFrame(loop); else lastT.current = 0; }, [draw]);
  const kick = useCallback(() => { if (raf.current === null) { lastT.current = Date.now(); raf.current = requestAnimationFrame(loop); } }, [loop]);

  useEffect(() => { draw(); if (props.sim || props.strike) kick(); }, [props.balls, props.sim, props.aim, props.prediction, props.placing, props.theme, props.cue, props.lowQuality, props.zoom, props.calledPocket, props.strike, props.rackKey, draw, kick]);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    layoutRef.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height };
    gfx.clearPictures(); draw(); kick();
  }, [draw, gfx, kick]);

  const point = (e: GestureResponderEvent) => toLogical(layoutFor(latest.current), e.nativeEvent.locationX, e.nativeEvent.locationY);
  const down = useRef(false);
  const handle = (kind: 'down' | 'move' | 'up') => (e: GestureResponderEvent) => {
    if (!latest.current.interactive) return;
    if (kind === 'down') down.current = true; else if (!down.current) return;
    const p = point(e);
    latest.current.onPointer(kind, p.x, p.y);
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
export { R as BALL_R };
