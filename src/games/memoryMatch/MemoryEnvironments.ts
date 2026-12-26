import { ClipOp, Skia, type SkCanvas } from '@shopify/react-native-skia';
import type { Painter } from '../shared/rendering/Painter';
import { darken, lighten, type Gfx } from '../shared/rendering/premium/Gfx';
import { rngFrom } from '../shared/rendering/premium/Rng';
import { ENV_IDS, type EnvId, type MemoryEnv } from './CardArtTypes';

type Rng = () => number;

const fillRect = (c: SkCanvas, w: number, h: number, paint: ReturnType<Gfx['linearPaint']>): void => {
  c.drawRect(Skia.XYWHRect(0, 0, w, h), paint);
};
const strokePath = (c: SkCanvas, p: Painter, d: string, color: string, width: number, alpha: number): void => {
  const sp = Skia.Path.MakeFromSVGString(d);
  if (sp) c.drawPath(sp, p.strokePaint(color, width, alpha));
};
const fillPath = (c: SkCanvas, p: Painter, d: string, color: string, alpha = 1): void => {
  const sp = Skia.Path.MakeFromSVGString(d);
  if (sp) c.drawPath(sp, p.fillPaint(color, alpha));
};
/** Dark edges and soft light in the middle keep the play area readable. */
const vignette = (c: SkCanvas, g: Gfx, w: number, h: number, strength: number): void => {
  const r = Math.hypot(w, h) * 0.55;
  fillRect(c, w, h, g.radialPaint(w / 2, h * 0.5, r, [[0, '#00000000'], [0.55, '#00000000'], [1, '#000000']], strength));
};
const nearEdge = (rng: Rng, w: number, h: number): [number, number] => {
  // Points hugging the screen border (outer 13 %), never the middle.
  const side = Math.floor(rng() * 4);
  const t = rng(); const d = rng() * 0.13;
  if (side === 0) return [t * w, d * h];
  if (side === 1) return [t * w, (1 - d) * h];
  if (side === 2) return [d * w, t * h];
  return [(1 - d) * w, t * h];
};

// ---------------------------------------------------------------- wood
function drawWood(c: SkCanvas, p: Painter, g: Gfx, w: number, h: number, low: boolean): void {
  const rng = rngFrom(11);
  const n = Math.max(4, Math.round(w / 84));
  const pw = w / n;
  const tones = ['#7B4B26', '#6E4222', '#84552D', '#734625', '#7F5029', '#6A3F20'];
  for (let i = 0; i < n; i++) {
    const t = tones[i % tones.length];
    c.save(); c.translate(i * pw, 0);
    c.drawRect(Skia.XYWHRect(0, 0, pw + 1, h), g.linearPaint(0, 0, pw, 0, [[0, darken(t, 0.12)], [0.5, lighten(t, 0.06)], [1, darken(t, 0.2)]]));
    const lines = low ? 3 : 9;
    for (let k = 0; k < lines; k++) {
      const x = 4 + rng() * (pw - 8);
      const wob = (rng() - 0.5) * 14;
      strokePath(c, p, `M${x.toFixed(1)} 0 Q${(x + wob).toFixed(1)} ${(h * 0.3).toFixed(0)} ${x.toFixed(1)} ${(h * 0.55).toFixed(0)} T${(x + wob * 0.6).toFixed(1)} ${h}`, k % 3 === 0 ? '#2B1608' : '#A87642', 0.8 + rng() * 1.4, k % 3 === 0 ? 0.22 : 0.16);
    }
    c.restore();
    p.rect(c, i * pw - 1, 0, 2.4, h, '#1E0F05', 0.75);
    p.rect(c, i * pw + 1.4, 0, 1, h, '#B98650', 0.25);
  }
  // knots at the periphery
  const knots = low ? 3 : 7;
  for (let k = 0; k < knots; k++) {
    const [x, y] = nearEdge(rng, w, h);
    for (let r = 3; r > 0; r--) p.ring(c, x, y, r * 4.2, 1.2, '#2B1608', 0.25 + r * 0.06);
    p.circle(c, x, y, 3.4, '#2B1608', 0.5);
  }
  // nails
  for (let i = 0; i < n; i++) for (const y of [14, h - 14]) { p.circle(c, i * pw + pw / 2, y, 3.2, '#2A2A30'); p.circle(c, i * pw + pw / 2 - 0.8, y - 0.8, 1.2, '#8E96A6', 0.8); }
  vignette(c, g, w, h, 0.62);
}

