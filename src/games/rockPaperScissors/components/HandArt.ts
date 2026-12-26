import { Skia, type SkCanvas } from '@shopify/react-native-skia';
import type { Painter } from '../../shared/rendering/Painter';
import { darken, lighten, type Gfx, type Stops } from '../../shared/rendering/premium/Gfx';
import type { Choice } from '../RPSRules';
import type { HandSet } from '../RPSSupport';

/**
 * Parametric hand model. Every pose of every collection comes from this one description: how far each finger is
 * extended (0 curled .. 1 straight), where it points (spread), and the thumb state. Poses interpolate by lerping the
 * numbers, so transitions are smooth instead of swapping images.
 */
export type HandPose = { ext: [number, number, number, number]; ang: [number, number, number, number]; thumb: number };
export type PoseName = Choice | 'fist';

export const POSES: Record<PoseName, HandPose> = {
  fist: { ext: [0, 0, 0, 0], ang: [-0.05, -0.02, 0.02, 0.05], thumb: 0 },
  rock: { ext: [0, 0, 0, 0], ang: [-0.05, -0.02, 0.02, 0.05], thumb: 0 },
  paper: { ext: [1, 1, 1, 1], ang: [-0.25, -0.08, 0.09, 0.26], thumb: 0.9 },
  scissors: { ext: [1, 1, 0, 0], ang: [-0.2, 0.2, 0.02, 0.05], thumb: 0 },
  lizard: { ext: [0.55, 0.55, 0.55, 0.55], ang: [-0.04, -0.01, 0.02, 0.05], thumb: 0.8 },
  spock: { ext: [1, 1, 1, 1], ang: [-0.13, -0.03, 0.2, 0.31], thumb: 0.95 },
};

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

export function lerpPose(a: HandPose, b: HandPose, t: number): HandPose {
  const k = clamp01(t);
  const f = (i: number, x: readonly number[], y: readonly number[]) => lerp(x[i], y[i], k);
  return {
    ext: [f(0, a.ext, b.ext), f(1, a.ext, b.ext), f(2, a.ext, b.ext), f(3, a.ext, b.ext)],
    ang: [f(0, a.ang, b.ang), f(1, a.ang, b.ang), f(2, a.ang, b.ang), f(3, a.ang, b.ang)],
    thumb: lerp(a.thumb, b.thumb, k),
  };
}
export const poseOf = (name: PoseName): HandPose => POSES[name];

/** Team colours: player one is blue, player two is red. */
export const TEAM = ['#3BA3FF', '#FF5A4D'] as const;

type Joint = 'crease' | 'plate' | 'ring' | 'seam' | 'trace';
type Cuff = 'sleeve' | 'strap' | 'servo' | 'leather' | 'band' | 'cyber';
export type HandStyle = {
  id: HandSet; label: string;
  body: [string, string];            // body colour for team 0 / team 1
  outline: string; outlineW: number;
  fingerW: number;                   // width multiplier
  joint: Joint; cuff: Cuff; nails: boolean;
};

export const HAND_STYLES: Record<HandSet, HandStyle> = {
  classic: { id: 'classic', label: 'Classic Hands', body: ['#F3C7A1', '#B97D55'], outline: '#5A3322', outlineW: 1.6, fingerW: 1, joint: 'crease', cuff: 'sleeve', nails: true },
  gloves: { id: 'gloves', label: 'Boxing Gloves', body: ['#2F7BE0', '#DB3A34'], outline: '#101626', outlineW: 2, fingerW: 1.22, joint: 'seam', cuff: 'strap', nails: false },
  robot: { id: 'robot', label: 'Robot Hands', body: ['#B9C4D2', '#C8BDBD'], outline: '#2B3442', outlineW: 1.8, fingerW: 0.96, joint: 'ring', cuff: 'servo', nails: false },
  gauntlet: { id: 'gauntlet', label: 'Medieval Gauntlets', body: ['#AEB6C3', '#B5AEA6'], outline: '#222833', outlineW: 2, fingerW: 1.05, joint: 'plate', cuff: 'leather', nails: false },
  cartoon: { id: 'cartoon', label: 'Cartoon Gloves', body: ['#FFFFFF', '#FFFFFF'], outline: '#1B1B2A', outlineW: 3.2, fingerW: 1.12, joint: 'seam', cuff: 'band', nails: false },
  cyber: { id: 'cyber', label: 'Cyber Hands', body: ['#171C30', '#251622'], outline: '#050712', outlineW: 1.6, fingerW: 0.98, joint: 'trace', cuff: 'cyber', nails: false },
};

