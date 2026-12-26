import { Skia, type SkCanvas } from '@shopify/react-native-skia';
import { SeededRandom } from '../../shared/ai/SeededRandom';
import type { Painter } from '../../shared/rendering/Painter';
import { darken, type Gfx, type Stops } from '../../shared/rendering/premium/Gfx';
import type { EnvId } from '../RPSSupport';

export const ENV_LABEL: Record<EnvId, string> = { classic: 'Classic Arena', boxing: 'Boxing Arena', lab: 'Robot Laboratory', medieval: 'Medieval Arena', neon: 'Neon Battle', space: 'Space Arena' };
/** Mid-tone colour of each arena, used for result sheets and chips. */
export const ENV_TINT: Record<EnvId, string> = { classic: '#1F5C57', boxing: '#2A4E8C', lab: '#1B3A52', medieval: '#6B4A2E', neon: '#3A0F5E', space: '#10204A' };

type Painters = { c: SkCanvas; p: Painter; g: Gfx; w: number; h: number; low: boolean };

const tri = (c: SkCanvas, ax: number, ay: number, bx: number, by: number, cx: number, cy: number, paint: ReturnType<Painter['fillPaint']>) => {
  const b = Skia.PathBuilder.Make(); b.moveTo(ax, ay); b.lineTo(bx, by); b.lineTo(cx, cy); b.close(); c.drawPath(b.build(), paint);
};

const vgrad = ({ c, g, w, h }: Painters, stops: Stops): void => { c.drawRect(Skia.XYWHRect(-600, -1200, w + 1200, h + 2400), g.linearPaint(0, 0, 0, h, stops)); };

function classic(P: Painters): void {
  const { c, p, g, w, h, low } = P;
  vgrad(P, [[0, '#1A1230'], [1, '#0C0818']]);
  // felt tabletop with a wooden rim
  g.dropShadow(c, w * 0.04, h * 0.04, w * 0.92, h * 0.92, 34, 6, 12, 0.5);
  g.vGradRRect(c, w * 0.035, h * 0.03, w * 0.93, h * 0.94, 36, [[0, '#7A4A2A'], [1, '#4A2A16']]);
  g.vGradRRect(c, w * 0.06, h * 0.05, w * 0.88, h * 0.9, 28, [[0, '#2A7068'], [0.5, '#1F5C57'], [1, '#164642']]);
  p.line(c, w * 0.1, h * 0.5, w * 0.9, h * 0.5, 2, '#FFFFFF', 0.16);
  p.ring(c, w / 2, h * 0.5, w * 0.17, 2, '#FFFFFF', 0.16);
  // team light cones: red from above, blue from below
  tri(c, w * 0.5, -h * 0.02, w * 0.08, h * 0.5, w * 0.92, h * 0.5, g.linearPaint(0, 0, 0, h * 0.5, [[0, '#FF5A4D'], [1, '#FF5A4D00']], low ? 0.14 : 0.22));
  tri(c, w * 0.5, h * 1.02, w * 0.08, h * 0.5, w * 0.92, h * 0.5, g.linearPaint(0, h, 0, h * 0.5, [[0, '#3BA3FF'], [1, '#3BA3FF00']], low ? 0.14 : 0.22));
  if (!low) { g.glow(c, w / 2, h * 0.03, w * 0.35, '#FF5A4D', 0.45); g.glow(c, w / 2, h * 0.97, w * 0.35, '#3BA3FF', 0.45); }
}

