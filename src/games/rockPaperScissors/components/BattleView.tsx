import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Canvas, Picture, Skia, createPicture, type SkPicture } from '@shopify/react-native-skia';
import { useSharedValue } from 'react-native-reanimated';
import { Painter } from '../../shared/rendering/Painter';
import { Gfx } from '../../shared/rendering/premium/Gfx';
import type { EnvId, HandSet, Motion } from '../RPSSupport';
import { BattleAnimator, type AnimEvent, type Frame, type RevealInfo } from './BattleAnimator';
import { battleLayout, drawBattle } from './BattleRender';

const EMPTY: SkPicture = createPicture(() => undefined, Skia.XYWHRect(0, 0, 1, 1));

/** Imperative controls: the screen tells the view when to count down, reveal and celebrate. */
export type BattleHandle = {
  startCountdown: () => void;
  /** Hands snap into their poses. Returns false if the shoot beat has not been reached. */
  reveal: (info: RevealInfo) => boolean;
  victory: (side: 0 | 1 | 2) => void;
  idle: () => void;
};

export type BattleViewProps = {
  env: EnvId; set: HandSet; motion: Motion; low: boolean; particles: number;
  paused: boolean;
  onEvent: (e: AnimEvent) => void;
  testID?: string;
};

/**
 * The arena canvas. A single requestAnimationFrame loop runs only while something is animating and never calls
 * setState: it builds one Skia picture per frame.
 */
export const BattleView = React.memo(forwardRef<BattleHandle, BattleViewProps>(function BattleView(props, ref) {
  const picture = useSharedValue<SkPicture>(EMPTY);
  const dims = useRef({ w: 0, h: 0 });
  const painter = useMemo(() => new Painter(), []);
  const gfx = useMemo(() => new Gfx(), []);
  const animator = useMemo(() => new BattleAnimator(props.motion), [props.motion]);
  const latest = useRef(props); latest.current = props;
  const raf = useRef<number | null>(null);
  const last = useRef(0);
  const settle = useRef(0);
  const alive = useRef(true);

  useEffect(() => { alive.current = true; return () => { alive.current = false; if (raf.current !== null) cancelAnimationFrame(raf.current); raf.current = null; painter.dispose(); gfx.dispose(); }; }, [painter, gfx]);

  const paint = useCallback((f: Frame) => {
    const { w, h } = dims.current;
    if (w <= 0 || h <= 0) return;
    const pr = latest.current;
    const lay = battleLayout(w, h);
    picture.value = createPicture(c => drawBattle(c, painter, gfx, { env: pr.env, set: pr.set, low: pr.low, particles: pr.particles }, lay, f), Skia.XYWHRect(0, 0, w, h));
  }, [picture, painter, gfx]);

  /** Advances the animation, paints, and forwards any events. Used by the frame loop and by one-off redraws. */
  const run = useCallback((dt: number) => {
    const { frame, events } = animator.step(dt);
    paint(frame);
    for (const e of events) latest.current.onEvent(e);
    return dt;
  }, [animator, paint]);

  const tick = useCallback(() => {
    raf.current = null;
    if (!alive.current) return;
    if (latest.current.paused) { last.current = 0; return; }
    const now = Date.now();
    const dt = last.current ? now - last.current : 16;
    last.current = now;
    run(dt);
    const st = animator.state;
    if (st === 'resolved') settle.current += dt; else settle.current = 0;
    if (st === 'idle' || (st === 'resolved' && settle.current > 900)) { last.current = 0; return; }
    raf.current = requestAnimationFrame(tick);
  }, [animator, run]);

  const kick = useCallback(() => { if (alive.current && raf.current === null && !latest.current.paused) { last.current = Date.now(); raf.current = requestAnimationFrame(tick); } }, [tick]);

  useImperativeHandle(ref, () => ({
    startCountdown: () => { settle.current = 0; animator.startCountdown(); kick(); },
    reveal: info => { const ok = animator.reveal(info); if (ok) kick(); return ok; },
    victory: side => { animator.victory(side); kick(); },
    idle: () => { animator.idle(); run(0); },
  }), [animator, kick, run]);

  // Redraw (and resume) whenever look or pause state changes.
  useEffect(() => { gfx.clearPictures(); run(0); if (!props.paused && animator.state !== 'idle') kick(); }, [props.env, props.set, props.low, props.paused, animator, gfx, run, kick]);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    dims.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height };
    gfx.clearPictures();
    run(0);
  }, [gfx, run]);

  return (
    <View style={styles.fill} onLayout={onLayout} testID={props.testID} accessibilityLabel="Battle arena" accessible>
      <Canvas style={styles.fill} pointerEvents="none"><Picture picture={picture} /></Canvas>
    </View>
  );
}));

const styles = StyleSheet.create({ fill: { flex: 1 } });
