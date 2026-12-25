import type { SkCanvas } from '@shopify/react-native-skia';
import type { Painter } from '../../shared/rendering/Painter';
import { WORLD } from '../PenaltyShootoutConfig';
import { PROJECTION } from '../PenaltyShootoutPhysics';
import type { StadiumTheme } from '../PenaltyShootoutStadiums';
import type { NetBump, Target } from '../PenaltyShootoutTypes';

const a = { x: 0, y: 0, scale: 0, depth: 0 };
const b = { x: 0, y: 0, scale: 0, depth: 0 };
const NX = 14; const NY = 7;
const grid = new Float32Array((NX + 1) * (NY + 1) * 2);

/** Back netting as a grid whose points are pushed back by recent ball contacts: movement only, never part of the result. */
function buildBackGrid(bumps: readonly NetBump[]): void {
  const W = WORLD; const zb = W.goalZ + W.netDepth;
  let i = 0;
  for (let iy = 0; iy <= NY; iy++) {
    for (let ix = 0; ix <= NX; ix++) {
      const x = -W.halfGoal + (ix / NX) * 2 * W.halfGoal; const y = (iy / NY) * W.goalHeight;
      let push = 0;
      for (const m of bumps) {
        const d = Math.hypot(x - m.x, y - m.y);
        push += m.strength * Math.exp(-d * d * 0.5) * Math.max(0, 1 - m.age / 0.9) * Math.cos(m.age * 16) * 0.5;
      }
      PROJECTION.project(x, y, zb + push, a);
      grid[i++] = a.x; grid[i++] = a.y;
    }
  }
}

/** Net and the parts of the goal behind the ball. */
export function drawGoalBack(c: SkCanvas, p: Painter, th: StadiumTheme, bumps: readonly NetBump[], detail: boolean): void {
  const W = WORLD; const zb = W.goalZ + W.netDepth;
  buildBackGrid(bumps);
  const col = th.net; const al = detail ? 0.55 : 0.4;
  for (let iy = 0; iy <= NY; iy++) for (let ix = 0; ix < NX; ix++) { const i = (iy * (NX + 1) + ix) * 2; p.line(c, grid[i], grid[i + 1], grid[i + 2], grid[i + 3], 0.8, col, al); }
  for (let ix = 0; ix <= NX; ix++) for (let iy = 0; iy < NY; iy++) { const i = (iy * (NX + 1) + ix) * 2; const j = ((iy + 1) * (NX + 1) + ix) * 2; p.line(c, grid[i], grid[i + 1], grid[j], grid[j + 1], 0.8, col, al); }
  // Side and roof netting: a few lines from the frame to the back.
  for (const sx of [-W.halfGoal, W.halfGoal]) {
    for (let k = 0; k <= 4; k++) {
      const y = (k / 4) * W.goalHeight;
      PROJECTION.project(sx, y, W.goalZ, a); PROJECTION.project(sx, y, zb, b);
      p.line(c, a.x, a.y, b.x, b.y, 0.7, col, 0.32);
    }
  }
  for (let k = 0; k <= 6; k++) {
    const x = -W.halfGoal + (k / 6) * 2 * W.halfGoal;
    PROJECTION.project(x, W.goalHeight, W.goalZ, a); PROJECTION.project(x, W.goalHeight, zb, b);
    p.line(c, a.x, a.y, b.x, b.y, 0.7, col, 0.3);
  }
}

/** Targets painted on the goal mouth (Target Challenge). */
export function drawTargets(c: SkCanvas, p: Painter, targets: readonly Target[], time: number): void {
  for (const t of targets) {
    PROJECTION.project(t.x, t.y, WORLD.goalZ, a);
    const r = t.r * a.scale;
    const col = t.points >= 3 ? '#FF3D5A' : t.points === 2 ? '#FFD84A' : '#39C46B';
    const pulse = 1 + Math.sin(time * 4 + t.x) * 0.04;
    p.circle(c, a.x, a.y, r * pulse, col, 0.38);
    p.ring(c, a.x, a.y, r * pulse, 2, '#FFFFFF', 0.9);
    p.ring(c, a.x, a.y, r * 0.55, 1.5, '#FFFFFF', 0.8);
    p.text(c, `${t.points}`, a.x, a.y + r * 0.28, Math.max(10, r * 0.8), '#FFFFFF', 'center');
  }
}

/** Posts and crossbar, drawn on top of the net. */
export function drawGoalFrame(c: SkCanvas, p: Painter, th: StadiumTheme): void {
  const W = WORLD;
  const px = W.halfGoal + W.postR;
  PROJECTION.project(-px, 0, W.goalZ, a); PROJECTION.project(-px, W.goalHeight + W.postR * 2, W.goalZ, b);
  const w = Math.max(3, W.postR * 2 * a.scale);
  p.line(c, a.x, a.y, b.x, b.y, w, th.post);
  p.line(c, a.x - w * 0.18, a.y, b.x - w * 0.18, b.y, w * 0.25, '#000000', 0.2);
  PROJECTION.project(px, 0, W.goalZ, a); PROJECTION.project(px, W.goalHeight + W.postR * 2, W.goalZ, b);
  p.line(c, a.x, a.y, b.x, b.y, w, th.post);
  PROJECTION.project(-px, W.goalHeight + W.postR, W.goalZ, a); PROJECTION.project(px, W.goalHeight + W.postR, W.goalZ, b);
  p.line(c, a.x - w / 2, a.y, b.x + w / 2, b.y, w, th.post);
  p.line(c, a.x, a.y + w * 0.3, b.x, b.y + w * 0.3, w * 0.25, '#000000', 0.18);
}