// ---------------------------------------------------------------- marble
function drawMarble(c: SkCanvas, p: Painter, g: Gfx, w: number, h: number, low: boolean): void {
  const rng = rngFrom(23);
  fillRect(c, w, h, g.linearPaint(0, 0, w, h, [[0, '#262A66'], [0.5, '#171A47'], [1, '#0D0F31']]));
  if (!low) for (let i = 0; i < 6; i++) g.glow(c, rng() * w, rng() * h, Math.min(w, h) * (0.3 + rng() * 0.3), '#5A66D6', 0.1);
  const veins = low ? 7 : 16;
  for (let k = 0; k < veins; k++) {
    let x = rng() * w * 1.1 - w * 0.2; let y = -10; const segs = 7;
    let d = `M${x.toFixed(0)} ${y}`;
    const sy = (h + 20) / segs;
    for (let s = 0; s < segs; s++) { x += (rng() - 0.3) * 56; y += sy; d += ` Q${(x + (rng() - 0.5) * 26).toFixed(0)} ${(y - sy * 0.5).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)}`; }
    const gold = k % 3 === 0;
    strokePath(c, p, d, gold ? '#E8C36A' : '#9AA6FF', gold ? 1.6 + rng() * 1.4 : 0.8 + rng(), gold ? 0.55 : 0.22);
    if (gold && !low) strokePath(c, p, d, '#FFF1C0', 0.6, 0.45);
  }
  // gilded frame and corner flourishes
  const m = Math.min(w, h) * 0.022;
  p.roundRectOutline(c, m, m, w - m * 2, h - m * 2, 14, 3, '#E8C36A', 0.8);
  p.roundRectOutline(c, m * 2, m * 2, w - m * 4, h - m * 4, 10, 1.2, '#E8C36A', 0.45);
  for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
    c.save(); c.translate(sx ? w : 0, sy ? h : 0); c.scale(sx ? -1 : 1, sy ? -1 : 1);
    strokePath(c, p, 'M10 54 Q10 12 54 10 M22 40 Q22 22 40 22', '#E8C36A', 2.4, 0.85);
    p.circle(c, 54, 10, 3.4, '#FFF1C0'); p.circle(c, 10, 54, 3.4, '#FFF1C0'); p.circle(c, 22, 22, 2.8, '#E8C36A');
    c.restore();
  }
  vignette(c, g, w, h, 0.5);
}

// ---------------------------------------------------------------- game room
function drawRoom(c: SkCanvas, p: Painter, g: Gfx, w: number, h: number, low: boolean): void {
  const rng = rngFrom(37);
  fillRect(c, w, h, g.linearPaint(0, 0, 0, h, [[0, '#3D2B45'], [1, '#2A1D33']]));
  // felt weave
  if (!low) for (let y = 0; y < h; y += 7) p.rect(c, 0, y, w, 1, '#FFFFFF', 0.025);
  // lamp glow from the top-left corner
  g.glow(c, w * 0.06, h * 0.03, Math.max(w, h) * 0.42, '#FFB45C', 0.32);
  g.glow(c, w * 0.06, h * 0.03, Math.max(w, h) * 0.16, '#FFE2A8', 0.4);
  // lamp (top left)
  c.save(); c.translate(0, 0);
  fillPath(c, p, 'M10 0 L56 0 L70 30 L-4 30 Z', '#E8A23C');
  strokePath(c, p, 'M10 0 L56 0 L70 30 L-4 30 Z', '#2B1B3A', 2.6, 1);
  p.rect(c, 0, 28, 66, 3, '#FFE2A8', 0.8);
  c.restore();
  // mug (bottom right)
  const mx = w - 44; const my = h - 38;
  p.circle(c, mx + 30, my + 40, 30, '#000000', 0.25);
  p.circle(c, mx, my, 26, '#E8E1D0'); p.circle(c, mx, my, 21, '#5B3A22');
  p.circle(c, mx - 6, my - 6, 8, '#8A5A34', 0.7);
  p.ring(c, mx, my, 26, 2.4, '#2B1B3A');
  p.ring(c, mx + 32, my, 10, 5, '#E8E1D0'); p.ring(c, mx + 32, my, 10, 1.6, '#2B1B3A', 0.6);
  // scattered dice and pencil (bottom left)
  c.save(); c.translate(26, h - 40); c.rotate(-14, 0, 0);
  p.roundRect(c, -16, -16, 32, 32, 7, '#F5F1E6'); p.roundRectOutline(c, -16, -16, 32, 32, 7, 2.4, '#2B1B3A');
  [[-7, -7], [7, 7], [0, 0], [-7, 7], [7, -7]].forEach(([x, y]) => p.circle(c, x, y, 3, '#E5392F'));
  c.restore();
  c.save(); c.translate(76, h - 24); c.rotate(-8, 0, 0);
  p.roundRect(c, 0, -5, 62, 10, 3, '#FFC21F'); p.roundRectOutline(c, 0, -5, 62, 10, 3, 2, '#2B1B3A');
  fillPath(c, p, 'M62 -5 L76 0 L62 5 Z', '#F2D2A0'); p.rect(c, -6, -5, 6, 10, '#E5392F');
  c.restore();
  // controller silhouette (top right)
  c.save(); c.translate(w - 58, 34); c.rotate(12, 0, 0);
  p.roundRect(c, -34, -16, 68, 32, 14, '#1F1829', 0.85); p.roundRectOutline(c, -34, -16, 68, 32, 14, 2, '#6A5A80', 0.7);
  p.rect(c, -22, -3, 12, 4, '#6A5A80'); p.rect(c, -18, -7, 4, 12, '#6A5A80');
  p.circle(c, 16, -4, 3.6, '#E5392F', 0.8); p.circle(c, 24, 4, 3.6, '#FFC21F', 0.8);
  c.restore();
  if (!low) for (let k = 0; k < 40; k++) { const [x, y] = nearEdge(rng, w, h); p.circle(c, x, y, 0.8 + rng() * 1.2, '#FFE2A8', 0.12); }
  // stitched felt border
  for (let t = 18; t < w - 18; t += 12) { p.rect(c, t, 10, 6, 1.6, '#FFD9A0', 0.35); p.rect(c, t, h - 12, 6, 1.6, '#FFD9A0', 0.35); }
  for (let t = 18; t < h - 18; t += 12) { p.rect(c, 10, t, 1.6, 6, '#FFD9A0', 0.35); p.rect(c, w - 12, t, 1.6, 6, '#FFD9A0', 0.35); }
  vignette(c, g, w, h, 0.55);
}

