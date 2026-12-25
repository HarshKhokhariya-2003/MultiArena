import { JAWS, POCKETS, SEGMENTS } from './PoolTables';
import { TABLE, type BallBody, type PoolEvent, type ShotInput, type ShotRecord } from './PoolTypes';

/**
 * Billiards physics. A rigid-sphere model with real cloth contact: sliding friction (which converts spin to roll),
 * rolling resistance, side-spin decay, ball-ball impulses with a little friction ("throw"), and cushion impulses
 * that exchange side spin for tangential velocity. Not modelled (documented in physics-report.md): cushion height
 * effects on top/back spin, cue squirt, masse shots, ball marks and table slope.
 */
export const PHYS = {
  g: 9810,
  muSlide: 0.2,
  muRoll: 0.012,
  /** Extra cloth drag proportional to speed (1/s): fast balls shed speed quickly, slow ones roll a long way. */
  drag: 0.32,
  /** Side spin decay, rad/s². */
  spinDecay: 14,
  eBall: 0.95,
  eCushion: 0.8,
  muBall: 0.03,
  muCushion: 0.14,
  /** Cue ball speed at full power, mm/s. */
  maxSpeed: 7600,
  stopSpeed: 6,
  dt: 1 / 240,
};
const { R } = TABLE;
const I_FACTOR = 2.5;

export const makeBall = (id: number, x: number, y: number): BallBody => ({ id, x, y, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, status: 'live', pocket: -1, droppedAt: 0 });

export const cloneBalls = (balls: readonly BallBody[]): BallBody[] => balls.map(b => ({ ...b }));

export const newRecord = (): ShotRecord => ({ firstContact: null, pocketed: [], railAfterContact: false, objectBallsOnRail: new Set(), cuePocketed: false, duration: 0 });

export const ballSpeed = (b: BallBody): number => Math.hypot(b.vx, b.vy);
export const ballMoving = (b: BallBody): boolean => b.status === 'live' && (b.vx !== 0 || b.vy !== 0 || b.wx !== 0 || b.wy !== 0);

export class PoolSim {
  balls: BallBody[];
  time = 0;
  record: ShotRecord = newRecord();
  events: PoolEvent[] = [];
  /** Keep events for the sound/animation layer. The AI turns this off. */
  emit = true;

  constructor(balls: readonly BallBody[]) {
    this.balls = cloneBalls(balls);
    // Balls pocketed in an earlier shot must not replay the drop animation: this simulation's clock starts at zero.
    for (const b of this.balls) if (b.status !== 'live') b.droppedAt = -1e9;
  }

  get cue(): BallBody { return this.balls[0]; }
  isMoving(): boolean { return this.balls.some(ballMoving); }
  clearEvents(): void { this.events.length = 0; }

  /** Cue impact: converts power and contact offset into linear and angular velocity (spin is a real input, not a visual). */
  strike(shot: ShotInput): void {
    const cue = this.cue;
    if (cue.status !== 'live') return;
    const off = Math.min(0.92, Math.hypot(shot.spinX, shot.spinY));
    const k = off > 0 ? Math.min(1, 0.92 / Math.max(off, 1e-9)) : 1;
    const sx = shot.spinX * k; const sy = shot.spinY * k;
    const r2 = sx * sx + sy * sy;
    // Off-centre hits transfer less linear momentum.
    const speed = PHYS.maxSpeed * Math.pow(Math.max(0, Math.min(1, shot.power)), 1.5) * (1 - 0.18 * r2);
    const dx = Math.cos(shot.angle); const dy = Math.sin(shot.angle);
    cue.vx = dx * speed; cue.vy = dy * speed;
    // w = 5 v b / (2 R²) with b the contact offset (max 0.5 R at |s| = 1).
    const wTop = (1.25 * speed * sy) / R;
    cue.wx = -dy * wTop; cue.wy = dx * wTop;
    cue.wz = -(1.25 * speed * sx) / R;
    if (this.emit) this.events.push({ type: 'cue', speed });
  }

  /** Advance by dt seconds using substeps that never let a ball move further than 0.4 R per substep. */
  advance(dt: number): void {
    let top = 0;
    for (const b of this.balls) if (b.status === 'live') top = Math.max(top, Math.abs(b.vx) + Math.abs(b.vy));
    const sub = Math.max(1, Math.min(24, Math.ceil((top * dt) / (R * 0.4))));
    const h = dt / sub;
    for (let i = 0; i < sub; i++) this.substep(h);
    this.record.duration += dt;
  }