function boxing(P: Painters): void {
  const { c, p, g, w, h, low } = P;
  vgrad(P, [[0, '#0B0A16'], [0.12, '#171229'], [1, '#0D0B1A']]);
  // crowd silhouettes behind the ropes
  const r = new SeededRandom(11);
  for (let i = 0; i < (low ? 14 : 30); i++) { const x = (i / (low ? 14 : 30)) * w + r.range(-6, 6); p.circle(c, x, h * 0.035 + r.range(-4, 6), 11 + r.range(0, 5), '#04030A', 0.9); p.circle(c, x, h * 0.965 + r.range(-6, 4), 11 + r.range(0, 5), '#04030A', 0.9); }
  // canvas floor with apron
  g.vGradRRect(c, w * 0.05, h * 0.06, w * 0.9, h * 0.88, 10, [[0, '#2F5CA8'], [0.5, '#2A4E8C'], [1, '#1D3A6C']]);
  p.rectOutline(c, w * 0.09, h * 0.1, w * 0.82, h * 0.8, 4, '#E9ECF5', 0.85);
  p.ring(c, w / 2, h / 2, w * 0.2, 3, '#E9ECF5', 0.35);
  p.line(c, w * 0.09, h / 2, w * 0.91, h / 2, 2, '#E9ECF5', 0.22);
  // ropes (red, white, blue) at the long edges with corner posts
  const ropes = ['#E34747', '#F4F4F8', '#3E7BE0'];
  ropes.forEach((col, i) => { const off = w * (0.012 + i * 0.016); p.line(c, w * 0.035 + off, h * 0.05, w * 0.035 + off, h * 0.95, 4.5, col, 0.95); p.line(c, w * 0.965 - off, h * 0.05, w * 0.965 - off, h * 0.95, 4.5, col, 0.95); });
  for (const [x, y] of [[0.035, 0.05], [0.965, 0.05], [0.035, 0.95], [0.965, 0.95]] as const) { p.circle(c, w * x, h * y, 9, '#262A3A'); p.circle(c, w * x - 2, h * y - 2, 3.5, '#6A7088', 0.8); }
  if (!low) { tri(c, w * 0.3, -10, w * 0.05, h * 0.55, w * 0.55, h * 0.55, g.linearPaint(0, 0, 0, h * 0.55, [[0, '#FFFFFF'], [1, '#FFFFFF00']], 0.1)); tri(c, w * 0.7, h + 10, w * 0.45, h * 0.45, w * 0.95, h * 0.45, g.linearPaint(0, h, 0, h * 0.45, [[0, '#FFFFFF'], [1, '#FFFFFF00']], 0.1)); }
}

function lab(P: Painters): void {
  const { c, p, g, w, h, low } = P;
  vgrad(P, [[0, '#0A1624'], [0.5, '#12283C'], [1, '#0A1624']]);
  // floor tiles
  const step = Math.max(28, w / 9);
  for (let x = 0; x <= w; x += step) p.line(c, x, 0, x, h, 1, '#6FD6FF', 0.08);
  for (let y = 0; y <= h; y += step) p.line(c, 0, y, w, y, 1, '#6FD6FF', 0.08);
  // wall panels and pipes at both ends
  for (const top of [true, false]) {
    const y = top ? 0 : h * 0.9; const hh = h * 0.1;
    g.vGradRRect(c, -10, top ? -10 : y, w + 20, hh + 10, 0, top ? [[0, '#26364C'], [1, '#18263A']] : [[0, '#18263A'], [1, '#26364C']]);
    for (let i = 0; i < 6; i++) { p.roundRect(c, w * (0.04 + i * 0.16), y + hh * 0.25, w * 0.13, hh * 0.45, 5, '#0C1626'); p.rect(c, w * (0.05 + i * 0.16), y + hh * 0.42, w * (0.03 + ((i * 7) % 5) * 0.015), 3, i % 2 ? '#35E0FF' : '#FFB454', 0.9); }
    p.line(c, 0, top ? hh : y, w, top ? hh : y, 3, '#35E0FF', 0.7);
  }
  // scanner ring in the middle
  p.ring(c, w / 2, h / 2, w * 0.26, 3, '#35E0FF', 0.5); p.ring(c, w / 2, h / 2, w * 0.2, 1.5, '#35E0FF', 0.35);
  for (let a = 0; a < 12; a++) { const t = (a / 12) * Math.PI * 2; p.line(c, w / 2 + Math.cos(t) * w * 0.26, h / 2 + Math.sin(t) * w * 0.26, w / 2 + Math.cos(t) * w * 0.29, h / 2 + Math.sin(t) * w * 0.29, 2.5, '#35E0FF', 0.7); }
  if (!low) g.glow(c, w / 2, h / 2, w * 0.5, '#35E0FF', 0.12);
}

function medieval(P: Painters): void {
  const { c, p, g, w, h, low } = P;
  vgrad(P, [[0, '#2A241F'], [1, '#1A1512']]);
  // stone block wall rows
  const rows = 14; const bh = h / rows; const r = new SeededRandom(5);
  for (let y = 0; y < rows; y++) {
    const off = y % 2 ? 0.5 : 0; const bw = w / 4.5;
    for (let x = -1; x < 6; x++) { const t = r.range(0, 1); p.rect(c, (x + off) * bw + 1, y * bh + 1, bw - 2, bh - 2, darken('#6E6760', 0.1 + t * 0.35)); p.rect(c, (x + off) * bw + 1, y * bh + 1, bw - 2, 3, '#FFFFFF', 0.06); }
  }
  // wooden table
  g.dropShadow(c, w * 0.06, h * 0.1, w * 0.88, h * 0.8, 10, 8, 12, 0.55);
  g.vGradRRect(c, w * 0.06, h * 0.1, w * 0.88, h * 0.8, 10, [[0, '#8A5A33'], [1, '#5C3920']]);
  for (let i = 1; i < 6; i++) p.line(c, w * (0.06 + i * 0.1467), h * 0.1, w * (0.06 + i * 0.1467), h * 0.9, 2, '#3A2312', 0.6);
  for (let i = 0; i < 14; i++) { const x = w * r.range(0.1, 0.9); const y = h * r.range(0.14, 0.86); p.line(c, x, y, x + r.range(8, 26), y + r.range(-2, 2), 1.2, '#3A2312', 0.35); }
  p.rectOutline(c, w * 0.06, h * 0.1, w * 0.88, h * 0.8, 5, '#3A2312', 0.9);
  // torches
  for (const [x, y] of [[0.05, 0.04], [0.95, 0.04], [0.05, 0.96], [0.95, 0.96]] as const) {
    p.roundRect(c, w * x - 4, h * y - 2, 8, 22, 3, '#4A2E18');
    if (!low) g.glow(c, w * x, h * y - 4, w * 0.22, '#FF9A3C', 0.5);
    p.circle(c, w * x, h * y - 6, 7, '#FF9A3C'); p.circle(c, w * x, h * y - 8, 4, '#FFE08A');
  }
}