// ---- geometry in hand space: palm centre at the origin, fingers point to -y, wrist toward +y ----
const PALM = { x: -46, y: -34, w: 92, h: 84, r: 24 };
const BASE_X = [-33, -11, 11, 33] as const;
const BASE_Y = -29;
const FINGER_W = [20, 21, 21, 18] as const;
const FINGER_LEN = [64, 76, 69, 53] as const;
const SEG = [0.42, 0.31, 0.27] as const;
const THUMB_BASE = { x: -40, y: 18 };
const rad2deg = 180 / Math.PI;

export type HandDraw = {
  pose: HandPose; set: HandSet; team: 0 | 1;
  x: number; y: number; scale: number;
  /** Degrees. 0 points the fingers up the screen, 180 down. */
  rot: number; mirror?: boolean; alpha?: number; low?: boolean;
  /** Extra glow strength 0..1 (impact moments). */
  glow?: number;
};

const rrect = (c: SkCanvas, x: number, y: number, w: number, h: number, r: number, paint: ReturnType<Painter['fillPaint']>) =>
  c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r), paint);

/** Capsule-like body part with a lit-from-the-left gradient and an outline. */
function part(c: SkCanvas, p: Painter, g: Gfx, st: HandStyle, base: string, x: number, y: number, w: number, h: number, r: number, shade: number, a: number, low: boolean): void {
  const tone = shade < 0 ? darken(base, -shade) : lighten(base, shade);
  if (low) rrect(c, x, y, w, h, r, p.fillPaint(tone, a));
  else {
    c.save(); c.translate(x, y);
    const stops: Stops = [[0, darken(tone, 0.16)], [0.3, lighten(tone, 0.2)], [0.62, tone], [1, darken(tone, 0.3)]];
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(0, 0, w, h), r, r), g.linearPaint(0, 0, w, 0, stops, a));
    c.restore();
  }
  c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r), p.strokePaint(st.outline, st.outlineW, a));
}

function drawFinger(c: SkCanvas, p: Painter, g: Gfx, st: HandStyle, hd: HandDraw, i: number, accent: string, low: boolean): void {
  const base = st.body[hd.team];
  const a = hd.alpha ?? 1;
  const w = FINGER_W[i] * st.fingerW;
  const ext = clamp01(hd.pose.ext[i]);
  const curl = 1 - ext;
  const cum = [curl * 70, curl * 70 + curl * 100, curl * 70 + curl * 100 + curl * 58];
  c.save();
  c.translate(BASE_X[i], BASE_Y);
  c.rotate(hd.pose.ang[i] * rad2deg, 0, 0);
  let y = 0;
  for (let k = 0; k < 3; k++) {
    const L = FINGER_LEN[i] * SEG[k];
    const cosv = Math.cos((cum[k] * Math.PI) / 180);
    const y2 = y - L * cosv;
    const top = Math.min(y, y2) - (k === 0 ? 0 : 0);
    const h = Math.max(Math.abs(y2 - y) + (k === 0 ? 4 : 2), w * 0.95);
    // Segments facing away (curled over) read darker; the lit ones lighter.
    const facing = clamp01(cosv * 0.5 + 0.5);
    const shade = (facing - 0.55) * 0.35;
    const yTop = cosv >= 0 ? y2 - 1 : top - 1;
    part(c, p, g, st, base, -w / 2, yTop, w, h, w / 2, shade, a, low);
    decorate(c, p, g, st, hd, accent, w, yTop, h, k, cosv, low, a);
    y = y2;
  }
  c.restore();
}