// ---------------------------------------------------------------- space station
function drawStation(c: SkCanvas, p: Painter, g: Gfx, w: number, h: number, low: boolean): void {
  const rng = rngFrom(53);
  fillRect(c, w, h, g.linearPaint(0, 0, 0, h, [[0, '#33405A'], [1, '#1C2538']]));
  // panel seams
  const pw = Math.max(110, w / 3); const ph = Math.max(130, h / 5);
  for (let x = 0; x <= w + pw; x += pw) p.rect(c, x - 1.5, 0, 3, h, '#0C121E', 0.8);
  for (let y = 0; y <= h + ph; y += ph) p.rect(c, 0, y - 1.5, w, 3, '#0C121E', 0.8);
  if (!low) for (let x = 0; x <= w + pw; x += pw) for (let y = 0; y <= h + ph; y += ph) {
    p.rect(c, x + 1.5, y + 1.5, 1.5, ph - 3, '#7F93B8', 0.18);
    for (const [ox, oy] of [[10, 10], [pw - 10, 10], [10, ph - 10], [pw - 10, ph - 10]] as const) { p.circle(c, x + ox - pw, y + oy - ph, 2.8, '#101827'); p.circle(c, x + ox - pw - 0.7, y + oy - ph - 0.7, 1.1, '#9FB2D3', 0.9); }
  }
  // viewing window with stars across the top
  const wy = h * 0.012 + 8; const wh = Math.min(70, h * 0.085);
  p.roundRect(c, 12, wy - 6, w - 24, wh + 12, 22, '#10182A'); p.roundRectOutline(c, 12, wy - 6, w - 24, wh + 12, 22, 3, '#7F93B8', 0.9);
  c.save();
  c.clipRRect(Skia.RRectXY(Skia.XYWHRect(20, wy, w - 40, wh), 16, 16), ClipOp.Intersect, true);
  c.drawRect(Skia.XYWHRect(20, wy, w - 40, wh), g.linearPaint(0, wy, 0, wy + wh, [[0, '#050814'], [1, '#14103A']]));
  for (let i = 0; i < (low ? 24 : 60); i++) p.circle(c, 20 + rng() * (w - 40), wy + rng() * wh, 0.5 + rng() * 1.3, '#FFFFFF', 0.4 + rng() * 0.6);
  g.sphere(c, w * 0.8, wy + wh * 1.1, wh * 0.75, '#3B8EEA');
  g.glow(c, w * 0.18, wy + wh * 0.4, wh * 0.9, '#8F7BFF', 0.3);
  c.restore();
  // hazard stripes at the bottom
  const hy = h - 20;
  c.save(); c.clipRRect(Skia.RRectXY(Skia.XYWHRect(12, hy, w - 24, 12), 4, 4), ClipOp.Intersect, true);
  p.rect(c, 12, hy, w - 24, 12, '#FFC21F');
  for (let x = -12; x < w; x += 24) fillPath(c, p, `M${x} ${hy + 12} L${x + 12} ${hy + 12} L${x + 24} ${hy} L${x + 12} ${hy} Z`, '#1C2538');
  c.restore();
  p.roundRectOutline(c, 12, hy, w - 24, 12, 4, 1.8, '#0C121E', 0.9);
  // status lights along the sides
  for (let i = 0; i < 5; i++) { const y = h * 0.22 + i * 26; p.circle(c, 14, y, 3.6, i % 2 ? '#4CD07A' : '#FF5A4F', 0.9); p.circle(c, w - 14, y + 13, 3.6, i % 2 ? '#FFC21F' : '#4FA6F0', 0.9); g.glow(c, 14, y, 9, i % 2 ? '#4CD07A' : '#FF5A4F', 0.4); }
  vignette(c, g, w, h, 0.5);
}

