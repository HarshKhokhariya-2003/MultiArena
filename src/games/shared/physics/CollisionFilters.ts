import type { PhysicsBody } from './PhysicsBody';

/** Both bodies must accept the other's category. */
export const shouldCollide = (a: PhysicsBody, b: PhysicsBody): boolean =>
  (a.mask & b.category) !== 0 && (b.mask & a.category) !== 0;

/** Pairs that can never move are skipped entirely. */
export const canInteract = (a: PhysicsBody, b: PhysicsBody): boolean =>
  a.enabled && b.enabled && (a.type === 'dynamic' || b.type === 'dynamic' || a.isSensor || b.isSensor) && shouldCollide(a, b);