/** Joint details unique to each collection. */
function decorate(c: SkCanvas, p: Painter, g: Gfx, st: HandStyle, hd: HandDraw, accent: string, w: number, yTop: number, h: number, k: number, cosv: number, low: boolean, a: number): void {
  const mid = yTop + h / 2;
  switch (st.joint) {
    case 'crease':
      if (k < 2) p.line(c, -w * 0.28, yTop + 1, w * 0.28, yTop + 1, 1.1, '#7A4A33', 0.55 * a);
      if (k === 2 && cosv > 0.2 && st.nails) { c.save(); c.translate(0, yTop + 7); rrect(c, -w * 0.3, -3, w * 0.6, 9, 3.5, p.fillPaint('#FFE6D3', 0.85 * a)); c.restore(); }
      break;
    case 'plate':
      p.line(c, 0, yTop + 4, 0, yTop + h - 4, 1.3, '#F2F5FA', 0.5 * a);
      p.line(c, -w / 2 + 1.5, yTop + 2, w / 2 - 1.5, yTop + 2, 2, '#3A4150', 0.7 * a);
      if (k === 0) { p.circle(c, -w * 0.28, yTop + h * 0.5, 1.6, '#E7EBF2', a); p.circle(c, w * 0.28, yTop + h * 0.5, 1.6, '#E7EBF2', a); }
      break;
    case 'ring':
      p.circle(c, 0, yTop + (k === 0 ? 2 : 0), w * 0.3, '#59647A', a);
      p.circle(c, 0, yTop + (k === 0 ? 2 : 0), w * 0.15, low ? '#DFF3FF' : accent, a);
      p.line(c, -w / 2 + 2, mid, w / 2 - 2, mid, 1, '#7F8CA3', 0.7 * a);
      break;
    case 'seam':
      p.line(c, -w / 2 + 2, yTop + 3, w / 2 - 2, yTop + 3, 1.4, st.id === 'cartoon' ? '#C9CEDB' : lighten(st.body[hd.team], 0.5), 0.8 * a);
      if (st.id === 'gloves' && k === 0) p.line(c, -w * 0.18, yTop + 6, -w * 0.18, yTop + h - 5, 2.4, '#FFFFFF', 0.28 * a);
      break;
    case 'trace':
      p.line(c, 0, yTop + 3, 0, yTop + h - 3, 1.6, accent, 0.9 * a);
      if (!low) g.glow(c, 0, mid, w * 0.9, accent, 0.28 * a * (0.6 + (hd.glow ?? 0)));
      p.circle(c, 0, yTop + 2, 2, accent, a);
      break;
  }
}

function drawThumb(c: SkCanvas, p: Painter, g: Gfx, st: HandStyle, hd: HandDraw, accent: string, low: boolean): void {
  const a = hd.alpha ?? 1;
  const base = st.body[hd.team];
  const ext = clamp01(hd.pose.thumb);
  const w = 22 * st.fingerW;
  const a1 = lerp(78, -52, ext);
  const bend = lerp(34, -14, ext);
  c.save();
  c.translate(THUMB_BASE.x, THUMB_BASE.y);
  c.rotate(a1, 0, 0);
  part(c, p, g, st, base, -w / 2, -34, w, 38, w / 2, 0.02, a, low);
  c.translate(0, -30);
  c.rotate(bend, 0, 0);
  part(c, p, g, st, base, -w / 2 + 1, -26, w - 2, 30, (w - 2) / 2, 0.06, a, low);
  if (st.joint === 'crease') p.line(c, -w * 0.28, 0, w * 0.28, 0, 1.1, '#7A4A33', 0.5 * a);
  if (st.joint === 'trace') { p.line(c, 0, -22, 0, 6, 1.6, accent, 0.9 * a); }
  if (st.joint === 'ring') p.circle(c, 0, 0, 4.5, low ? '#DFF3FF' : accent, a);
  if (st.joint === 'plate') p.line(c, -w / 2 + 2, -2, w / 2 - 2, -2, 2, '#3A4150', 0.7 * a);
  if (st.nails) rrect(c, -5, -24, 10, 9, 4, p.fillPaint('#FFE6D3', 0.85 * a));
  c.restore();
}

