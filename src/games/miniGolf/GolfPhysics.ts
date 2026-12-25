import { SURFACES } from './physics/SurfacePhysics';
import { BALL_R, HOLE_R, type GolfBall, type GolfEvent, type HoleDef, type Level, type Mover, type Pt, type Shape, type StrokeOutcome, type SurfaceId, type Wall } from './GolfTypes';

/**
 * Lightweight 2.5-D golf physics: planar rolling with surface friction, slope acceleration, segment/capsule collisions
 * (static walls, spinning windmill blades, sliding blocks, gates, bumpers), ramps that climb to a second level or launch
 * the ball into the air, hole capture with lip-outs, and water/out-of-bounds/fall hazards. Obstacle motion is a pure
 * function of the simulation clock `t`, never of frame time.
 */
export const GOLF = { dt: 1 / 240, maxSpeed: 560, gravity: 900, rampGravity: 0.5, wallHeight: 12, stopSpeed: 3, maxTime: 40, holeCapture: 150, bumperKick: 70 };

export const holeLevel = (h: HoleDef): Level => h.holeLevel ?? 0;

// ---------- geometry ----------
export function inPoly(pts: readonly Pt[], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i]; const b = pts[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}
export function inShape(s: Shape, x: number, y: number): boolean {
  if (s.t === 'rect') return x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h;
  if (s.t === 'circle') return (x - s.x) ** 2 + (y - s.y) ** 2 <= s.r * s.r;
  return inPoly(s.pts, x, y);
}
const closest = (a: Pt, b: Pt, p: Pt): Pt => {
  const ex = b.x - a.x; const ey = b.y - a.y; const l2 = ex * ex + ey * ey;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * ex + (p.y - a.y) * ey) / l2));
  return { x: a.x + ex * t, y: a.y + ey * t };
};

/** Wall segments for a hole: footprint rims (except where another footprint continues), plus rect blocks. Cached per hole. */
const wallCache = new WeakMap<HoleDef, Wall[]>();
export function buildWalls(h: HoleDef): Wall[] {
  const hit = wallCache.get(h); if (hit) return hit;
  const out: Wall[] = [...(h.walls ?? [])];
  for (const f of h.footprints) {
    if (!f.walled) continue;
    const level = f.level ?? 0;
    for (let i = 0; i < f.pts.length; i++) {
      const a = f.pts[i]; const b = f.pts[(i + 1) % f.pts.length];
      const len = Math.hypot(b.x - a.x, b.y - a.y); if (len < 1e-6) continue;
      const nx = -(b.y - a.y) / len; const ny = (b.x - a.x) / len;
      const n = Math.max(1, Math.ceil(len / 4));
      let runStart = -1;
      const flush = (end: number) => { if (runStart >= 0) { out.push({ a: { x: a.x + ((b.x - a.x) * runStart) / n, y: a.y + ((b.y - a.y) * runStart) / n }, b: { x: a.x + ((b.x - a.x) * end) / n, y: a.y + ((b.y - a.y) * end) / n }, level }); runStart = -1; } };
      for (let k = 0; k < n; k++) {
        const mx = a.x + ((b.x - a.x) * (k + 0.5)) / n; const my = a.y + ((b.y - a.y) * (k + 0.5)) / n;
        // the side the polygon is NOT on: test both normals, the "outside" one is not inside this footprint
        const o1 = inPoly(f.pts, mx + nx * 1.5, my + ny * 1.5);
        const sx = o1 ? -nx : nx; const sy = o1 ? -ny : ny;
        const covered = h.footprints.some(g => g !== f && (g.level ?? 0) === level && inPoly(g.pts, mx + sx * 1.5, my + sy * 1.5)) || (h.ramps ?? []).some(r => mx + sx * 1.5 >= r.x && mx + sx * 1.5 <= r.x + r.w && my + sy * 1.5 >= r.y && my + sy * 1.5 <= r.y + r.h);
        if (covered) flush(k); else if (runStart < 0) runStart = k;
      }
      flush(n);
    }
  }
  for (const m of h.movers ?? []) if (m.t === 'block') {
    const c: Pt[] = [{ x: m.x, y: m.y }, { x: m.x + m.w, y: m.y }, { x: m.x + m.w, y: m.y + m.h }, { x: m.x, y: m.y + m.h }];
    for (let i = 0; i < 4; i++) out.push({ a: c[i], b: c[(i + 1) % 4], level: 0, height: 30 });
  }
  wallCache.set(h, out);
  return out;
}

