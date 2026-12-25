import { aabbOverlap, createManifold, detect, type Bounds, type Manifold } from './CollisionDetection';
import { resolveCollision } from './CollisionResponse';
import { canInteract } from './CollisionFilters';
import { bodyRadius, halfExtents, type PhysicsBody } from './PhysicsBody';
import { DEFAULT_PHYSICS, type PhysicsSettings } from './PhysicsConstants';

export type CollisionEvent = {
  a: PhysicsBody;
  /** `null` for arena boundary contacts. */
  b: PhysicsBody | null;
  nx: number;
  ny: number;
  impulse: number;
  /** Closing speed along the normal before the response. */
  speed: number;
  sensor: boolean;
  /** Which arena side was hit, for boundary contacts. */
  side: 'left' | 'right' | 'top' | 'bottom' | null;
};

export type ArenaBounds = Bounds & {
  /** Sides that are walls. A side set to false is open (goal mouth): bodies may leave through it. */
  closed?: { left?: boolean; right?: boolean; top?: boolean; bottom?: boolean };
};

export type WorldStats = { bodies: number; collisionChecks: number; contacts: number; substeps: number };

/**
 * Lightweight 2D world: semi-implicit Euler integration, substepping for fast bodies, sweep-and-prune broad
 * phase for larger scenes, impulse response, sensors and arena bounds. All state is mutated in place.
 */
export class PhysicsWorld {
  readonly bodies: PhysicsBody[] = [];
  settings: PhysicsSettings;
  bounds: ArenaBounds | null;
  readonly stats: WorldStats = { bodies: 0, collisionChecks: 0, contacts: 0, substeps: 0 };

  private events: CollisionEvent[] = [];
  private pool: CollisionEvent[] = [];
  private poolUsed = 0;
  private contacts = new Set<number>();
  private seen = new Set<number>();
  private manifold: Manifold = createManifold();
  private order: PhysicsBody[] = [];

  constructor(settings: Partial<PhysicsSettings> = {}, bounds: ArenaBounds | null = null) {
    this.settings = { ...DEFAULT_PHYSICS, ...settings, gravity: { ...DEFAULT_PHYSICS.gravity, ...settings.gravity } };
    this.bounds = bounds;
  }

  add<T extends PhysicsBody>(body: T): T {
    if (!this.bodies.includes(body)) this.bodies.push(body);
    return body;
  }

  remove(body: PhysicsBody): void {
    const i = this.bodies.indexOf(body);
    if (i >= 0) this.bodies.splice(i, 1);
  }

  clear(): void {
    this.bodies.length = 0;
    this.contacts.clear();
    this.seen.clear();
    this.events.length = 0;
    this.poolUsed = 0;
  }

  /** Collision events produced by the most recent `step`. The array and its objects are reused on the next step. */
  getEvents(): readonly CollisionEvent[] {
    return this.events;
  }

  step(dt: number): void {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    this.events.length = 0;
    this.poolUsed = 0;
    this.stats.collisionChecks = 0;
    this.stats.contacts = 0;
    this.seen.clear();

    let maxTravel = 0;
    let minSize = Infinity;
    for (const b of this.bodies) {
      b.prevPosition.x = b.position.x;
      b.prevPosition.y = b.position.y;
      if (b.type === 'static' || !b.enabled) continue;
      const cap = b.maxSpeed > 0 ? b.maxSpeed : this.settings.maxSpeed;
      const speed = Math.min(Math.hypot(b.velocity.x, b.velocity.y) + Math.hypot(b.acceleration.x, b.acceleration.y) * dt, cap);
      maxTravel = Math.max(maxTravel, speed * dt);
      if (b.type === 'dynamic') minSize = Math.min(minSize, bodyRadius(b));
    }
    // A body must never travel more than half its own size between collision checks.
    const need = minSize > 0 && Number.isFinite(minSize) ? Math.ceil(maxTravel / (minSize * 0.5)) : 1;
    const substeps = Math.max(1, Math.min(this.settings.maxSubsteps, need));
    const h = dt / substeps;
    for (let i = 0; i < substeps; i++) {
      this.integrate(h);
      this.collide();
      this.collideBounds();
    }
    this.stats.substeps = substeps;
    this.stats.bodies = this.bodies.length;
    this.sanitize();

    // Forget contacts that did not persist this step so a new touch reports again.
    for (const key of this.contacts) if (!this.seen.has(key)) this.contacts.delete(key);
    for (const b of this.bodies) { b.force.x = 0; b.force.y = 0; }
  }