function drawCuff(c: SkCanvas, p: Painter, g: Gfx, st: HandStyle, hd: HandDraw, accent: string, low: boolean): void {
  const a = hd.alpha ?? 1;
  const team = TEAM[hd.team];
  const base = st.body[hd.team];
  switch (st.cuff) {
    case 'sleeve': {
      part(c, p, g, st, darken(team, 0.1), -41, 44, 82, 74, 10, 0, a, low);
      p.line(c, -41, 62, 41, 62, 5, lighten(team, 0.55), 0.9 * a);
      break;
    }
    case 'strap': {
      part(c, p, g, st, base, -42, 40, 84, 44, 12, -0.05, a, low);
      part(c, p, g, st, '#F4F1EA', -44, 84, 88, 34, 8, 0, a, low);
      for (let i = 0; i < 3; i++) p.line(c, -26 + i * 8, 40 + i * 4, 26 - i * 8, 56 + i * 8 - 4, 2.2, '#F4F1EA', 0.95 * a);
      break;
    }
    case 'servo': {
      part(c, p, g, st, '#6E7A90', -37, 44, 74, 22, 7, -0.05, a, low);
      part(c, p, g, st, '#8996AC', -33, 66, 66, 50, 8, 0, a, low);
      p.circle(c, 0, 66, 9, '#39445A', a); p.circle(c, 0, 66, 4.5, low ? '#DFF3FF' : accent, a);
      for (let i = -1; i <= 1; i += 2) p.circle(c, i * 24, 92, 2.4, '#3A4252', a);
      break;
    }
    case 'leather': {
      part(c, p, g, st, '#7B4A2B', -40, 44, 80, 72, 8, 0, a, low);
      part(c, p, g, st, darken(team, 0.15), -44, 60, 88, 16, 5, 0, a, low);
      for (let i = -2; i <= 2; i++) p.circle(c, i * 17, 68, 2.2, '#E9D9A6', a);
      break;
    }
    case 'band': {
      part(c, p, g, st, '#FFFFFF', -42, 44, 84, 70, 14, 0.02, a, low);
      part(c, p, g, st, team, -44, 60, 88, 20, 8, 0, a, low);
      break;
    }
    case 'cyber': {
      part(c, p, g, st, '#10142A', -38, 44, 76, 72, 8, 0, a, low);
      p.line(c, -38, 62, 38, 62, 2.2, accent, 0.9 * a);
      p.line(c, -24, 78, 24, 78, 1.6, accent, 0.6 * a);
      if (!low) g.glow(c, 0, 62, 44, accent, 0.18 * a);
      break;
    }
  }
}

