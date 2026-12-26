import { ClipOp, Skia, type SkCanvas } from '@shopify/react-native-skia';
import { SeededRandom } from '../../shared/ai/SeededRandom';
import type { Painter } from '../../shared/rendering/Painter';
import { darken, lighten, type Gfx } from '../../shared/rendering/premium/Gfx';
import { MID_BAND } from '../QuickTapLayout';
import type { QtEnv } from '../QuickTapTypes';

export const ENV_ACCENT: Record<QtEnv, string> = { arcade: '#FF3DCB', circuit: '#19D3FF', sports: '#2BE37B', space: '#6C8CFF', factory: '#FFC83D', stage: '#FF4B5E' };
/** Pad colours of the two players are theirs; this is only the environment's own tint. */
export const ENV_BASE: Record<QtEnv, readonly [string, string]> = {
  arcade: ['#2A0F55', '#10052A'], circuit: ['#062238', '#03101C'], sports: ['#0B6A4E', '#063326'],
  space: ['#0B1233', '#04060F'], factory: ['#4A515B', '#22262C'], stage: ['#3A1020', '#14060E'],
};

type Half = { c: SkCanvas; p: Painter; g: Gfx; w: number; h: number; low: boolean };

const stripes = (a: Half, x: number, y: number, w: number, h: number, a1: string, a2: string, step: number): void => {
  a.c.save();
  a.c.clipRect(Skia.XYWHRect(x, y, w, h), ClipOp.Intersect, true);
  a.p.rect(a.c, x, y, w, h, a2);
  for (let i = -h; i < w + h; i += step * 2) {
    const b = Skia.PathBuilder.Make();
    b.moveTo(x + i, y + h); b.lineTo(x + i + step, y + h); b.lineTo(x + i + step + h, y); b.lineTo(x + i + h, y); b.close();
    a.c.drawPath(b.build(), a.p.fillPaint(a1));
  }
  a.c.restore();
};

const gear = (a: Half, cx: number, cy: number, r: number, teeth: number, tone: string): void => {
  const b = Skia.PathBuilder.Make();
  for (let i = 0; i < teeth * 2; i++) {
    const ang = (i * Math.PI) / teeth;
    const rad = i % 2 ? r * 0.82 : r;
    const a1 = ang - Math.PI / (teeth * 2) * 0.55;
    const a2 = ang + Math.PI / (teeth * 2) * 0.55;
    if (i === 0) b.moveTo(cx + Math.cos(a1) * rad, cy + Math.sin(a1) * rad); else b.lineTo(cx + Math.cos(a1) * rad, cy + Math.sin(a1) * rad);
    b.lineTo(cx + Math.cos(a2) * rad, cy + Math.sin(a2) * rad);
  }
  b.close();
  a.c.drawPath(b.build(), a.g.linearPaint(cx - r, cy - r, cx + r, cy + r, [[0, lighten(tone, 0.25)], [1, darken(tone, 0.45)]]));
  a.c.drawCircle(cx, cy, r * 0.58, a.p.fillPaint(darken(tone, 0.55)));
  a.c.drawCircle(cx, cy, r * 0.58, a.p.strokePaint(lighten(tone, 0.2), 2, 0.6));
  a.c.drawCircle(cx, cy, r * 0.2, a.p.fillPaint(lighten(tone, 0.3)));
};

