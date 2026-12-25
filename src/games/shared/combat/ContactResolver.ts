import type { Vec2 } from '../physics/Vector2';

export type ContactBody = { position: Vec2; velocity: Vec2; invMass: number; radius: number };

export type ContactOptions = {
  /** 0..1 bounciness of this contact. */
  restitution: number;
  /** Knockback this side deals, as a multiplier (attack strength). */
  aPower: number;
  bPower: number;
  /** Knockback this side resists, as a multiplier >= 1 (defence). */
  aResist: number;
  bResist: number;
  /** Largest velocity change either body may receive from one contact. */
  maxDelta: number;
};

export type ContactResult = { nx: number; ny: number; closing: number; deltaA: number; deltaB: number };

/**
 * One impulse-based circle/circle contact. `prevA`/`prevB` are the velocities before the physics step (the engine's own
 * solver may already have altered the live ones). The body that deals the hit gets `power / resist` times the plain
 * physical change, so attack and defence stats shape knockback while momentum stays bounded. Returns null if the
 * bodies were not moving toward each other. Applies the change to the bodies' velocities.
 */
export function resolveCircleContact(a: ContactBody, b: ContactBody, prevA: Vec2, prevB: Vec2, o: ContactOptions): ContactResult | null {
  let nx = b.position.x - a.position.x;
  let ny = b.position.y - a.position.y;
  const d = Math.hypot(nx, ny);
  if (d < 1e-9) { nx = 1; ny = 0; } else { nx /= d; ny /= d; }
  const closing = (prevA.x - prevB.x) * nx + (prevA.y - prevB.y) * ny;
  if (!(closing > 1e-6)) return null;
  const invSum = a.invMass + b.invMass;
  if (!(invSum > 0)) return null;
  const j = ((1 + o.restitution) * closing) / invSum;
  // Velocity change of each body: the one hit receives the other's power, divided by its own resistance.
  let dB = (j * b.invMass * o.aPower) / o.bResist;
  let dA = (j * a.invMass * o.bPower) / o.aResist;
  dB = Math.min(dB, o.maxDelta);
  dA = Math.min(dA, o.maxDelta);
  b.velocity.x = prevB.x + nx * dB;
  b.velocity.y = prevB.y + ny * dB;
  a.velocity.x = prevA.x - nx * dA;
  a.velocity.y = prevA.y - ny * dA;
  return { nx, ny, closing, deltaA: dA, deltaB: dB };
}

/** Pushes two overlapping circles apart along the line between them, the lighter body moving more. */
export function separateCircles(a: ContactBody, b: ContactBody, slop = 0.2): boolean {
  let nx = b.position.x - a.position.x;
  let ny = b.position.y - a.position.y;
  const d = Math.hypot(nx, ny);
  const overlap = a.radius + b.radius - d;
  if (overlap <= slop) return false;
  if (d < 1e-9) { nx = 1; ny = 0; } else { nx /= d; ny /= d; }
  const invSum = a.invMass + b.invMass;
  if (!(invSum > 0)) return false;
  const push = overlap - slop;
  a.position.x -= nx * push * (a.invMass / invSum);
  a.position.y -= ny * push * (a.invMass / invSum);
  b.position.x += nx * push * (b.invMass / invSum);
  b.position.y += ny * push * (b.invMass / invSum);
  return true;
}
