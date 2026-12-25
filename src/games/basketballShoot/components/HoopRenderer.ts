import { Skia, type SkCanvas } from '@shopify/react-native-skia';
import { Gfx } from '../../shared/rendering/premium/Gfx';
import type { Painter } from '../../shared/rendering/Painter';
import { COURT } from '../BasketballConfig';
import { courtTheme } from '../BasketballCourts';
import type { LaneView } from '../BasketballPhysics';
import type { Lane } from '../BasketballTypes';

const gfx = new Gfx();
const a = { x: 0, y: 0, scale: 0, depth: 0 };
const bb = { x: 0, y: 0, scale: 0, depth: 0 };
const RING = 20;
const rx = new Float32Array(RING + 1); const ry = new Float32Array(RING + 1);

function poly(c: SkCanvas, p: Painter, view: LaneView, pts: ReadonlyArray<readonly [number, number, number]>, color: string, alpha = 1): void {
  const path = Skia.PathBuilder.Make();
  pts.forEach(([x, y, z], i) => { view.project(x, y, z, a); if (i === 0) path.moveTo(a.x, a.y); else path.lineTo(a.x, a.y); });
  path.close();
  c.drawPath(path.detach(), p.fillPaint(color, alpha));
}

/** Backboard, support, rim and net. The net swings after a basket; it never decides the score. */
export function drawHoopBack(c: SkCanvas, p: Painter, lane: Lane, courtId: string): void {
  const th = courtTheme(courtId); const v = lane.view; const hx = lane.hoopX;
  const bz = COURT.hoopZ + COURT.boardOffset;
  // Support pole and arm.
  v.project(hx, 0, bz + 0.9, a); v.project(hx, COURT.boardBottom, bz + 0.9, bb);
  p.line(c, a.x + 3, a.y, bb.x + 3, bb.y, Math.max(3, a.scale * 0.14), '#000000', 0.25);
  p.line(c, a.x, a.y, bb.x, bb.y, Math.max(3, a.scale * 0.14), th.pole);
  p.line(c, a.x - 1, a.y, bb.x - 1, bb.y, Math.max(1, a.scale * 0.04), '#FFFFFF', 0.25);
  v.project(hx, COURT.boardBottom + 0.4, bz + 0.9, a); v.project(hx, COURT.boardBottom + 0.4, bz, bb);
  p.line(c, a.x, a.y, bb.x, bb.y, Math.max(2.5, a.scale * 0.1), th.pole);
  const w = COURT.boardHalfW;
  poly(c, p, v, [[hx - w, COURT.boardBottom, bz], [hx + w, COURT.boardBottom, bz], [hx + w, COURT.boardTop, bz], [hx - w, COURT.boardTop, bz]], th.board, 0.95);
  // Glass: a cool sheen across the upper-left and a shadowed lower edge so the board reads as a pane with depth.
  v.project(hx - w, COURT.boardTop, bz, a); v.project(hx + w, COURT.boardBottom, bz, bb);
  c.drawRect(Skia.XYWHRect(a.x, a.y, bb.x - a.x, bb.y - a.y), gfx.linearPaint(a.x, a.y, bb.x, bb.y, [[0, '#FFFFFF55'], [0.35, '#FFFFFF10'], [0.7, '#00000000'], [1, '#00000040']]));
  // Painted square and trim.
  const sw = 0.295; const sb = COURT.rimY - 0.05; const st = sb + 0.45;
  const q = [[hx - sw, sb, bz - 0.01], [hx + sw, sb, bz - 0.01], [hx + sw, st, bz - 0.01], [hx - sw, st, bz - 0.01]] as const;
  for (let i = 0; i < 4; i++) { const [x1, y1, z1] = q[i]; const [x2, y2, z2] = q[(i + 1) % 4]; v.project(x1, y1, z1, a); v.project(x2, y2, z2, bb); p.line(c, a.x, a.y, bb.x, bb.y, 1.8, th.boardTrim, 0.9); }
  const e = [[hx - w, COURT.boardBottom, bz - 0.01], [hx + w, COURT.boardBottom, bz - 0.01], [hx + w, COURT.boardTop, bz - 0.01], [hx - w, COURT.boardTop, bz - 0.01]] as const;
  for (let i = 0; i < 4; i++) { const [x1, y1, z1] = e[i]; const [x2, y2, z2] = e[(i + 1) % 4]; v.project(x1, y1, z1, a); v.project(x2, y2, z2, bb); p.line(c, a.x, a.y, bb.x, bb.y, 2.4, th.boardTrim, 0.8); }
  // Bracket from the board to the rim.
  v.project(hx, COURT.rimY, bz, a); v.project(hx, COURT.rimY, COURT.hoopZ + COURT.rimR, bb);
  p.line(c, a.x, a.y, bb.x, bb.y, Math.max(2.5, a.scale * 0.06), th.rim);
  // Back half of the rim, then the net (drawn before the ball so a falling ball passes in front of the back strands).
  const sway = lane.bumps.length ? lane.bumps[lane.bumps.length - 1] : null;
  for (let i = 0; i <= RING; i++) { const ang = (i / RING) * Math.PI * 2; v.project(hx + Math.cos(ang) * COURT.rimR, COURT.rimY, COURT.hoopZ + Math.sin(ang) * COURT.rimR, a); rx[i] = a.x; ry[i] = a.y; }
  const bot = COURT.rimY - 0.42;
  for (let i = 0; i < RING; i += 2) {
    const ang = (i / RING) * Math.PI * 2;
    const k = sway ? Math.max(0, 1 - sway.age) * sway.strength : 0;
    const wob = Math.sin((sway ? sway.age : 0) * 18 + i) * 0.05 * k;
    v.project(hx + Math.cos(ang) * 0.11 + wob, bot, COURT.hoopZ + Math.sin(ang) * 0.11, bb);
    p.line(c, rx[i], ry[i], bb.x, bb.y, 1.3, th.net, 0.9);
  }
  for (const f of [0.35, 0.7]) {
    const rr = COURT.rimR + (0.11 - COURT.rimR) * f; const y = COURT.rimY - 0.42 * f;
    for (let i = 0; i < RING; i += 2) {
      const a0 = (i / RING) * Math.PI * 2; const a1 = ((i + 2) / RING) * Math.PI * 2;
      v.project(hx + Math.cos(a0) * rr, y, COURT.hoopZ + Math.sin(a0) * rr, a); v.project(hx + Math.cos(a1) * rr, y, COURT.hoopZ + Math.sin(a1) * rr, bb);
      p.line(c, a.x, a.y, bb.x, bb.y, 1, th.net, 0.6);
    }
  }
}

/** Front half of the rim, drawn after the ball so a ball dropping in goes behind the front edge. */
export function drawRimFront(c: SkCanvas, p: Painter, lane: Lane, courtId: string): void {
  const th = courtTheme(courtId); const v = lane.view; const hx = lane.hoopX;
  v.project(hx, COURT.rimY, COURT.hoopZ, a);
  const wd = Math.max(2.5, a.scale * 0.03);
  for (let i = 0; i < RING; i++) {
    const ang = (i / RING) * Math.PI * 2;
    if (Math.sin(ang) > 0.05) continue; // front half only (toward the camera)
    p.line(c, rx[i], ry[i], rx[i + 1], ry[i + 1], wd, th.rim);
  }
}
