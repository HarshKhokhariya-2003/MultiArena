import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { Canvas, Picture, Skia, createPicture, type SkCanvas, type SkPicture } from '@shopify/react-native-skia';
import { useSharedValue } from 'react-native-reanimated';
import { Painter } from '../../shared/rendering/Painter';
import { Gfx } from '../../shared/rendering/premium/Gfx';
import type { CardCollection, CardFace, MemoryEnv } from '../CardArtTypes';
import { drawCardBack, drawCardEdge, drawCardFront, drawCardShadow, drawMatchedGlow } from '../CardArt';
import { SeededRandom } from '../../shared/ai/SeededRandom';
import { cardAt, cardRect, computeBoardLayout, type BoardLayout } from './boardLayout';
import { clamp01, easeOutBack, flipMatrix, flipPose, flipProgress, shakeOffset } from './flipMath';

const EMPTY: SkPicture = createPicture(() => undefined, Skia.XYWHRect(0, 0, 1, 1));
const CONFETTI = ['#FFC53D', '#FF6B5E', '#3BA3FF', '#36C46F', '#C78BFF', '#FFFFFF'];

export const FLIP_MS = 380;
export const FLIP_MS_QUICK = 200;
export const SHAKE_MS = 360;
export const MATCH_MS = 700;
export const DEAL_MS = 340;

export interface MemoryBoardHandle {
  /** Entrance animation for a fresh game (cards fly in, staggered). */
  deal(): void;
  /** Turns a card face up (identity shown only now) or face down. */
  flip(i: number, up: boolean, identity?: number, delayMs?: number): void;
  shake(indices: readonly number[]): void;
  /** Pulse then collect a matched pair. */
  collect(indices: readonly number[], identity: number[], accent?: string): void;
  /** Restores a position instantly: `matched[i]` is the identity of a collected card or -1. */
  restore(matched: readonly number[]): void;
  /** Brief ring on a card (the computer is about to look at it). */
  ping(i: number): void;
  celebrate(): void;
  isBusy(): boolean;
  /** Flip duration for scheduling. */
  flipMs(): number;
}

export interface MemoryBoardProps {
  rows: number;
  cols: number;
  /** Identity number to card face. */
  faces: readonly CardFace[];
  collection: CardCollection;
  env: MemoryEnv;
  lowQuality: boolean;
  reduceMotion: boolean;
  /** Pixels reserved at the top (HUD) and bottom of the screen. */
  insetTop: number;
  insetBottom: number;
  disabled: boolean;
  onTap: (index: number) => void;
  testID?: string;
}

type Vis = 'down' | 'up' | 'matched';
interface CardAnim {
  vis: Vis;
  identity: number;
  from: number; to: number; start: number; dur: number; delay: number;
  shakeAt: number; matchAt: number; dealAt: number; pingAt: number;
  accent: string;
}
interface Particle { x: number; y: number; vx: number; vy: number; rot: number; vr: number; life: number; age: number; color: string; size: number }

const fresh = (): CardAnim => ({ vis: 'down', identity: -1, from: 0, to: 0, start: 0, dur: 0, delay: 0, shakeAt: 0, matchAt: 0, dealAt: 0, pingAt: 0, accent: '#FFC53D' });