// ---------- moving obstacle state ----------
export interface MoverState { mover: Mover; angle?: number; cx?: number; cy?: number; vx?: number; vy?: number; open?: boolean }
export function moverStates(h: HoleDef, t: number): MoverState[] {
  const out: MoverState[] = [];
  for (const m of h.movers ?? []) {
    if (m.t === 'windmill') out.push({ mover: m, angle: m.phase + m.speed * t });
    else if (m.t === 'slider') {
      const w = (2 * Math.PI) / m.period; const u = 0.5 - 0.5 * Math.cos(w * t + m.phase); const du = 0.5 * w * Math.sin(w * t + m.phase);
      out.push({ mover: m, cx: m.a.x + (m.b.x - m.a.x) * u, cy: m.a.y + (m.b.y - m.a.y) * u, vx: (m.b.x - m.a.x) * du, vy: (m.b.y - m.a.y) * du });
    } else if (m.t === 'gate') out.push({ mover: m, open: ((t / m.period + m.phase) % 1 + 1) % 1 < m.openFrac });
    else out.push({ mover: m });
  }
  return out;
}
export const waterActive = (hz: { timed?: { period: number; openFrac: number; phase: number } }, t: number): boolean => {
  if (!hz.timed) return true;
  const u = (((t / hz.timed.period + hz.timed.phase) % 1) + 1) % 1;
  return u >= hz.timed.openFrac; // for the first `openFrac` of the cycle the bridge is out (no water)
};

export interface GolfShot { angle: number; power: number }

export class GolfSim {
  readonly hole: HoleDef;
  ball: GolfBall;
  /** Obstacle clock (seconds). */
  t: number;
  events: GolfEvent[] = [];
  emit = true;
  outcome: StrokeOutcome | null = null;
  /** Where the ball is put back after a hazard. */
  readonly strokeStart: Pt;
  private elapsed = 0;
  private walls: Wall[];
  private lastSurface: SurfaceId = 'green';

  constructor(hole: HoleDef, ball: GolfBall, t0 = 0) {
    this.hole = hole; this.ball = { ...ball }; this.t = t0; this.walls = buildWalls(hole);
    this.strokeStart = { x: ball.x, y: ball.y };
  }

  putt(shot: GolfShot): void {
    const sp = GOLF.maxSpeed * Math.max(0, Math.min(1, shot.power));
    this.ball.vx = Math.cos(shot.angle) * sp; this.ball.vy = Math.sin(shot.angle) * sp;
    if (this.emit) this.events.push({ type: 'putt', speed: sp });
  }

  get moving(): boolean { return this.outcome === null; }

  surfaceAt(x: number, y: number, level: Level): SurfaceId {
    let s: SurfaceId = 'green';
    for (const r of this.hole.regions ?? []) if ((r.level ?? 0) === level && inShape(r.shape, x, y)) s = r.surface;
    return s;
  }

  private onGround(x: number, y: number, level: Level): boolean {
    for (const f of this.hole.footprints) if ((f.level ?? 0) === level && inPoly(f.pts, x, y)) return true;
    for (const r of this.hole.ramps ?? []) if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return true;
    return false;
  }

  private rampAt(x: number, y: number): { r: NonNullable<HoleDef['ramps']>[number]; progress: number; len: number } | null {
    for (const r of this.hole.ramps ?? []) {
      if (x < r.x || x > r.x + r.w || y < r.y || y > r.y + r.h) continue;
      const len = Math.abs(r.w * r.dir.x) + Math.abs(r.h * r.dir.y);
      const cx = r.x + r.w / 2; const cy = r.y + r.h / 2;
      const prog = Math.max(0, Math.min(1, ((x - cx) * r.dir.x + (y - cy) * r.dir.y) / len + 0.5));
      return { r, progress: prog, len };
    }
    return null;
  }