// ---------------------------------------------------------------- island
function drawIsland(c: SkCanvas, p: Painter, g: Gfx, w: number, h: number, low: boolean): void {
  const rng = rngFrom(71);
  fillRect(c, w, h, g.linearPaint(0, 0, 0, h, [[0, '#E9C98A'], [0.5, '#DCB777'], [1, '#C99B58']]));
  if (!low) for (let i = 0; i < 260; i++) p.circle(c, rng() * w, rng() * h, 0.5 + rng() * 1.1, rng() > 0.5 ? '#9C7438' : '#FFF1CE', 0.2 + rng() * 0.18);
  // sea along the top with foam
  const sea = Math.min(h * 0.09, 66);
  fillRect(c, w, sea, g.linearPaint(0, 0, 0, sea, [[0, '#0E7C9B'], [1, '#33C2C9']]));
  let d = `M0 ${sea}`;
  for (let x = 0; x <= w + 20; x += 20) d += ` Q${x + 10} ${sea + (x / 20) % 2 * 8 - 2} ${x + 20} ${sea}`;
  fillPath(c, p, `${d} L${w + 20} 0 L0 0 Z`, '#33C2C9');
  strokePath(c, p, d, '#FFFFFF', 3, 0.85);
  strokePath(c, p, d.replace(/Q/g, 'Q').split(' ').join(' '), '#BDF3EE', 8, 0.25);
  // palm fronds from the bottom corners
  const frond = (len: number): void => {
    c.save();
    fillPath(c, p, `M0 0 Q${len * 0.5} ${-len * 0.28} ${len} 0 Q${len * 0.5} ${len * 0.1} 0 0 Z`, '#2E9E4A');
    strokePath(c, p, `M0 0 Q${len * 0.5} ${-len * 0.1} ${len} 0`, '#1B6A32', 2, 0.9);
    for (let k = 1; k < 6; k++) { const x = (len * k) / 6; p.line(c, x, -len * 0.04, x - 8, -len * 0.12 - k * 1.5, 1.4, '#1B6A32', 0.8); p.line(c, x, len * 0.02, x - 8, len * 0.08, 1.4, '#1B6A32', 0.7); }
    c.restore();
  };
  for (const sx of [0, 1]) {
    c.save(); c.translate(sx ? w : 0, h + 6); if (sx) c.scale(-1, 1);
    const len = Math.min(w, h) * 0.36;
    [-84, -66, -48, -30, -12].forEach((ang, i) => { c.save(); c.rotate(ang, 0, 0); frond(len * (0.82 + (i % 2) * 0.18)); c.restore(); });
    p.circle(c, 0, 0, 12, '#7A4F2A'); p.ring(c, 0, 0, 12, 2, '#2B1B3A', 0.8);
    c.restore();
  }
  // shells and a starfish near the lower edge
  const shell = (x: number, y: number, r: number, col: string): void => {
    fillPath(c, p, `M${x} ${y + r} L${x - r} ${y - r * 0.3} Q${x} ${y - r * 1.4} ${x + r} ${y - r * 0.3} Z`, col);
    strokePath(c, p, `M${x} ${y + r} L${x} ${y - r} M${x} ${y + r} L${x - r * 0.6} ${y - r * 0.8} M${x} ${y + r} L${x + r * 0.6} ${y - r * 0.8}`, '#2B1B3A', 1.4, 0.6);
    strokePath(c, p, `M${x} ${y + r} L${x - r} ${y - r * 0.3} Q${x} ${y - r * 1.4} ${x + r} ${y - r * 0.3} Z`, '#2B1B3A', 2, 0.9);
  };
  shell(w * 0.5 - 40, h - 30, 12, '#FFB5A7'); shell(w * 0.5 + 56, h - 22, 9, '#F6E9C8');
  vignette(c, g, w, h, 0.38);
}

