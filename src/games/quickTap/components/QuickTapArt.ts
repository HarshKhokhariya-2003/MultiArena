import { Skia, type SkCanvas, type SkPath } from '@shopify/react-native-skia';
import type { Painter } from '../../shared/rendering/Painter';
import { darken, lighten, type Gfx } from '../../shared/rendering/premium/Gfx';
import type { TargetKind } from '../QuickTapTypes';

/** Signal colours and shapes are fixed for every environment and quality level: they are drawn on a neutral disc. */
export const SIGNAL = { wait: '#FFB300', go: '#19E36B', bad: '#FF4D5A', good: '#3DFFA0', neutral: '#0C0F18', ring: '#2B3246', ink: '#07090F', text: '#FFFFFF', gold: '#FFD23F' };

/** Item colours for Colour Reflex, in index order. Always paired with a shape so colour is never the only cue. */
export const ITEM_COLORS = ['#F2453D', '#2F7DF6', '#22B35A', '#FFC21A', '#9B5CF0', '#FF8A1F'] as const;

const cache = new Map<string, SkPath>();
function poly(key: string, pts: ReadonlyArray<readonly [number, number]>): SkPath {
  let p = cache.get(key);
  if (!p) {
    const b = Skia.PathBuilder.Make();
    pts.forEach(([x, y], i) => (i === 0 ? b.moveTo(x, y) : b.lineTo(x, y)));
    b.close();
    p = b.build();
    cache.set(key, p);
  }
  return p;
}
const regular = (n: number, r: number, rot: number): Array<[number, number]> => Array.from({ length: n }, (_, i) => [Math.cos(rot + (i * 2 * Math.PI) / n) * r, Math.sin(rot + (i * 2 * Math.PI) / n) * r]);
const starPts = (): Array<[number, number]> => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5; const r = i % 2 ? 0.46 : 1; return [Math.cos(a) * r, Math.sin(a) * r]; });

/** Unit-radius shape paths: 0 circle, 1 square, 2 triangle, 3 diamond, 4 star, 5 hexagon. Circle and square are drawn natively. */
export const SHAPE_PATHS = (): SkPath[] => [
  poly('tri', [[0, -1], [0.95, 0.72], [-0.95, 0.72]]),
  poly('dia', [[0, -1], [0.85, 0], [0, 1], [-0.85, 0]]),
  poly('star', starPts()),
  poly('hex', regular(6, 1, Math.PI / 6)),
];

/** A glossy shape centred at (cx, cy) with the given outer diameter. `shape` indexes SHAPE_NAMES. */
export function drawShape(c: SkCanvas, p: Painter, g: Gfx, shape: number, cx: number, cy: number, size: number, color: string, alpha = 1): void {
  const r = size / 2;
  c.save();
  c.translate(cx, cy);
  c.scale(r, r);
  const fill = g.linearPaint(0, -1, 0, 1, [[0, lighten(color, 0.5)], [0.5, color], [1, darken(color, 0.4)]], alpha);
  const edge = p.strokePaint(darken(color, 0.65), 0.12, alpha);
  if (shape === 0) { c.drawCircle(0, 0, 0.95, fill); c.drawCircle(0, 0, 0.95, edge); }
  else if (shape === 1) { const rr = Skia.RRectXY(Skia.XYWHRect(-0.82, -0.82, 1.64, 1.64), 0.2, 0.2); c.drawRRect(rr, fill); c.drawRRect(rr, edge); }
  else { const path = SHAPE_PATHS()[shape === 2 ? 0 : shape === 3 ? 1 : shape === 4 ? 2 : 3]; c.drawPath(path, fill); c.drawPath(path, edge); }
  c.drawCircle(-0.3, -0.38, 0.17, p.fillPaint('#FFFFFF', 0.35 * alpha));
  c.restore();
}

/** Text with a soft drop shadow so it reads on every environment. */
export function label(c: SkCanvas, p: Painter, str: string, x: number, y: number, size: number, color: string, alpha = 1): void {
  p.text(c, str, x + size * 0.04, y + size * 0.07, size, '#000000', 'center', alpha * 0.55);
  p.text(c, str, x, y, size, color, 'center', alpha);
}

/** A neutral disc with a bezelled rim: the stage every signal is drawn on. */
export function neutralDisc(c: SkCanvas, p: Painter, g: Gfx, cx: number, cy: number, r: number, low: boolean): void {
  if (!low) g.shadow(c, cx, cy + r * 0.12, r * 1.02, r * 0.2, 5, 0.45);
  c.drawCircle(cx, cy, r, g.radialPaint(cx - r * 0.2, cy - r * 0.3, r * 1.4, [[0, '#2A3146'], [1, SIGNAL.neutral]]));
  c.drawCircle(cx, cy, r, p.strokePaint(SIGNAL.ring, r * 0.07));
  c.drawArc(Skia.XYWHRect(cx - r * 0.93, cy - r * 0.93, r * 1.86, r * 1.86), 200, 80, false, p.strokePaint('#FFFFFF', r * 0.04, 0.35));
}