function arcade(a: Half): void {
  const { c, p, g, w, h, low } = a;
  // marquee along the outer edge with bulbs
  g.vGradRRect(c, 6, h - 40, w - 12, 34, 10, [[0, '#4A1A8C'], [1, '#1E0A45']]);
  p.roundRectOutline(c, 6, h - 40, w - 12, 34, 10, 2, '#FF3DCB', 0.8);
  const n = Math.max(8, Math.floor((w - 40) / 22));
  for (let i = 0; i < n; i++) {
    const x = 20 + i * ((w - 40) / (n - 1));
    const col = i % 2 ? '#FFE27A' : '#FFFFFF';
    if (!low) c.drawCircle(x, h - 23, 9, g.radialPaint(x, h - 23, 9, [[0, `${col}AA`], [1, `${col}00`]]));
    p.circle(c, x, h - 23, 3.2, col);
  }
  // neon side rails
  for (const x of [5, w - 5]) { p.line(c, x, 40, x, h - 46, 3, '#19D3FF', 0.85); if (!low) p.line(c, x, 40, x, h - 46, 9, '#19D3FF', 0.18); }
  if (!low) {
    // scanlines and a checker floor hint
    for (let y = 30; y < h - 46; y += 5) p.rect(c, 0, y, w, 1, '#000000', 0.12);
    for (let r = 0; r < 4; r++) for (let k = 0; k < Math.ceil(w / 44); k++) if ((r + k) % 2 === 0) p.rect(c, k * 44, h - 120 + r * 18, 44, 18, '#FFFFFF', 0.035);
  }
  // pixel-art stars
  const rng = new SeededRandom(5);
  for (let i = 0; i < 26; i++) p.rect(c, rng.range(10, w - 14), rng.range(34, h - 130), 3, 3, rng.chance(0.5) ? '#FFE27A' : '#FF3DCB', 0.55);
}

function circuit(a: Half): void {
  const { c, p, g, w, h, low } = a;
  const rng = new SeededRandom(11);
  const cols = ['#19D3FF', '#FF3DCB', '#2BE37B'];
  for (let i = 0; i < 22; i++) {
    let x = rng.range(10, w - 10);
    let y = rng.range(40, h - 40);
    const col = cols[i % 3];
    const b = Skia.PathBuilder.Make();
    b.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      const len = rng.range(30, 90);
      const dir = rng.int(0, 8);
      const ang = (dir * Math.PI) / 4;
      x = Math.min(w - 8, Math.max(8, x + Math.cos(ang) * len));
      y = Math.min(h - 8, Math.max(38, y + Math.sin(ang) * len));
      b.lineTo(x, y);
    }
    const path = b.build();
    if (!low) c.drawPath(path, p.strokePaint(col, 7, 0.1));
    c.drawPath(path, p.strokePaint(col, 1.8, 0.7));
    p.circle(c, x, y, 3.4, col, 0.95);
    if (!low) c.drawCircle(x, y, 10, g.radialPaint(x, y, 10, [[0, `${col}88`], [1, `${col}00`]]));
  }
  // IC chips
  for (let i = 0; i < 4; i++) {
    const x = rng.range(20, w - 80);
    const y = rng.range(60, h - 90);
    g.vGradRRect(c, x, y, 54, 30, 4, [[0, '#18283A'], [1, '#0A1520']]);
    p.roundRectOutline(c, x, y, 54, 30, 4, 1.2, '#19D3FF', 0.5);
    for (let k = 0; k < 6; k++) { p.rect(c, x + 5 + k * 8, y - 4, 3, 4, '#9FB6C9', 0.8); p.rect(c, x + 5 + k * 8, y + 30, 3, 4, '#9FB6C9', 0.8); }
  }
  p.rect(c, 0, h - 8, w, 3, '#19D3FF', 0.7);
}

function sports(a: Half): void {
  const { c, p, g, w, h, low } = a;
  // pitch lines
  p.roundRectOutline(c, 14, 36, w - 28, h - 96, 10, 2.5, '#FFFFFF', 0.4);
  p.ring(c, w / 2, h * 0.5, Math.min(w, h) * 0.26, 2.5, '#FFFFFF', 0.35);
  p.line(c, 14, 36, w - 14, 36, 2.5, '#FFFFFF', 0.4);
  for (let i = 0; i < 6; i++) p.rect(c, 0, 40 + i * ((h - 100) / 6), w, (h - 100) / 12, '#000000', 0.07);
  // LED scoreboard strip at the outer edge
  g.vGradRRect(c, 6, h - 40, w - 12, 34, 8, [[0, '#101820'], [1, '#05090D']]);
  const cols = Math.floor((w - 24) / 9);
  for (let r = 0; r < 3; r++) for (let k = 0; k < cols; k++) {
    const on = ((k * 7 + r * 13) % 5) < 3;
    p.circle(c, 14 + k * 9, h - 32 + r * 9, 2.2, on ? '#FFB020' : '#3A2A0A', on ? 0.95 : 0.7);
  }
  if (!low) {
    // floodlights
    for (const x of [30, w - 30]) c.drawCircle(x, 20, 90, g.radialPaint(x, 20, 90, [[0, '#FFFFFFAA'], [1, '#FFFFFF00']], 0.55));
    // crowd silhouettes
    const rng = new SeededRandom(3);
    for (let i = 0; i < Math.floor(w / 14); i++) p.circle(c, 8 + i * 14 + rng.range(-2, 2), h - 46 + rng.range(-3, 3), 6.5, '#031A12', 0.85);
  }
}