  private integrate(h: number): void {
    const g = this.settings.gravity;
    for (const b of this.bodies) {
      if (b.type === 'static' || !b.enabled) continue;
      const v = b.velocity;
      if (b.type === 'dynamic') {
        v.x += (b.acceleration.x + b.force.x * b.invMass + g.x * b.gravityScale) * h;
        v.y += (b.acceleration.y + b.force.y * b.invMass + g.y * b.gravityScale) * h;
        if (b.linearDamping > 0) {
          const k = Math.exp(-b.linearDamping * h);
          v.x *= k; v.y *= k;
        }
        if (b.groundFriction > 0) {
          const sp = Math.hypot(v.x, v.y);
          if (sp > 0) {
            const k = Math.max(0, sp - b.groundFriction * h) / sp;
            v.x *= k; v.y *= k;
          }
        }
        const cap = b.maxSpeed > 0 ? b.maxSpeed : this.settings.maxSpeed;
        const sp = Math.hypot(v.x, v.y);
        if (sp > cap) { const k = cap / sp; v.x *= k; v.y *= k; }
        if (b.angularDamping > 0) b.angularVelocity *= Math.exp(-b.angularDamping * h);
        b.angularVelocity = Math.max(-b.maxAngularSpeed, Math.min(b.maxAngularSpeed, b.angularVelocity));
      }
      b.position.x += v.x * h;
      b.position.y += v.y * h;
      b.rotation += b.angularVelocity * h;
    }
  }

