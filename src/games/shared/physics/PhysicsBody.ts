import { Category } from './PhysicsConstants';
import { vec, type Vec2 } from './Vector2';

export type BodyType = 'static' | 'dynamic' | 'kinematic';

/** Rectangles are axis-aligned and positioned by their centre. A segment runs from `position` to `position + (dx, dy)` and is static-only. */
export type Shape =
  | { kind: 'circle'; radius: number }
  | { kind: 'rect'; width: number; height: number }
  | { kind: 'segment'; dx: number; dy: number };

export type PhysicsBody = {
  id: number;
  tag: string;
  type: BodyType;
  shape: Shape;
  position: Vec2;
  /** Position at the start of the last fixed step, for render interpolation. */
  prevPosition: Vec2;
  velocity: Vec2;
  acceleration: Vec2;
  /** Force accumulated for the next step; cleared after integration. */
  force: Vec2;
  rotation: number;
  angularVelocity: number;
  mass: number;
  invMass: number;
  restitution: number;
  /** Surface friction coefficient used in collisions. */
  friction: number;
  /** Exponential velocity drag per second. */
  linearDamping: number;
  angularDamping: number;
  /** Constant deceleration (units/s^2) toward rest, e.g. a table surface. */
  groundFriction: number;
  maxSpeed: number;
  maxAngularSpeed: number;
  gravityScale: number;
  category: number;
  mask: number;
  /** Sensors report overlaps but never push anything. */
  isSensor: boolean;
  enabled: boolean;
};

export type BodyInit = {
  tag?: string;
  type?: BodyType;
  shape: Shape;
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
  rotation?: number;
  mass?: number;
  restitution?: number;
  friction?: number;
  linearDamping?: number;
  angularDamping?: number;
  groundFriction?: number;
  maxSpeed?: number;
  maxAngularSpeed?: number;
  gravityScale?: number;
  category?: number;
  mask?: number;
  isSensor?: boolean;
};

let nextId = 1;

export function createBody(init: BodyInit): PhysicsBody {
  const type = init.type ?? 'dynamic';
  const mass = type === 'dynamic' ? Math.max(init.mass ?? 1, 1e-6) : Infinity;
  return {
    id: nextId++,
    tag: init.tag ?? '',
    type,
    shape: init.shape,
    position: vec(init.x ?? 0, init.y ?? 0),
    prevPosition: vec(init.x ?? 0, init.y ?? 0),
    velocity: vec(init.vx ?? 0, init.vy ?? 0),
    acceleration: vec(),
    force: vec(),
    rotation: init.rotation ?? 0,
    angularVelocity: 0,
    mass,
    invMass: type === 'dynamic' ? 1 / mass : 0,
    restitution: init.restitution ?? 0.8,
    friction: init.friction ?? 0.2,
    linearDamping: init.linearDamping ?? 0,
    angularDamping: init.angularDamping ?? 0,
    groundFriction: init.groundFriction ?? 0,
    maxSpeed: init.maxSpeed ?? 0,
    maxAngularSpeed: init.maxAngularSpeed ?? 60,
    gravityScale: init.gravityScale ?? 1,
    category: init.category ?? Category.default,
    mask: init.mask ?? Category.all,
    isSensor: init.isSensor ?? false,
    enabled: true,
  };
}

export const applyForce = (b: PhysicsBody, fx: number, fy: number): void => {
  b.force.x += fx;
  b.force.y += fy;
};

/** Instant change of momentum. Ignored for static and kinematic bodies (zero inverse mass). */
export const applyImpulse = (b: PhysicsBody, ix: number, iy: number): void => {
  b.velocity.x += ix * b.invMass;
  b.velocity.y += iy * b.invMass;
};

export const setPosition = (b: PhysicsBody, x: number, y: number): void => {
  b.position.x = x;
  b.position.y = y;
  b.prevPosition.x = x;
  b.prevPosition.y = y;
};

/** Half-extents of the body's bounding box. */
export function halfExtents(b: PhysicsBody): { hx: number; hy: number } {
  const s = b.shape;
  if (s.kind === 'circle') return { hx: s.radius, hy: s.radius };
  if (s.kind === 'rect') return { hx: s.width / 2, hy: s.height / 2 };
  return { hx: Math.abs(s.dx) / 2, hy: Math.abs(s.dy) / 2 };
}

export const bodyRadius = (b: PhysicsBody): number => (b.shape.kind === 'circle' ? b.shape.radius : Math.min(halfExtents(b).hx, halfExtents(b).hy));