  step(dt: number = GOLF.dt): void {
    if (this.outcome) return;
    const b = this.ball; const h = this.hole;
    this.t += dt; this.elapsed += dt;
    if (this.elapsed > GOLF.maxTime) { this.settle('timeout'); return; }
    const speed0 = Math.hypot(b.vx, b.vy);
    const sub = speed0 > 330 ? 2 : 1; const d = dt / sub;
    for (let i = 0; i < sub && !this.outcome; i++) this.advance(d);
    void h;
  }

  private advance(dt: number): void {
    const b = this.ball;
    if (b.z > 0 || b.vz !== 0) { this.fly(dt); return; }
    // ----- ground -----
    const surf = this.surfaceAt(b.x, b.y, b.level);
    if (surf !== this.lastSurface) { if (surf === 'sand' && this.emit && Math.hypot(b.vx, b.vy) > 30) this.events.push({ type: 'sand' }); this.lastSurface = surf; }
    const sp = SURFACES[surf];
    let ax = 0; let ay = 0;
    for (const s of this.hole.slopes ?? []) if ((s.level ?? 0) === b.level && inShape(s.shape, b.x, b.y)) { ax += s.ax; ay += s.ay; }
    const ramp = this.rampAt(b.x, b.y);
    if (ramp && !ramp.r.launch) { const a = (GOLF.gravity * GOLF.rampGravity * (ramp.r.rise ?? 0)) / ramp.len; ax -= ramp.r.dir.x * a; ay -= ramp.r.dir.y * a; }
    b.vx += ax * dt; b.vy += ay * dt;
    const s = Math.hypot(b.vx, b.vy);
    if (s > 0) {
      const dec = sp.decel * dt + sp.drag * s * dt;
      if (s <= dec && Math.hypot(ax, ay) <= sp.decel + 1) { b.vx = 0; b.vy = 0; }
      else if (s > dec) { const f = (s - dec) / s; b.vx *= f; b.vy *= f; }
      else { b.vx = 0; b.vy = 0; }
    }
    b.x += b.vx * dt; b.y += b.vy * dt;
    this.collide(sp.wallBounce);
    this.updateRamp(ramp);
    if (this.outcome) return;
    if (this.captureCheck(dt)) return;
    this.hazards();
    if (this.outcome) return;
    if (Math.hypot(b.vx, b.vy) < GOLF.stopSpeed && this.atRest(ax, ay, sp.decel)) this.settle('rest');
  }

  private atRest(ax: number, ay: number, decel: number): boolean { return Math.hypot(ax, ay) <= decel + 1; }

  private updateRamp(before: ReturnType<GolfSim['rampAt']>): void {
    const b = this.ball;
    const now = this.rampAt(b.x, b.y);
    if (now) { b.z = (now.r.rise ?? 0) * now.progress * (b.level === 1 ? 1 : 1); return; }
    if (before) {
      if (before.r.launch) {
        const s = Math.hypot(b.vx, b.vy);
        if (s > 25) { b.vz = s * before.r.launch; b.z = 0.01; if (this.emit) this.events.push({ type: 'launch', speed: s }); }
        return;
      }
      b.level = before.progress > 0.5 ? 1 : 0; b.z = 0;
    }
  }

  private fly(dt: number): void {
    const b = this.ball;
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.vz -= GOLF.gravity * dt; b.z += b.vz * dt;
    this.collide(0.8);
    if (b.z <= 0) {
      const impact = Math.abs(b.vz);
      b.z = 0;
      let lvl: Level = 0;
      for (const f of this.hole.footprints) if ((f.level ?? 0) === 1 && inPoly(f.pts, b.x, b.y)) lvl = 1;
      b.level = lvl;
      if (impact > 140) { b.vz = impact * 0.25; b.z = 0.01; if (this.emit) this.events.push({ type: 'land', speed: impact }); return; }
      b.vz = 0; b.vx *= 0.6; b.vy *= 0.6;
      if (this.emit) this.events.push({ type: 'land', speed: impact });
      this.hazards();
    }
  }