  private collide(): void {
    const bodies = this.bodies;
    const m = this.manifold;
    if (bodies.length <= this.settings.broadPhaseThreshold) {
      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) this.pair(bodies[i], bodies[j], m);
      }
      return;
    }
    // Sweep and prune on the x axis. The order array is nearly sorted between substeps, so insertion sort is ~O(n).
    const order = this.order;
    order.length = 0;
    for (const b of bodies) order.push(b);
    const minX = (b: PhysicsBody) => (b.shape.kind === 'segment' ? Math.min(b.position.x, b.position.x + b.shape.dx) : b.position.x - halfExtents(b).hx);
    for (let i = 1; i < order.length; i++) {
      const cur = order[i];
      const key = minX(cur);
      let j = i - 1;
      while (j >= 0 && minX(order[j]) > key) { order[j + 1] = order[j]; j--; }
      order[j + 1] = cur;
    }
    for (let i = 0; i < order.length; i++) {
      const a = order[i];
      const aMax = a.shape.kind === 'segment' ? Math.max(a.position.x, a.position.x + a.shape.dx) : a.position.x + halfExtents(a).hx;
      for (let j = i + 1; j < order.length; j++) {
        const b = order[j];
        if (minX(b) > aMax) break;
        this.pair(a, b, m);
      }
    }
  }

  private pair(a: PhysicsBody, b: PhysicsBody, m: Manifold): void {
    if (!canInteract(a, b)) return;
    this.stats.collisionChecks++;
    if (!aabbOverlap(a, b) || !detect(a, b, m)) return;
    const key = a.id < b.id ? a.id * 1048576 + b.id : b.id * 1048576 + a.id;
    const fresh = !this.contacts.has(key);
    this.seen.add(key);
    this.stats.contacts++;
    if (a.isSensor || b.isSensor) {
      if (fresh) this.report(a, b, m.nx, m.ny, 0, 0, true, null);
      this.contacts.add(key);
      return;
    }
    const speed = Math.max(0, -((b.velocity.x - a.velocity.x) * m.nx + (b.velocity.y - a.velocity.y) * m.ny));
    const j = resolveCollision(a, b, m, this.settings);
    this.contacts.add(key);
    if (fresh || j >= this.settings.minReportedImpulse) this.report(a, b, m.nx, m.ny, j, speed, false, null);
  }

  private collideBounds(): void {
    const bd = this.bounds;
    if (!bd) return;
    const closed = bd.closed ?? {};
    const left = closed.left !== false;
    const right = closed.right !== false;
    const top = closed.top !== false;
    const bottom = closed.bottom !== false;
    for (const b of this.bodies) {
      if (b.type !== 'dynamic' || !b.enabled || b.isSensor || b.shape.kind === 'segment') continue;
      const { hx, hy } = halfExtents(b);
      const p = b.position;
      const e = b.restitution;
      if (left && p.x - hx < bd.x) { p.x = bd.x + hx; this.bounce(b, 'left', 1, 0, e); }
      else if (right && p.x + hx > bd.x + bd.width) { p.x = bd.x + bd.width - hx; this.bounce(b, 'right', -1, 0, e); }
      if (top && p.y - hy < bd.y) { p.y = bd.y + hy; this.bounce(b, 'top', 0, 1, e); }
      else if (bottom && p.y + hy > bd.y + bd.height) { p.y = bd.y + bd.height - hy; this.bounce(b, 'bottom', 0, -1, e); }
    }
  }

  /** Reflect velocity off an inward-facing wall normal (nx, ny). */
  private bounce(b: PhysicsBody, side: 'left' | 'right' | 'top' | 'bottom', nx: number, ny: number, e: number): void {
    const vn = b.velocity.x * nx + b.velocity.y * ny;
    if (vn >= 0) return;
    const r = -vn < this.settings.restitutionThreshold ? 0 : Math.min(e, 1);
    b.velocity.x -= (1 + r) * vn * nx;
    b.velocity.y -= (1 + r) * vn * ny;
    // Wall friction on the tangent.
    const tx = -ny;
    const ty = nx;
    const vt = b.velocity.x * tx + b.velocity.y * ty;
    const dv = Math.max(-Math.abs(vt), Math.min(Math.abs(vt), -vt * b.friction * 0.1));
    b.velocity.x += dv * tx;
    b.velocity.y += dv * ty;
    this.report(b, null, nx, ny, -vn * b.mass, -vn, false, side);
  }

  private report(a: PhysicsBody, b: PhysicsBody | null, nx: number, ny: number, impulse: number, speed: number, sensor: boolean, side: CollisionEvent['side']): void {
    if (this.events.length >= 64) return;
    let ev = this.pool[this.poolUsed];
    if (!ev) { ev = { a, b, nx, ny, impulse, speed, sensor, side }; this.pool[this.poolUsed] = ev; }
    this.poolUsed++;
    ev.a = a; ev.b = b; ev.nx = nx; ev.ny = ny; ev.impulse = impulse; ev.speed = speed; ev.sensor = sensor; ev.side = side;
    this.events.push(ev);
  }

  /** Reject NaN/Infinity: restore the last good position and stop the body rather than poisoning the simulation. */
  private sanitize(): void {
    for (const b of this.bodies) {
      const p = b.position;
      const v = b.velocity;
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) { p.x = Number.isFinite(b.prevPosition.x) ? b.prevPosition.x : 0; p.y = Number.isFinite(b.prevPosition.y) ? b.prevPosition.y : 0; v.x = 0; v.y = 0; }
      if (!Number.isFinite(v.x) || !Number.isFinite(v.y)) { v.x = 0; v.y = 0; }
      if (!Number.isFinite(b.rotation)) b.rotation = 0;
      if (!Number.isFinite(b.angularVelocity)) b.angularVelocity = 0;
    }
  }
}
