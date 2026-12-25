import type { SkCanvas } from '@shopify/react-native-skia';
import type { Painter } from '../../shared/rendering/Painter';
import type { ProjectileBody } from '../../shared/projectile/ProjectileBody';
import { findFootball, type FootballDesign } from '../PenaltyShootoutBalls';
import { PROJECTION } from '../PenaltyShootoutPhysics';

const pt = { x: 0, y: 0, scale: 0, depth: 0 };
const sh = { x: 0, y: 0, scale: 0, depth: 0 };

type Patch = { x: number; y: number; z: number; r: number };
const PATCHES: Patch[] = (() => {
  // Twelve patch centres (an icosahedron's vertices) on the unit sphere.
  const t = (1 + Math.sqrt(5)) / 2; const n = Math.hypot(1, t);
  const v: Array<[number, number, number]> = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
  return v.map(([x, y, z]) => ({ x: x / n, y: y / n, z: z / n, r: 0.34 }));
})();

/** Draw a sphere-shaded ball whose patches turn with the ball's real spin angles. Static design only; never changes physics. */
export function drawBall(c: SkCanvas, p: Painter, b: ProjectileBody, designId: string, shadow: boolean, detail: boolean): { x: number; y: number; r: number } {
  const d: FootballDesign = findFootball(designId);
  PROJECTION.project(b.x, b.y, b.z, pt);
  const r = Math.max(1.5, b.radius * pt.scale);
  if (shadow) {
    PROJECTION.project(b.x, 0, b.z, sh);
    const k = Math.max(0.35, 1 - b.y * 0.22);
    c.save(); c.translate(sh.x, sh.y); c.scale(1, 0.32);
    p.circle(c, 0, 0, r * 1.05 * k, '#000000', 0.3 * k);
    c.restore();
  }
  p.circle(c, pt.x, pt.y, r, d.primary);
  const cx = Math.cos(b.rotX); const sx = Math.sin(b.rotX); const cy = Math.cos(b.rotY); const sy = Math.sin(b.rotY); const cz = Math.cos(b.rotZ); const sz = Math.sin(b.rotZ);
  for (let i = 0; i < PATCHES.length; i++) {
    const q = PATCHES[i];
    // Rotate about x (roll toward the goal), then y, then z.
    let y1 = q.y * cx - q.z * sx; let z1 = q.y * sx + q.z * cx; let x1 = q.x;
    const x2 = x1 * cy + z1 * sy; const z2 = -x1 * sy + z1 * cy; x1 = x2; z1 = z2;
    const x3 = x1 * cz - y1 * sz; const y3 = x1 * sz + y1 * cz;
    if (z1 > -0.1) {
      const k = 0.35 + 0.65 * Math.max(0, z1);
      const col = d.pattern === 'stripes' && i % 2 ? d.accent : d.pattern === 'neon' && i % 3 === 0 ? d.accent : d.secondary;
      if (d.pattern === 'waves' || d.pattern === 'stripes') p.roundRect(c, pt.x + x3 * r * 0.78 - r * 0.38 * k, pt.y - y3 * r * 0.78 - r * 0.1 * k, r * 0.76 * k, r * 0.2 * k, r * 0.1, col, 0.95);
      else p.circle(c, pt.x + x3 * r * 0.78, pt.y - y3 * r * 0.78, r * q.r * k * (d.pattern === 'galaxy' ? 0.45 : 1), col, d.pattern === 'galaxy' ? 0.9 : 0.95);
    }
  }
  if (detail) {
    p.circle(c, pt.x - r * 0.3, pt.y - r * 0.32, r * 0.28, '#FFFFFF', 0.28);
    p.ring(c, pt.x, pt.y, r - 0.4, 1, d.pattern === 'neon' ? d.accent : '#000000', d.pattern === 'neon' ? 0.9 : 0.35);
  }
  return { x: pt.x, y: pt.y, r };
}