function neon(P: Painters): void {
  const { c, p, g, w, h, low } = P;
  vgrad(P, [[0, '#0A0420'], [0.5, '#1A0640'], [1, '#0A0420']]);
  const hy = h / 2;
  // perspective grids opening away from the central horizon, magenta above and cyan below
  for (const dir of [-1, 1]) {
    const col = dir < 0 ? '#FF3EA5' : '#34E1FF';
    for (let i = -8; i <= 8; i++) p.line(c, w / 2 + i * 6, hy, w / 2 + i * w * 0.17, dir < 0 ? 0 : h, 1.4, col, 0.4);
    for (let k = 1; k <= 9; k++) { const t = (k / 9) ** 1.8; const y = hy + dir * t * (h / 2); p.line(c, 0, y, w, y, 1.4, col, 0.15 + 0.35 * t); }
    if (!low) g.glow(c, w / 2, dir < 0 ? h * 0.04 : h * 0.96, w * 0.5, col, 0.22);
  }
  p.line(c, 0, hy, w, hy, 5, '#FFFFFF', 0.9); p.line(c, 0, hy, w, hy, 12, '#B05CFF', 0.25);
  p.ring(c, w / 2, hy, w * 0.14, 3, '#FFFFFF', 0.7);
  if (!low) g.glow(c, w / 2, hy, w * 0.4, '#B05CFF', 0.3);
}

function space(P: Painters): void {
  const { c, p, g, w, h, low } = P;
  vgrad(P, [[0, '#04050E'], [0.5, '#0A1230'], [1, '#05060F']]);
  const r = new SeededRandom(21);
  for (let i = 0; i < (low ? 45 : 110); i++) p.circle(c, r.range(0, w), r.range(0, h), r.range(0.5, 1.8), '#FFFFFF', r.range(0.3, 1));
  if (!low) { g.glow(c, w * 0.15, h * 0.22, w * 0.5, '#6A3BFF', 0.25); g.glow(c, w * 0.9, h * 0.75, w * 0.55, '#FF3E8A', 0.2); }
  // planet low in the corner
  g.sphere(c, w * 0.88, h * 0.1, w * 0.18, '#4A7BD8'); p.ring(c, w * 0.88, h * 0.1, w * 0.26, 3, '#B8C8FF', 0.45);
  g.sphere(c, w * 0.06, h * 0.93, w * 0.1, '#C8714A');
  // hexagonal metal deck with ring lights
  g.metalDisc(c, w / 2, h / 2, w * 0.43, '#46506A');
  g.metalDisc(c, w / 2, h / 2, w * 0.36, '#2A3350');
  p.ring(c, w / 2, h / 2, w * 0.4, 3, '#35E0FF', 0.6);
  for (let a = 0; a < 16; a++) { const t = (a / 16) * Math.PI * 2; p.circle(c, w / 2 + Math.cos(t) * w * 0.4, h / 2 + Math.sin(t) * w * 0.4, 3.2, a % 2 ? '#FFD36A' : '#35E0FF'); }
  p.line(c, w * 0.1, h / 2, w * 0.9, h / 2, 2, '#35E0FF', 0.4);
}

const DRAW: Record<EnvId, (P: Painters) => void> = { classic, boxing, lab, medieval, neon, space };

/** Draws one battle arena as a single cached picture (re-recorded only when the size or quality changes). */
export function drawEnvironment(c: SkCanvas, p: Painter, g: Gfx, env: EnvId, w: number, h: number, low: boolean): void {
  g.cached(c, `rps-env|${env}|${Math.round(w)}x${Math.round(h)}|${low ? 'l' : 'h'}`, w, h, cc => DRAW[env]({ c: cc, p, g, w, h, low }));
}