  private collide(bounce: number): void {
    const b = this.ball; const R = BALL_R;
    // static walls
    for (const w of this.walls) {
      if ((w.level ?? 0) !== b.level || b.z >= (w.height ?? GOLF.wallHeight)) continue;
      if (Math.min(w.a.x, w.b.x) - R > b.x || Math.max(w.a.x, w.b.x) + R < b.x || Math.min(w.a.y, w.b.y) - R > b.y || Math.max(w.a.y, w.b.y) + R < b.y) continue;
      this.bounceSegment(w.a, w.b, 0, 0, 0, 0, 0, R, w.bounce ?? bounce, 'wall');
    }
    // moving obstacles
    for (const ms of moverStates(this.hole, this.t)) {
      const m = ms.mover;
      if (m.t === 'windmill') {
        const ang = ms.angle ?? 0; const om = m.speed; const th = (m.thick ?? 5) / 2;
        for (let k = 0; k < m.blades; k++) {
          const a = ang + (k * Math.PI * 2) / m.blades;
          this.bounceSegment({ x: m.x, y: m.y }, { x: m.x + Math.cos(a) * m.len, y: m.y + Math.sin(a) * m.len }, 0, 0, om, m.x, m.y, R + th, 0.7, 'blade');
        }
        // hub
        this.bounceCircle(m.x, m.y, 7 + R, 0.6, 0, false);
      } else if (m.t === 'slider') {
        const cx = ms.cx ?? 0; const cy = ms.cy ?? 0; const x0 = cx - m.w / 2; const y0 = cy - m.h / 2;
        const c: Pt[] = [{ x: x0, y: y0 }, { x: x0 + m.w, y: y0 }, { x: x0 + m.w, y: y0 + m.h }, { x: x0, y: y0 + m.h }];
        for (let i = 0; i < 4; i++) this.bounceSegment(c[i], c[(i + 1) % 4], ms.vx ?? 0, ms.vy ?? 0, 0, 0, 0, R, 0.75, 'wall');
      } else if (m.t === 'gate' && !ms.open) {
        const c: Pt[] = [{ x: m.x, y: m.y }, { x: m.x + m.w, y: m.y }, { x: m.x + m.w, y: m.y + m.h }, { x: m.x, y: m.y + m.h }];
        // a ball caught inside a closing gate is pushed out through the nearest side
        if (b.x > m.x && b.x < m.x + m.w && b.y > m.y && b.y < m.y + m.h) {
          const dl = b.x - m.x; const dr = m.x + m.w - b.x; const du = b.y - m.y; const dd = m.y + m.h - b.y; const mn = Math.min(dl, dr, du, dd);
          if (mn === dl) b.x = m.x - R; else if (mn === dr) b.x = m.x + m.w + R; else if (mn === du) b.y = m.y - R; else b.y = m.y + m.h + R;
        }
        for (let i = 0; i < 4; i++) this.bounceSegment(c[i], c[(i + 1) % 4], 0, 0, 0, 0, 0, R, 0.75, 'wall');
      } else if (m.t === 'bumper') this.bounceCircle(m.x, m.y, m.r + R, 1.0, GOLF.bumperKick, true);
    }
  }

  private bounceSegment(a: Pt, b2: Pt, svx: number, svy: number, omega: number, cx: number, cy: number, radius: number, e: number, kind: 'wall' | 'blade'): void {
    const b = this.ball;
    const q = closest(a, b2, b);
    const dx = b.x - q.x; const dy = b.y - q.y; const d2 = dx * dx + dy * dy;
    if (d2 >= radius * radius) return;
    const d = Math.sqrt(d2);
    const nx = d > 1e-6 ? dx / d : 0; const ny = d > 1e-6 ? dy / d : -1;
    // surface velocity: translation plus rotation about (cx, cy)
    const vsx = svx + (omega !== 0 ? -omega * (q.y - cy) : 0); const vsy = svy + (omega !== 0 ? omega * (q.x - cx) : 0);
    b.x += nx * (radius - d + 0.01); b.y += ny * (radius - d + 0.01);
    const rvx = b.vx - vsx; const rvy = b.vy - vsy; const vn = rvx * nx + rvy * ny;
    if (vn >= 0) return;
    b.vx = vsx + rvx - (1 + e) * vn * nx; b.vy = vsy + rvy - (1 + e) * vn * ny;
    if (this.emit && -vn > 12) this.events.push({ type: kind, speed: -vn, x: b.x, y: b.y });
  }

