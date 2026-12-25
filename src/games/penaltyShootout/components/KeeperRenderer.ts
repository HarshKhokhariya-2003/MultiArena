import type { SkCanvas } from '@shopify/react-native-skia';
import type { Painter } from '../../shared/rendering/Painter';
import { WORLD } from '../PenaltyShootoutConfig';
import { PROJECTION } from '../PenaltyShootoutPhysics';
import { findKeeper } from '../goalkeeper/GoalkeeperCharacters';
import type { KeeperState } from '../goalkeeper/GoalkeeperController';

const a = { x: 0, y: 0, scale: 0, depth: 0 };
const b = { x: 0, y: 0, scale: 0, depth: 0 };

function limb(c: SkCanvas, p: Painter, bx: number, by: number, x2: number, y2: number, w: number, color: string): void {
  p.line(c, bx, by, x2, y2, w, color);
  p.circle(c, bx, by, w / 2, color); p.circle(c, x2, y2, w / 2, color);
}

/** Draw the goalkeeper from the same pose that its collision capsules use, so what you see is what the ball hits. */
export function drawKeeper(c: SkCanvas, p: Painter, k: KeeperState, designId: string, shadows: boolean): void {
  if (!k.active) return;
  const d = findKeeper(designId);
  const P = k.parts;
  const z = WORLD.keeperZ;
  PROJECTION.project(k.x, 0, z, a);
  const S = a.scale;
  if (shadows) {
    c.save(); c.translate(a.x + (k.hipY > 1 ? 0 : 0), a.y); c.scale(1, 0.3);
    p.circle(c, 0, 0, S * (0.5 + Math.abs(Math.sin(k.tilt)) * 0.7), '#000000', 0.28);
    c.restore();
  }
  const pr = (x: number, y: number, out: typeof a): void => { PROJECTION.project(x, y, z, out); };
  const seg = (cap: { ax: number; ay: number; bx: number; by: number }, w: number, color: string): void => {
    pr(cap.ax, cap.ay, a); pr(cap.bx, cap.by, b);
    limb(c, p, a.x, a.y, b.x, b.y, w * S, color);
  };
  // Legs: shorts on the upper half, socks below.
  for (const leg of [P.legL, P.legR]) {
    pr(leg.ax, leg.ay, a); pr(leg.bx, leg.by, b);
    const mx = a.x + (b.x - a.x) * 0.45; const my = a.y + (b.y - a.y) * 0.45;
    limb(c, p, a.x, a.y, mx, my, 0.22 * S, d.shorts);
    limb(c, p, mx, my, b.x, b.y, 0.18 * S, d.skin);
    p.circle(c, b.x, b.y, 0.11 * S, '#1B1B2F');
  }
  // Arms behind the torso in a dive, in front otherwise: draw sleeves first, then torso, then gloves.
  seg(P.armL, 0.2, d.jersey); seg(P.armR, 0.2, d.jersey);
  seg(P.torso, 0.4, d.jersey);
  pr(P.torso.ax, P.torso.ay, a); pr(P.torso.bx, P.torso.by, b);
  p.line(c, a.x, a.y, b.x, b.y, 0.1 * S, d.trim, 0.9);
  // Head.
  pr(P.head.ax, P.head.ay, a);
  p.circle(c, a.x, a.y, 0.12 * S, d.skin);
  c.save(); c.translate(a.x, a.y); c.rotate((k.tilt * 180) / Math.PI, 0, 0);
  p.roundRect(c, -0.12 * S, -0.14 * S, 0.24 * S, 0.1 * S, 0.05 * S, d.hair);
  c.restore();
  // Gloves.
  pr(k.handLx, k.handLy, a); pr(k.handRx, k.handRy, b);
  p.circle(c, a.x, a.y, 0.12 * S, d.gloves); p.circle(c, b.x, b.y, 0.12 * S, d.gloves);
  p.ring(c, a.x, a.y, 0.12 * S, 1, '#000000', 0.25); p.ring(c, b.x, b.y, 0.12 * S, 1, '#000000', 0.25);
}