export type SignalState = 'off' | 'wait' | 'go';

/**
 * The big WAIT / GO signal. WAIT is an amber octagon with a pause glyph; GO is a green circle with chevrons and the word
 * GO. Different shape AND different colour, and both sit on the same neutral disc whatever the theme.
 */
export function drawSignal(c: SkCanvas, p: Painter, g: Gfx, cx: number, cy: number, r: number, state: SignalState, t: number, low: boolean, calm: boolean): void {
  neutralDisc(c, p, g, cx, cy, r, low);
  if (state === 'off') {
    for (let i = 0; i < 3; i++) c.drawCircle(cx + (i - 1) * r * 0.26, cy, r * 0.06, p.fillPaint('#46506B'));
    return;
  }
  if (state === 'wait') {
    const pulse = calm ? 1 : 1 + 0.035 * Math.sin(t * 0.005);
    const rr = r * 0.74 * pulse;
    const oct = poly('oct', regular(8, 1, Math.PI / 8));
    c.save(); c.translate(cx, cy - r * 0.08); c.scale(rr, rr);
    if (!low) c.drawCircle(0, 0, 1.18, g.radialPaint(0, 0, 1.2, [[0.7, `${SIGNAL.wait}66`], [1, `${SIGNAL.wait}00`]]));
    c.drawPath(oct, g.linearPaint(0, -1, 0, 1, [[0, lighten(SIGNAL.wait, 0.35)], [1, darken(SIGNAL.wait, 0.25)]]));
    c.drawPath(oct, p.strokePaint(darken(SIGNAL.wait, 0.6), 0.07));
    c.restore();
    const bw = rr * 0.17;
    p.roundRect(c, cx - rr * 0.34, cy - r * 0.08 - rr * 0.36, bw, rr * 0.72, bw * 0.35, '#3A2500');
    p.roundRect(c, cx + rr * 0.34 - bw, cy - r * 0.08 - rr * 0.36, bw, rr * 0.72, bw * 0.35, '#3A2500');
    label(c, p, 'WAIT', cx, cy + r * 0.78, r * 0.26, SIGNAL.wait);
    return;
  }
  const rr = r * 0.78;
  if (!low) c.drawCircle(cx, cy - r * 0.04, rr * 1.22, g.radialPaint(cx, cy - r * 0.04, rr * 1.25, [[0.6, `${SIGNAL.go}88`], [1, `${SIGNAL.go}00`]]));
  c.drawCircle(cx, cy - r * 0.04, rr, g.radialPaint(cx - rr * 0.3, cy - rr * 0.4, rr * 1.5, [[0, lighten(SIGNAL.go, 0.6)], [0.45, SIGNAL.go], [1, darken(SIGNAL.go, 0.45)]]));
  c.drawCircle(cx, cy - r * 0.04, rr, p.strokePaint('#0A5E2E', rr * 0.07));
  label(c, p, 'GO!', cx, cy + r * 0.12, r * 0.52, '#FFFFFF');
  for (let i = 0; i < 2; i++) {
    const x = cx - r * 0.12 + i * r * 0.18;
    const b = poly(`chev${i}`, [[-1, -1], [0.1, 0], [-1, 1], [-0.45, 1], [0.65, 0], [-0.45, -1]]);
    c.save(); c.translate(x, cy + r * 0.52); c.scale(r * 0.1, r * 0.1); c.drawPath(b, p.fillPaint('#0B5A2D')); c.restore();
  }
}

/** The tactile pad: layered body, bevel, rim light, contact shadow. `press` 0..1 sinks it, `glow` 0..1 lights the ring. */
export function drawPad(c: SkCanvas, p: Painter, g: Gfx, cx: number, cy: number, r: number, accent: string, press: number, glow: number, glowColor: string, low: boolean): void {
  const lift = r * 0.1 * (1 - press);
  if (!low) {
    g.shadow(c, cx, cy + r * 1.02, r * (1.0 - 0.1 * (1 - press)), r * 0.2, 7, 0.5 - 0.15 * (1 - press));
    if (glow > 0) c.drawCircle(cx, cy, r * 1.32, g.radialPaint(cx, cy, r * 1.35, [[0.66, glowColor], [1, `${glowColor}00`]], glow * 0.5));
  }
  // base wall
  c.drawCircle(cx, cy + r * 0.04, r, g.linearPaint(0, cy - r, 0, cy + r, [[0, darken(accent, 0.45)], [1, darken(accent, 0.8)]]));
  // body
  const by = cy - lift + r * 0.04;
  c.drawCircle(cx, by, r * 0.97, g.radialPaint(cx - r * 0.3, by - r * 0.4, r * 1.5, [[0, lighten(accent, 0.55)], [0.45, accent], [1, darken(accent, 0.38)]]));
  c.drawCircle(cx, by, r * 0.97, p.strokePaint(darken(accent, 0.6), r * 0.035));
  c.drawCircle(cx, by, r * 0.84, p.strokePaint(darken(accent, 0.3), r * 0.02, 0.8));
  c.drawCircle(cx, by, r * 0.84, p.strokePaint(lighten(accent, 0.6), r * 0.012, 0.35));
  if (!low) c.drawArc(Skia.XYWHRect(cx - r * 0.9, by - r * 0.9, r * 1.8, r * 1.8), 195, 75, false, p.strokePaint('#FFFFFF', r * 0.05, 0.55));
  if (glow > 0) c.drawCircle(cx, by, r * 0.9, p.strokePaint(glowColor, r * 0.05, glow));
}