function space(a: Half): void {
  const { c, p, g, w, h, low } = a;
  const rng = new SeededRandom(21);
  for (let i = 0; i < 60; i++) p.circle(c, rng.range(4, w - 4), rng.range(34, h - 60), rng.range(0.6, 1.7), '#FFFFFF', rng.range(0.3, 0.9));
  // panel plates
  for (const [x, y, pw, ph] of [[8, h - 78, w * 0.42, 70], [w * 0.5 + 6, h - 78, w * 0.5 - 14, 70]] as const) {
    g.vGradRRect(c, x, y, pw, ph, 10, [[0, '#1B2548'], [1, '#0A0F24']]);
    p.roundRectOutline(c, x, y, pw, ph, 10, 1.5, '#6C8CFF', 0.5);
    for (const [rx, ry] of [[x + 8, y + 8], [x + pw - 8, y + 8], [x + 8, y + ph - 8], [x + pw - 8, y + ph - 8]]) p.circle(c, rx, ry, 2, '#9FB0E8', 0.8);
  }
  // LED rows
  for (let i = 0; i < 9; i++) p.circle(c, 22 + i * 12, h - 60, 2.6, i % 3 === 0 ? '#FF4D5A' : '#2BE37B', 0.9);
  // radar arcs
  for (let k = 1; k <= 4; k++) c.drawArc(Skia.XYWHRect(w - 20 - k * 22, 20 + 10 - k * 22 + 40, k * 44, k * 44), 90, 90, false, p.strokePaint('#19D3FF', 1.4, 0.3 + k * 0.06));
  if (!low) c.drawCircle(w * 0.5, 30, 140, g.radialPaint(w * 0.5, 30, 140, [[0, '#6C8CFF55'], [1, '#6C8CFF00']], 0.8));
}

function factory(a: Half): void {
  const { c, p, g, w, h, low } = a;
  // riveted plates
  const pw = 78;
  for (let x = 0; x < w; x += pw) for (let y = 36; y < h - 40; y += 70) {
    p.roundRectOutline(c, x + 3, y + 3, pw - 6, 64, 3, 1.2, '#14171B', 0.7);
    for (const [rx, ry] of [[x + 9, y + 9], [x + pw - 9, y + 9], [x + 9, y + 61], [x + pw - 9, y + 61]]) { p.circle(c, rx, ry, 2.2, '#8A929C', 0.9); p.circle(c, rx - 0.6, ry - 0.6, 0.9, '#FFFFFF', 0.5); }
  }
  gear(a, 34, h * 0.35, 40, 12, '#6B7480');
  gear(a, w - 30, h * 0.6, 48, 14, '#59626D');
  if (!low) gear(a, w * 0.55, h * 0.18, 26, 9, '#6B7480');
  // pipes
  for (const y of [h * 0.52, h * 0.74]) {
    g.vGradRRect(c, 0, y, w, 10, 5, [[0, '#B8C0CA'], [0.5, '#6A737E'], [1, '#2C3138']]);
    p.rect(c, 0, y + 2, w, 1.5, '#FFFFFF', 0.35);
  }
  // hazard stripes at the outer edge
  stripes(a, 0, h - 34, w, 28, '#FFC83D', '#15181B', 14);
  p.rect(c, 0, h - 36, w, 3, '#0B0D10');
}

