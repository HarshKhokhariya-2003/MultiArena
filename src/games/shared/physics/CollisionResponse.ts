import type { Manifold } from './CollisionDetection';
import type { PhysicsBody } from './PhysicsBody';
import type { PhysicsSettings } from './PhysicsConstants';

/**
 * Impulse-based response for a contact whose normal points from A to B.
 * Returns the normal impulse magnitude (0 when the bodies were already separating).
 * Restitution is the smaller of the two, so no collision can add energy.
 */
export function resolveCollision(a: PhysicsBody, b: PhysicsBody, m: Manifold, s: PhysicsSettings): number {
  const invSum = a.invMass + b.invMass;
  const nx = m.nx;
  const ny = m.ny;

  // Positional correction first so deep overlaps are always pushed apart, even when velocities already separate.
  if (invSum > 0) {
    const corr = (Math.max(m.depth - s.slop, 0) / invSum) * s.correctionPercent;
    a.position.x -= nx * corr * a.invMass;
    a.position.y -= ny * corr * a.invMass;
    b.position.x += nx * corr * b.invMass;
    b.position.y += ny * corr * b.invMass;
  }

  const rvx = b.velocity.x - a.velocity.x;
  const rvy = b.velocity.y - a.velocity.y;
  const vn = rvx * nx + rvy * ny;
  if (vn >= 0 || invSum === 0) return 0;

  const e = -vn < s.restitutionThreshold ? 0 : Math.min(a.restitution, b.restitution);
  const j = (-(1 + e) * vn) / invSum;
  a.velocity.x -= j * nx * a.invMass;
  a.velocity.y -= j * ny * a.invMass;
  b.velocity.x += j * nx * b.invMass;
  b.velocity.y += j * ny * b.invMass;

  // Coulomb friction along the contact tangent.
  const tvx = rvx - vn * nx;
  const tvy = rvy - vn * ny;
  const tl = Math.sqrt(tvx * tvx + tvy * tvy);
  if (tl > 1e-9) {
    const tx = tvx / tl;
    const ty = tvy / tl;
    const mu = Math.sqrt(a.friction * b.friction);
    const jt = Math.min(tl / invSum, mu * j);
    a.velocity.x += jt * tx * a.invMass;
    a.velocity.y += jt * ty * a.invMass;
    b.velocity.x -= jt * tx * b.invMass;
    b.velocity.y -= jt * ty * b.invMass;
  }
  return j;
}