/** Progress ring (e.g. remaining life of a target) starting at the top. */
export function ringArc(c: SkCanvas, p: Painter, cx: number, cy: number, r: number, frac: number, width: number, color: string, alpha = 1): void {
  const f = Math.max(0, Math.min(1, frac));
  if (f <= 0) return;
  if (f >= 0.999) { c.drawCircle(cx, cy, r, p.strokePaint(color, width, alpha)); return; }
  c.drawArc(Skia.XYWHRect(cx - r, cy - r, r * 2, r * 2), -90, 360 * f, false, p.strokePaint(color, width, alpha));
}

/**
 * Target sprites: static orb with ring, moving comet with a tail, shrinking ring, gold bonus star, and a red-and-black
 * distractor disc with an X. Each kind differs in shape, not only in colour.
 */
export function drawTarget(c: SkCanvas, p: Painter, g: Gfx, kind: TargetKind, x: number, y: number, r: number, baseR: number, lifeFrac: number, vx: number, vy: number, appear: number, low: boolean, t: number): void {
  const s = Math.max(0.01, appear);
  // Whole pixels keep the number of distinct cached paints small while targets grow, shrink and pop in.
  const rr = Math.max(1, Math.round(r * s));
  if (!low) g.shadow(c, x, y + rr * 0.95, rr * 0.85, rr * 0.22, 4, 0.35);
  if (kind === 'distractor') {
    c.drawCircle(x, y, rr, g.radialPaint(x - rr * 0.3, y - rr * 0.4, rr * 1.5, [[0, '#7B1F2E'], [1, '#2A0A12']]));
    c.drawCircle(x, y, rr, p.strokePaint('#FF5A6A', rr * 0.1));
    const k = rr * 0.42;
    c.drawLine(x - k, y - k, x + k, y + k, p.strokePaint('#FFFFFF', rr * 0.2));
    c.drawLine(x + k, y - k, x - k, y + k, p.strokePaint('#FFFFFF', rr * 0.2));
    ringArc(c, p, x, y, rr * 1.18, lifeFrac, 2.5, '#FF5A6A', 0.7);
    return;
  }
  if (kind === 'bonus') {
    const glowR = rr * (1.5 + 0.08 * Math.sin(t * 0.008));
    if (!low) c.drawCircle(x, y, glowR, g.radialPaint(x, y, glowR, [[0.3, `${SIGNAL.gold}99`], [1, `${SIGNAL.gold}00`]]));
    const star = poly('bstar', starPts());
    c.save(); c.translate(x, y); c.rotate(t * 0.04, 0, 0); c.scale(rr * 1.12, rr * 1.12);
    c.drawPath(star, g.linearPaint(0, -1, 0, 1, [[0, '#FFF6B0'], [0.5, '#FFD23F'], [1, '#C98A00']]));
    c.drawPath(star, p.strokePaint('#8A5A00', 0.09));
    c.restore();
    ringArc(c, p, x, y, rr * 1.3, lifeFrac, 2.5, SIGNAL.gold, 0.85);
    return;
  }
  const base = kind === 'moving' ? '#FF8A1F' : kind === 'shrinking' ? '#E84DD0' : '#25C4FF';
  if (kind === 'moving') {
    const sp = Math.hypot(vx, vy) || 1;
    for (let i = 5; i >= 1; i--) c.drawCircle(x - (vx / sp) * rr * 0.55 * i, y - (vy / sp) * rr * 0.55 * i, rr * (1 - i * 0.14), p.fillPaint(base, 0.34 - i * 0.05));
  }
  if (kind === 'shrinking') c.drawCircle(x, y, baseR * s * 1.08, p.strokePaint(base, 2, 0.55));
  g.sphere(c, x, y, rr, base);
  c.drawCircle(x, y, rr, p.strokePaint(darken(base, 0.55), Math.max(1.5, rr * 0.07)));
  c.drawCircle(x, y, rr * 0.55, p.strokePaint('#FFFFFF', Math.max(1.5, rr * 0.07), 0.8));
  c.drawCircle(x, y, rr * 0.14, p.fillPaint('#FFFFFF', 0.9));
  ringArc(c, p, x, y, rr * 1.28, lifeFrac, 2.5, '#FFFFFF', 0.6);
}