function stage(a: Half): void {
  const { c, p, g, w, h, low } = a;
  // curtains
  for (const [x0, dir] of [[0, 1], [w, -1]] as const) {
    for (let i = 0; i < 6; i++) {
      const x = x0 + dir * i * (w * 0.045);
      const shade = i % 2 ? '#5C0F25' : '#8C1534';
      c.drawRect(Skia.XYWHRect(Math.min(x, x + dir * w * 0.045), 30, w * 0.045, h - 30), g.linearPaint(0, 30, 0, h, [[0, lighten(shade, 0.12)], [1, darken(shade, 0.5)]]));
    }
  }
  // wooden floor
  for (let i = 0; i < 7; i++) p.rect(c, 0, h - 120 + i * 17, w, 1.4, '#000000', 0.25);
  p.rect(c, 0, h - 120, w, h, '#C98A4B', 0.12);
  if (!low) {
    // spotlights
    for (const [x, col] of [[w * 0.28, '#FFF4D0'], [w * 0.72, '#FFD6E0']] as const) {
      const b = Skia.PathBuilder.Make();
      b.moveTo(x - 6, 30); b.lineTo(x + 6, 30); b.lineTo(x + w * 0.24, h - 30); b.lineTo(x - w * 0.24, h - 30); b.close();
      c.drawPath(b.build(), g.linearPaint(0, 30, 0, h - 30, [[0, `${col}66`], [1, `${col}00`]], 0.7));
      c.drawCircle(x, h - 30, w * 0.2, g.radialPaint(x, h - 30, w * 0.2, [[0, `${col}55`], [1, `${col}00`]], 0.6));
    }
  }
  // gold trim on the front edge
  p.rect(c, 0, h - 8, w, 5, '#FFD23F', 0.9);
  p.rect(c, 0, h - 8, w, 1.5, '#FFF3B0', 0.9);
  const rng = new SeededRandom(9);
  for (let i = 0; i < 30; i++) p.rect(c, rng.range(0, w), rng.range(40, h - 60), 2.2, 2.2, rng.chance(0.5) ? '#FFD23F' : '#FF4B5E', 0.55);
}

const HALF_ART: Record<QtEnv, (a: Half) => void> = { arcade, circuit, sports, space, factory, stage };

/** Draws one environment half in local coordinates: y = 0 at the centre line, y = h at the outer edge. */
export function drawEnvHalf(c: SkCanvas, p: Painter, g: Gfx, env: QtEnv, w: number, h: number, low: boolean): void {
  const base = ENV_BASE[env];
  c.drawRect(Skia.XYWHRect(0, 0, w, h), g.linearPaint(0, 0, 0, h, [[0, base[0]], [1, base[1]]]));
  HALF_ART[env]({ c, p, g, w, h, low });
  // vignette keeps pads readable
  if (!low) c.drawRect(Skia.XYWHRect(0, 0, w, h), g.radialPaint(w / 2, h * 0.5, Math.max(w, h) * 0.75, [[0.5, '#00000000'], [1, '#00000066']]));
}

/** The whole static background: halves (or one tall half for solo) and the centre band. */
export function drawBackground(c: SkCanvas, p: Painter, g: Gfx, env: QtEnv, w: number, h: number, solo: boolean, low: boolean): void {
  if (solo) {
    drawEnvHalf(c, p, g, env, w, h, low);
    c.drawRect(Skia.XYWHRect(0, 0, w, 56), g.linearPaint(0, 0, 0, 56, [[0, '#000000AA'], [1, '#00000000']]));
    return;
  }
  const mid = h / 2;
  c.save(); c.translate(0, mid); drawEnvHalf(c, p, g, env, w, mid, low); c.restore();
  c.save(); c.translate(w, mid); c.rotate(180, 0, 0); drawEnvHalf(c, p, g, env, w, mid, low); c.restore();
  // centre band: dark glass with accent edges
  const acc = ENV_ACCENT[env];
  const y = mid - MID_BAND / 2;
  g.vGradRRect(c, 0, y, w, MID_BAND, 0, [[0, '#1B2030'], [0.5, '#0A0D16'], [1, '#1B2030']]);
  p.rect(c, 0, y, w, 2, acc, 0.9);
  p.rect(c, 0, y + MID_BAND - 2, w, 2, acc, 0.9);
  if (!low) { c.drawRect(Skia.XYWHRect(0, y - 8, w, 8), g.linearPaint(0, y - 8, 0, y, [[0, `${acc}00`], [1, `${acc}55`]])); c.drawRect(Skia.XYWHRect(0, y + MID_BAND, w, 8), g.linearPaint(0, y + MID_BAND, 0, y + MID_BAND + 8, [[0, `${acc}55`], [1, `${acc}00`]])); }
}