/** One Skia canvas: cached table, a cached layer of resting cards, and only the animating cards redrawn per frame. */
export const MemoryBoard = React.memo(forwardRef<MemoryBoardHandle, MemoryBoardProps>(function MemoryBoard(props, ref) {
  const picture = useSharedValue<SkPicture>(EMPTY);
  const latest = useRef(props); latest.current = props;
  const size = useRef({ w: 0, h: 0 });
  const painter = useMemo(() => new Painter(), []);
  const gfx = useMemo(() => new Gfx(), []);
  const anims = useRef<CardAnim[]>([]);
  const particles = useRef<Particle[]>([]);
  const rng = useRef(new SeededRandom(91));
  const raf = useRef<number | null>(null);
  const lastT = useRef(0);
  const bgPic = useRef<{ key: string; pic: SkPicture } | null>(null);
  const layer = useRef<{ key: string; pic: SkPicture } | null>(null);
  const layoutRef = useRef<BoardLayout | null>(null);

  const count = props.rows * props.cols;
  if (anims.current.length !== count) anims.current = Array.from({ length: count }, fresh);

  useEffect(() => () => { if (raf.current !== null) cancelAnimationFrame(raf.current); painter.dispose(); gfx.dispose(); }, [painter, gfx]);

  const layoutFor = (): BoardLayout => {
    const pr = latest.current; const { w, h } = size.current;
    const key = `${w}|${h}|${pr.insetTop}|${pr.insetBottom}|${pr.rows}|${pr.cols}`;
    const cached = layoutRef.current as (BoardLayout & { key?: string }) | null;
    if (cached && cached.key === key) return cached;
    const l = computeBoardLayout(8, pr.insetTop + 4, Math.max(40, w - 16), Math.max(40, h - pr.insetTop - pr.insetBottom - 8), pr.rows, pr.cols) as BoardLayout & { key?: string };
    l.key = key; layoutRef.current = l; return l;
  };

  const flipDur = () => (latest.current.reduceMotion ? FLIP_MS_QUICK : FLIP_MS);

  const progressOf = (a: CardAnim, now: number): number => flipProgress(a.from, a.to, a.start, a.dur, a.delay, now);
  const flipActive = (a: CardAnim, now: number) => a.dur > 0 && now < a.start + a.delay + a.dur;
  const shakeActive = (a: CardAnim, now: number) => a.shakeAt > 0 && now < a.shakeAt + SHAKE_MS;
  const matchActive = (a: CardAnim, now: number) => a.matchAt > 0 && now < a.matchAt + MATCH_MS;
  const dealActive = (a: CardAnim, now: number) => a.dealAt > 0 && now < a.dealAt + DEAL_MS;
  const pingActive = (a: CardAnim, now: number) => a.pingAt > 0 && now < a.pingAt + 420;
  const animating = (a: CardAnim, now: number) => flipActive(a, now) || shakeActive(a, now) || matchActive(a, now) || dealActive(a, now) || pingActive(a, now);

  const drawCard = (c: SkCanvas, i: number, a: CardAnim, l: BoardLayout, now: number, resting: boolean) => {
    const pr = latest.current; const r = cardRect(l, i); const low = pr.lowQuality;
    const prog = a.dur > 0 ? progressOf(a, now) : a.to;
    const pose = flipPose(prog);
    const collected = a.vis === 'matched' && !matchActive(a, now);
    let cx = r.cx; let cy = r.cy; let s = 1; let alpha = 1;
    if (shakeActive(a, now) && !pr.reduceMotion) cx += shakeOffset((now - a.shakeAt) / SHAKE_MS, l.cardW * 0.07);
    if (dealActive(a, now)) {
      const t = (now - a.dealAt) / DEAL_MS;
      if (t < 0) return;
      const e = easeOutBack(t); s = 0.55 + 0.45 * e; alpha = clamp01(t * 2.4);
      const fx = l.x0 + l.gridW / 2; const fy = l.y0 + l.gridH / 2;
      cx = fx + (cx - fx) * e; cy = fy + (cy - fy) * e;
    } else if (a.dealAt > 0 && now < a.dealAt) return; // waiting for its turn to be dealt
    let lift = pose.lift;
    if (matchActive(a, now)) { const t = (now - a.matchAt) / MATCH_MS; s *= 1 + 0.14 * Math.sin(clamp01(t / 0.6) * Math.PI); lift = Math.max(lift, Math.sin(clamp01(t / 0.7) * Math.PI) * 0.7); }
    if (collected) { s *= 0.94; alpha = 0.62; lift = 0; }
    s *= 1 + 0.08 * pose.lift;
    const w = l.cardW; const h = l.cardH;
    // soft shadow stays on the table while the card lifts
    if (!collected || !resting) drawCardShadow(c, painter, gfx, cx - w / 2, cy - h / 2, w, h, collected ? 0 : lift, low);
    c.save();
    c.translate(cx, cy - lift * h * 0.07);
    c.scale(s, s);
    c.concat(flipMatrix(pose, w));
    if (alpha < 1) { const lp = Skia.Paint(); lp.setAlphaf(alpha); c.saveLayer(lp); }
    if (pose.edge > 0.12) drawCardEdge(c, painter, -w / 2, -h / 2, w, h, w * 0.05 * pose.edge);
    if (pose.face === 'front' && a.identity >= 0) {
      const face = pr.faces[a.identity];
      if (face) drawCardFront(c, painter, gfx, -w / 2, -h / 2, w, h, face, pr.collection, low);
      else drawCardBack(c, painter, gfx, -w / 2, -h / 2, w, h, pr.collection, low);
    } else drawCardBack(c, painter, gfx, -w / 2, -h / 2, w, h, pr.collection, low);
    if (alpha < 1) c.restore();
    c.restore();
    if (matchActive(a, now)) drawMatchedGlow(c, painter, cx - w / 2, cy - h / 2, w, h, clamp01((now - a.matchAt) / MATCH_MS), a.accent);
    if (pingActive(a, now)) {
      const t = (now - a.pingAt) / 420;
      painter.roundRectOutline(c, cx - w / 2 - 3, cy - h / 2 - 3, w + 6, h + 6, Math.max(4, w * 0.09), 3, '#FFC53D', 1 - t * 0.7);
    }
  };

  const bgFor = (l: BoardLayout): SkPicture => {
    const pr = latest.current; const { w, h } = size.current;
    const key = `${pr.env.id}|${w}|${h}|${pr.lowQuality}|${l.cardW.toFixed(1)}|${l.x0.toFixed(0)}|${l.y0.toFixed(0)}`;
    if (bgPic.current && bgPic.current.key === key) return bgPic.current.pic;
    const pic = createPicture(c => {
      pr.env.draw(c, painter, gfx, w, h, pr.lowQuality);
      const pad = l.gap + 4;
      painter.roundRect(c, l.x0 - pad, l.y0 - pad + 3, l.gridW + pad * 2, l.gridH + pad * 2, 18, '#000000', 0.22);
      painter.roundRect(c, l.x0 - pad, l.y0 - pad, l.gridW + pad * 2, l.gridH + pad * 2, 18, pr.env.board, 0.62);
      painter.roundRectOutline(c, l.x0 - pad, l.y0 - pad, l.gridW + pad * 2, l.gridH + pad * 2, 18, 2, '#FFFFFF', 0.14);
    }, Skia.XYWHRect(0, 0, w, h));
    bgPic.current = { key, pic };
    return pic;
  };

  const draw = useCallback((): boolean => {
    const { w, h } = size.current;
    if (w <= 0 || h <= 0) return false;
    const pr = latest.current; const l = layoutFor(); const now = Date.now();
    const dt = lastT.current ? Math.min(0.05, (now - lastT.current) / 1000) : 0; lastT.current = now;
    const list = anims.current;
    let busy = false;
    const moving: number[] = [];
    let sig = `${pr.collection.id}|${l.cardW.toFixed(1)}|${l.x0.toFixed(0)}|${l.y0.toFixed(0)}|${pr.lowQuality}|`;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (animating(a, now) || (a.dealAt > 0 && now < a.dealAt + DEAL_MS)) { busy = true; moving.push(i); sig += 'm'; }
      else sig += a.vis === 'down' ? 'd' : a.vis === 'up' ? `u${a.identity}` : `x${a.identity}`;
    }
    if (!layer.current || layer.current.key !== sig) {
      const movingSet = new Set(moving);
      const pic = createPicture(c => {
        for (let i = 0; i < list.length; i++) if (!movingSet.has(i) && list[i].vis === 'matched') drawCard(c, i, list[i], l, now, true);
        for (let i = 0; i < list.length; i++) if (!movingSet.has(i) && list[i].vis !== 'matched') drawCard(c, i, list[i], l, now, true);
      }, Skia.XYWHRect(0, 0, w, h));
      layer.current = { key: sig, pic };
    }
    // particles
    const ps = particles.current;
    for (const p of ps) { p.age += dt; p.vy += 520 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; }
    particles.current = ps.filter(p => p.age < p.life && p.y < h + 30);
    if (particles.current.length) busy = true;
    const bg = bgFor(l); const stat = layer.current.pic;
    picture.value = createPicture(c => {
      c.drawPicture(bg);
      c.drawPicture(stat);
      // collected/matched pulses below lifted cards, then everything else that moves
      const order = moving.slice().sort((x, y) => (list[x].vis === 'matched' ? 0 : 1) - (list[y].vis === 'matched' ? 0 : 1));
      for (const i of order) drawCard(c, i, list[i], l, now, false);
      for (const p of particles.current) {
        const t = p.age / p.life;
        c.save(); c.translate(p.x, p.y); c.rotate((p.rot * 180) / Math.PI, 0, 0);
        painter.roundRect(c, -p.size / 2, -p.size / 4, p.size, p.size / 2, 1.5, p.color, 1 - t * t);
        c.restore();
      }
    }, Skia.XYWHRect(0, 0, w, h));
    return busy;
  }, [picture, painter, gfx]); // eslint-disable-line react-hooks/exhaustive-deps

  const loop = useCallback(() => { raf.current = null; if (draw()) raf.current = requestAnimationFrame(loop); else lastT.current = 0; }, [draw]);
  const kick = useCallback(() => { if (raf.current === null) { lastT.current = Date.now(); raf.current = requestAnimationFrame(loop); } }, [loop]);

  const burst = (x: number, y: number, n: number, spread: number) => {
    const cap = latest.current.lowQuality ? 24 : latest.current.reduceMotion ? 10 : 70;
    const room = Math.max(0, cap - particles.current.length);
    for (let k = 0; k < Math.min(n, room); k++) {
      const ang = rng.current.range(-Math.PI, 0); const sp = rng.current.range(spread * 0.4, spread);
      particles.current.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, rot: rng.current.range(0, 6), vr: rng.current.range(-8, 8), life: rng.current.range(0.8, 1.5), age: 0, color: rng.current.pick(CONFETTI), size: rng.current.range(5, 10) });
    }
  };

  useImperativeHandle(ref, () => ({
    deal() {
      const now = Date.now(); const list = anims.current; const q = latest.current.reduceMotion;
      list.forEach((a, i) => { Object.assign(a, fresh()); a.dealAt = now + (q ? 0 : i * 28); });
      kick();
    },
    flip(i, up, identity, delayMs = 0) {
      const a = anims.current[i]; if (!a) return;
      const now = Date.now();
      const cur = a.dur > 0 ? progressOf(a, now + delayMs) : a.to;
      if (up) { a.identity = identity ?? a.identity; a.vis = 'up'; }
      else a.vis = 'down';
      a.from = cur; a.to = up ? 1 : 0; a.start = now; a.delay = delayMs; a.dur = flipDur() * (up ? 1 : 0.9);
      kick();
    },
    shake(indices) { const now = Date.now(); for (const i of indices) { const a = anims.current[i]; if (a) a.shakeAt = now; } kick(); },
    collect(indices, identities, accent) {
      const now = Date.now();
      indices.forEach((i, k) => {
        const a = anims.current[i]; if (!a) return;
        a.vis = 'matched'; a.identity = identities[k] ?? a.identity; a.from = 1; a.to = 1; a.dur = 0; a.matchAt = now; if (accent) a.accent = accent;
        const l = layoutFor(); const r = cardRect(l, i); burst(r.cx, r.cy, 8, 220);
      });
      kick();
    },
    restore(matched) {
      anims.current.forEach((a, i) => { Object.assign(a, fresh()); const id = matched[i] ?? -1; if (id >= 0) { a.vis = 'matched'; a.identity = id; a.from = 1; a.to = 1; } });
      layer.current = null; kick();
    },
    ping(i) { const a = anims.current[i]; if (a) { a.pingAt = Date.now(); kick(); } },
    celebrate() {
      const { w, h } = size.current; const n = latest.current.lowQuality ? 20 : 60;
      for (let k = 0; k < 3; k++) burst(w * (0.2 + 0.3 * k), h * 0.78, n / 3, 780);
      kick();
    },
    isBusy() { const now = Date.now(); return anims.current.some(a => animating(a, now)); },
    flipMs() { return flipDur(); },
  }), []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { layer.current = null; bgPic.current = null; draw(); kick(); }, [props.collection, props.env, props.lowQuality, props.insetTop, props.insetBottom, props.rows, props.cols, props.faces, draw, kick]);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    size.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height };
    layer.current = null; bgPic.current = null; gfx.clearPictures(); draw(); kick();
  }, [draw, gfx, kick]);

  const onTouch = (e: GestureResponderEvent) => {
    const pr = latest.current; if (pr.disabled) return;
    const l = layoutFor();
    const i = cardAt(l, e.nativeEvent.locationX, e.nativeEvent.locationY, pr.rows * pr.cols);
    if (i >= 0) pr.onTap(i);
  };

  return (
    <View style={StyleSheet.absoluteFill} onLayout={onLayout} testID={props.testID}
      onStartShouldSetResponder={() => !latest.current.disabled} onResponderGrant={onTouch} onResponderTerminationRequest={() => false}>
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none"><Picture picture={picture} /></Canvas>
    </View>
  );
}));