// ---------------------------------------------------------------- neon arcade
function drawNeon(c: SkCanvas, p: Painter, g: Gfx, w: number, h: number, low: boolean): void {
  const rng = rngFrom(97);
  fillRect(c, w, h, g.linearPaint(0, 0, 0, h, [[0, '#1A0B3D'], [0.55, '#0B0A22'], [1, '#05030F']]));
  // sunset disc and glow up top
  g.glow(c, w / 2, h * 0.03, Math.max(w, h) * 0.34, '#FF3D9A', 0.24);
  c.save();
  c.clipRect(Skia.XYWHRect(0, 0, w, h * 0.12), ClipOp.Intersect, true);
  g.sphere(c, w / 2, h * 0.075, Math.min(w * 0.22, 80), '#FF5FA8');
  for (let i = 0; i < 6; i++) p.rect(c, 0, h * 0.075 + i * 7, w, 2 + i * 0.8, '#1A0B3D');
  c.restore();
  // perspective grid at the bottom
  const gy = h * 0.82;
  p.rect(c, 0, gy, w, h - gy, '#120A30', 0.9);
  const lines = low ? 9 : 15;
  for (let i = -lines; i <= lines; i++) { const x = w / 2 + (i * w) / (lines * 1.1); p.line(c, w / 2 + (x - w / 2) * 0.18, gy, x, h, i % 2 ? 1.4 : 2, i % 2 ? '#35D0FF' : '#FF3D9A', 0.55); }
  for (let k = 0; k < 6; k++) { const y = gy + (h - gy) * ((k / 6) ** 1.7); p.line(c, 0, y, w, y, 1.6, '#35D0FF', 0.5); }
  p.line(c, 0, gy, w, gy, 3, '#FF3D9A', 0.9);
  if (!low) g.glow(c, w / 2, gy, w * 0.55, '#FF3D9A', 0.12);
  // glowing frame
  const m = Math.min(w, h) * 0.02;
  if (!low) p.roundRectOutline(c, m, m, w - m * 2, h - m * 2, 18, 9, '#35D0FF', 0.12);
  p.roundRectOutline(c, m, m, w - m * 2, h - m * 2, 18, 2.4, '#35D0FF', 0.9);
  p.roundRectOutline(c, m + 6, m + 6, w - m * 2 - 12, h - m * 2 - 12, 14, 1.4, '#FF3D9A', 0.7);
  // pixel sparkles on the edges
  for (let k = 0; k < (low ? 12 : 30); k++) { const [x, y] = nearEdge(rng, w, h); const s = 2 + Math.floor(rng() * 3); p.rect(c, x, y, s, s, rng() > 0.5 ? '#35D0FF' : '#FF9FD0', 0.35 + rng() * 0.5); }
  vignette(c, g, w, h, 0.4);
}

const mk = (id: EnvId, name: string, ink: string, board: string, draw: MemoryEnv['draw']): MemoryEnv => ({ id, name, ink, board, draw });

export const ENVIRONMENTS: readonly MemoryEnv[] = [
  mk('wood', 'Wood Table', '#FFF1DA', '#1E3B2C', drawWood),
  mk('marble', 'Royal Marble', '#F7E7B6', '#0F1238', drawMarble),
  mk('room', 'Game Room', '#FFE9C2', '#241A30', drawRoom),
  mk('station', 'Space Station', '#D6EBFF', '#141C2B', drawStation),
  mk('island', 'Tropical Island', '#3B2A14', '#6A4D28', drawIsland),
  mk('neon', 'Neon Arcade', '#E8F6FF', '#0E0B26', drawNeon),
];

export function getEnv(id: string): MemoryEnv {
  return ENVIRONMENTS.find(e => e.id === id) ?? ENVIRONMENTS[0];
}

/** Keeps ENV_IDS order in sync with ENVIRONMENTS (checked in tests). */
export const ENV_ORDER_OK = ENV_IDS.every((id, i) => ENVIRONMENTS[i].id === id);