  /** Run until everything stops or maxSeconds elapses. Returns the elapsed simulated time. */
  run(maxSeconds = 30): number {
    let t = 0;
    while (this.isMoving() && t < maxSeconds) { this.advance(PHYS.dt); t += PHYS.dt; }
    if (this.isMoving()) this.settleAll();
    return t;
  }

  /** Force everything to rest (safety net so a shot always ends). */
  settleAll(): void {
    for (const b of this.balls) { b.vx = 0; b.vy = 0; b.wx = 0; b.wy = 0; b.wz = 0; }
  }

  private substep(h: number): void {
    this.time += h;
    const live = this.balls.filter(b => b.status === 'live');
    for (const b of live) { this.cloth(b, h); b.x += b.vx * h; b.y += b.vy * h; }
    this.pockets(live);
    this.ballBall(live);
    this.cushions(live);
    this.pockets(live);
  }

  /** Sliding then rolling friction against the cloth. */
  private cloth(b: BallBody, h: number): void {
    let t = h;
    const ux = b.vx - R * b.wy; const uy = b.vy + R * b.wx;
    const um = Math.hypot(ux, uy);
    if (um > 2) {
      // Contact-point slip: friction opposes it, slowing the centre and spinning the ball up/down until slip is gone.
      const a = PHYS.muSlide * PHYS.g;
      const ts = Math.min(t, um / (3.5 * a));
      const ex = ux / um; const ey = uy / um;
      b.vx -= a * ex * ts; b.vy -= a * ey * ts;
      b.wx -= (I_FACTOR / R) * a * ey * ts;
      b.wy += (I_FACTOR / R) * a * ex * ts;
      t -= ts;
    }
    if (t > 0) {
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 0) {
        const dv = (PHYS.muRoll * PHYS.g + PHYS.drag * sp) * t;
        if (sp <= dv + PHYS.stopSpeed * 0.5) { b.vx = 0; b.vy = 0; b.wx = 0; b.wy = 0; }
        else { const f = (sp - dv) / sp; b.vx *= f; b.vy *= f; b.wy = b.vx / R; b.wx = -b.vy / R; }
      } else { b.wx = 0; b.wy = 0; }
    }
    if (b.wz !== 0) {
      const d = PHYS.spinDecay * h;
      b.wz = Math.abs(b.wz) <= d ? 0 : b.wz - Math.sign(b.wz) * d;
    }
  }

  private ballBall(live: BallBody[]): void {
    const D = 2 * R;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < live.length; i++) {
        const a = live[i];
        for (let j = i + 1; j < live.length; j++) {
          const b = live[j];
          const dx = b.x - a.x; const dy = b.y - a.y;
          if (dx > D || dx < -D || dy > D || dy < -D) continue;
          const d2 = dx * dx + dy * dy;
          if (d2 >= D * D) continue;
          const d = Math.sqrt(d2);
          let nx: number; let ny: number;
          if (d < 1e-6) { nx = 1; ny = 0; } else { nx = dx / d; ny = dy / d; }
          const rvn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          const over = (D - d) / 2;
          a.x -= nx * over; a.y -= ny * over; b.x += nx * over; b.y += ny * over;
          if (rvn <= 0) continue;
          const jn = ((1 + PHYS.eBall) / 2) * rvn;
          a.vx -= jn * nx; a.vy -= jn * ny; b.vx += jn * nx; b.vy += jn * ny;
          // Contact friction between the surfaces: throws the object ball and trades side spin.
          const tx = -ny; const ty = nx;
          const slip = (a.vx - b.vx) * tx + (a.vy - b.vy) * ty + R * (a.wz + b.wz);
          if (Math.abs(slip) > 1e-6) {
            const js = Math.sign(slip) * Math.min(Math.abs(slip) / 7, PHYS.muBall * jn);
            a.vx -= js * tx; a.vy -= js * ty; b.vx += js * tx; b.vy += js * ty;
            a.wz -= (I_FACTOR * js) / R; b.wz -= (I_FACTOR * js) / R;
          }
          if (pass === 0) this.onBallHit(a, b, rvn);
        }
      }
    }
  }

  private onBallHit(a: BallBody, b: BallBody, speed: number): void {
    const rec = this.record;
    if (rec.firstContact === null && (a.id === 0 || b.id === 0)) rec.firstContact = a.id === 0 ? b.id : a.id;
    if (this.emit && speed > 20) this.events.push({ type: 'ball', a: a.id, b: b.id, speed, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  }

  private cushions(live: BallBody[]): void {
    for (const b of live) {
      for (const s of SEGMENTS) {
        const ex = s.bx - s.ax; const ey = s.by - s.ay;
        const len2 = ex * ex + ey * ey;
        const t = Math.max(0, Math.min(1, ((b.x - s.ax) * ex + (b.y - s.ay) * ey) / len2));
        const qx = s.ax + ex * t; const qy = s.ay + ey * t;
        const dx = b.x - qx; const dy = b.y - qy;
        const d2 = dx * dx + dy * dy;
        if (d2 >= R * R) continue;
        // Only the cushion face counts: the ball must be on the playfield side (or exactly at the line).
        const side = dx * s.nx + dy * s.ny;
        if (side < -R) continue;
        const d = Math.sqrt(d2);
        const nx = d > 1e-6 ? dx / d : s.nx; const ny = d > 1e-6 ? dy / d : s.ny;
        this.bounce(b, nx, ny, R - d);
      }
      for (const j of JAWS) {
        const dx = b.x - j.x; const dy = b.y - j.y;
        const rr = R + j.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr) continue;
        const d = Math.sqrt(d2);
        const nx = d > 1e-6 ? dx / d : 1; const ny = d > 1e-6 ? dy / d : 0;
        this.bounce(b, nx, ny, rr - d);
      }
    }
  }

  /** Cushion impulse with normal restitution and tangential (spin-exchanging) friction. n points from the cushion to the ball. */
  private bounce(b: BallBody, nx: number, ny: number, push: number): void {
    b.x += nx * push; b.y += ny * push;
    const vn = b.vx * nx + b.vy * ny;
    if (vn >= 0) return;
    const speed = -vn;
    // Faster impacts compress the cushion more, so they lose a little more energy.
    const e = PHYS.eCushion - Math.min(0.08, speed / 90000);
    b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
    const tx = -ny; const ty = nx;
    // contact point is at c = -n * R; surface speed from side spin: (w x r) . t = -wz * R  (since c x t = -1)
    const ut = b.vx * tx + b.vy * ty - b.wz * R;
    if (Math.abs(ut) > 1e-6) {
      const dvt = -Math.sign(ut) * Math.min(Math.abs(ut) / 3.5, PHYS.muCushion * (1 + e) * speed);
      b.vx += dvt * tx; b.vy += dvt * ty;
      b.wz += (-I_FACTOR * dvt) / R;
    }
    // A ball that hit a cushion is sliding again: its roll no longer matches its speed.
    const rec = this.record;
    if (b.id !== 0) rec.objectBallsOnRail.add(b.id);
    if (rec.firstContact !== null) rec.railAfterContact = true;
    if (this.emit && speed > 15) this.events.push({ type: 'cushion', id: b.id, speed, x: b.x, y: b.y });
  }

  private pockets(live: BallBody[]): void {
    for (const b of live) {
      if (b.status !== 'live') continue;
      for (let p = 0; p < POCKETS.length; p++) {
        const k = POCKETS[p];
        const dx = b.x - k.x; const dy = b.y - k.y;
        if (dx * dx + dy * dy < k.r * k.r) {
          const speed = Math.hypot(b.vx, b.vy);
          b.status = 'pocketed'; b.pocket = p; b.droppedAt = this.time;
          b.vx = 0; b.vy = 0; b.wx = 0; b.wy = 0; b.wz = 0;
          this.record.pocketed.push({ id: b.id, pocket: p });
          if (b.id === 0) this.record.cuePocketed = true;
          if (this.emit) this.events.push({ type: 'pocket', id: b.id, pocket: p, speed });
          break;
        }
      }
    }
  }
}

/** True when two live balls overlap or a ball sits outside the cushions (used by tests and placement). */
export function overlaps(balls: readonly BallBody[], x: number, y: number, ignore = -1, gap = 0): boolean {
  for (const o of balls) if (o.status === 'live' && o.id !== ignore && Math.hypot(o.x - x, o.y - y) < 2 * R + gap) return true;
  return false;
}

export function inBounds(x: number, y: number, margin = 0): boolean {
  return x >= R + margin && x <= TABLE.L - R - margin && y >= R + margin && y <= TABLE.W - R - margin;
}