function drawPalmDecor(c: SkCanvas, p: Painter, g: Gfx, st: HandStyle, hd: HandDraw, accent: string, low: boolean): void {
  const a = hd.alpha ?? 1;
  const glow = hd.glow ?? 0;
  switch (st.id) {
    case 'classic':
      p.line(c, -26, 4, 8, 20, 1.3, '#7A4A33', 0.35 * a);
      p.line(c, -10, 20, 20, 8, 1.1, '#7A4A33', 0.28 * a);
      break;
    case 'gloves':
      rrect(c, -34, -26, 68, 16, 8, p.fillPaint('#FFFFFF', 0.22 * a));
      p.line(c, -20, 14, 20, 14, 2, '#FFFFFF', 0.3 * a);
      break;
    case 'robot':
      rrect(c, -30, -8, 60, 40, 8, p.fillPaint('#8693AB', a));
      c.drawRRect(Skia.RRectXY(Skia.XYWHRect(-30, -8, 60, 40), 8, 8), p.strokePaint(st.outline, 1.4, a));
      if (!low) g.glow(c, 0, 12, 30 + glow * 12, accent, 0.55 * a);
      p.circle(c, 0, 12, 10, '#26304A', a); p.circle(c, 0, 12, 6.5, accent, a); p.circle(c, -2, 10, 2.2, '#FFFFFF', 0.85 * a);
      for (const [bx, by] of [[-24, -2], [24, -2], [-24, 26], [24, 26]] as const) p.circle(c, bx, by, 2, '#3A4252', a);
      break;
    case 'gauntlet':
      rrect(c, -32, -12, 64, 54, 9, p.fillPaint('#9099A8', a));
      c.drawRRect(Skia.RRectXY(Skia.XYWHRect(-32, -12, 64, 54), 9, 9), p.strokePaint(st.outline, 1.8, a));
      p.line(c, -24, -4, 24, -4, 2, '#DCE2EC', 0.55 * a);
      for (const [bx, by] of [[-24, -6], [24, -6], [-24, 34], [24, 34], [0, 14]] as const) p.circle(c, bx, by, 2.4, '#E9D9A6', a);
      break;
    case 'cartoon':
      p.line(c, -10, -8, -10, 10, 2.4, '#1B1B2A', 0.75 * a); p.line(c, 0, -8, 0, 12, 2.4, '#1B1B2A', 0.75 * a); p.line(c, 10, -8, 10, 10, 2.4, '#1B1B2A', 0.75 * a);
      break;
    case 'cyber':
      p.line(c, -26, -14, -26, 24, 1.6, accent, 0.85 * a); p.line(c, -26, 24, -8, 38, 1.6, accent, 0.85 * a);
      p.line(c, 26, -14, 26, 24, 1.6, accent, 0.85 * a); p.line(c, 26, 24, 8, 38, 1.6, accent, 0.85 * a);
      p.line(c, -8, 38, 8, 38, 1.6, accent, 0.85 * a);
      p.circle(c, 0, 8, 6, accent, 0.9 * a);
      if (!low) g.glow(c, 0, 8, 34 + glow * 14, accent, 0.4 * a);
      break;
  }
}

/** Draws one hand. The same function renders all six collections and every pose. */
export function drawHand(c: SkCanvas, p: Painter, g: Gfx, hd: HandDraw): void {
  const st = HAND_STYLES[hd.set];
  const low = !!hd.low;
  const a = hd.alpha ?? 1;
  const accent = hd.set === 'cyber' || hd.set === 'robot' ? (hd.team === 0 ? '#3FD0FF' : '#FF4D8D') : TEAM[hd.team];
  c.save();
  c.translate(hd.x, hd.y);
  if (hd.rot) c.rotate(hd.rot, 0, 0);
  c.scale(hd.scale * (hd.mirror ? -1 : 1), hd.scale);
  // soft contact shadow under the whole hand
  if (!low) g.shadow(c, 4, 18, 62, 92, 10, 0.22 * a);
  drawCuff(c, p, g, st, hd, accent, low);
  const thumbBehind = hd.pose.thumb >= 0.45;
  if (thumbBehind) drawThumb(c, p, g, st, hd, accent, low);
  part(c, p, g, st, st.body[hd.team], PALM.x, PALM.y, PALM.w, PALM.h, PALM.r, 0.02, a, low);
  drawPalmDecor(c, p, g, st, hd, accent, low);
  // pinky first so the index finger overlaps when the fingers are close together
  for (const i of [3, 2, 1, 0]) drawFinger(c, p, g, st, hd, i, accent, low);
  if (!thumbBehind) drawThumb(c, p, g, st, hd, accent, low);
  c.restore();
}

/** Where the centre of the palm and the fingertips are, in hand space (for effects). */
export const HAND_EXTENTS = { palmCenter: { x: 0, y: 0 }, tipY: -29 - 76, wristY: 118, halfWidth: 66 } as const;