  private bounceCircle(cx: number, cy: number, radius: number, e: number, kick: number, bumper: boolean): void {
    const b = this.ball; const dx = b.x - cx; const dy = b.y - cy; const d2 = dx * dx + dy * dy;
    if (d2 >= radius * radius) return;
    const d = Math.sqrt(d2) || 1e-6; const nx = dx / d; const ny = dy / d;
    b.x = cx + nx * (radius + 0.01); b.y = cy + ny * (radius + 0.01);
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; }
    if (kick) { b.vx += nx * kick; b.vy += ny * kick; }
    if (this.emit && -vn > 8) this.events.push({ type: bumper ? 'bumper' : 'wall', speed: Math.abs(vn), x: b.x, y: b.y });
  }

  /** Hole capture: slow balls near the middle drop in; fast ones skip over or lip out. */
  private captureCheck(dt: number): boolean {
    const b = this.ball; const h = this.hole;
    if (b.level !== holeLevel(h) || b.z > 0) return false;
    const dx = h.hole.x - b.x; const dy = h.hole.y - b.y; const d = Math.hypot(dx, dy);
    if (d > HOLE_R + BALL_R * 0.5) return false;
    const s = Math.hypot(b.vx, b.vy);
    // a ball is held by the cup when it is slow enough for how far off-centre it is
    const limit = GOLF.holeCapture * (1 - 0.6 * Math.min(1, d / HOLE_R));
    if (d <= HOLE_R && s <= limit) {
      b.x = h.hole.x; b.y = h.hole.y; b.vx = 0; b.vy = 0; b.holed = true; this.outcome = 'holed';
      if (this.emit) this.events.push({ type: 'hole', speed: s });
      return true;
    }
    if (d <= HOLE_R && s > limit) {
      // lip-out: the rim bends the path sideways in proportion to the off-centre distance
      const k = Math.min(1, d / HOLE_R) * 0.35 * dt * 60;
      const nx = d > 1e-6 ? -dx / d : 0; const ny = d > 1e-6 ? -dy / d : 0;
      const tx = -ny; const ty = nx; const side = Math.sign(b.vx * tx + b.vy * ty) || 1;
      b.vx += tx * side * s * k * 0.25; b.vy += ty * side * s * k * 0.25;
      if (this.emit && !this.lipped) { this.lipped = true; this.events.push({ type: 'lip', speed: s }); }
      return false;
    }
    // inside the rim zone but slow: a small pull toward the cup centre
    if (s < limit * 1.3) { b.vx += (dx / (d || 1)) * 40 * dt; b.vy += (dy / (d || 1)) * 40 * dt; }
    return false;
  }
  private lipped = false;

  private hazards(): void {
    const b = this.ball; const h = this.hole;
    if (b.z > 0) return;
    for (const hz of h.hazards ?? []) {
      if ((hz.level ?? 0) !== b.level || !waterActive(hz, this.t) || !inShape(hz.shape, b.x, b.y)) continue;
      // a bridge (footprint on top of the water) keeps the ball dry
      if (this.onSolidOverWater(b.x, b.y)) continue;
      this.outcome = 'water'; b.vx = b.vy = 0;
      if (this.emit) this.events.push({ type: 'splash', x: b.x, y: b.y });
      return;
    }
    if (!this.onGround(b.x, b.y, b.level)) {
      this.outcome = 'oob'; b.vx = b.vy = 0;
      if (this.emit) this.events.push({ type: 'oob', x: b.x, y: b.y });
    }
  }
  private onSolidOverWater(x: number, y: number): boolean { return this.hole.footprints.some(f => f.bridge === true && (f.level ?? 0) === this.ball.level && inPoly(f.pts, x, y)); }

  private settle(kind: StrokeOutcome): void { const b = this.ball; b.vx = 0; b.vy = 0; b.vz = 0; this.outcome = kind === 'timeout' ? (this.onGround(b.x, b.y, b.level) ? 'rest' : 'oob') : kind; }

  /** Run until the stroke ends. */
  run(maxSeconds: number = GOLF.maxTime): StrokeOutcome {
    let n = 0; const max = Math.ceil(maxSeconds / GOLF.dt);
    while (this.outcome === null && n++ < max) this.step();
    if (this.outcome === null) this.settle('timeout');
    return this.outcome ?? 'rest';
  }
}

export const newBall = (p: Pt, level: Level = 0): GolfBall => ({ x: p.x, y: p.y, vx: 0, vy: 0, z: 0, vz: 0, level, holed: false });
