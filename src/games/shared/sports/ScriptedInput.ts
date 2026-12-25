import type { GameInput, PlayerId } from '../core/GameTypes';

/**
 * Timed input for AI players. An AI does not touch game state: it schedules the same drag events a finger would produce, and
 * the engine processes them through the normal input path with the normal gesture analysis and limits.
 */
export class InputScript {
  private queue: Array<{ at: number; input: GameInput }> = [];
  private clock = 0;
  private readonly out: GameInput[] = [];

  get busy(): boolean { return this.queue.length > 0; }
  get now(): number { return this.clock; }
  clear(): void { this.queue.length = 0; }

  push(at: number, input: GameInput): void {
    // Keep ordered by time (stable).
    let i = this.queue.length;
    while (i > 0 && this.queue[i - 1].at > at) i--;
    this.queue.splice(i, 0, { at, input });
  }

  /** Advance the script clock and return the events that are due. The returned array is reused. */
  update(dt: number): readonly GameInput[] {
    this.clock += dt;
    this.out.length = 0;
    while (this.queue.length > 0 && this.queue[0].at <= this.clock) this.out.push((this.queue.shift() as { input: GameInput }).input);
    return this.out;
  }

  /** Schedule a swipe (see `swipePoints`) starting `delay` seconds from now. */
  swipe(player: PlayerId, delay: number, sx: number, sy: number, ex: number, ey: number, duration: number, bulge = 0, ease = 1.25): void {
    const pts = swipePoints(sx, sy, ex, ey, duration, bulge, ease);
    const t0 = this.clock + delay;
    let px = sx; let py = sy;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const phase = i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'move';
      this.push(t0 + p.t, { type: 'drag', player, x: p.x, y: p.y, dx: p.x - px, dy: p.y - py, phase });
      px = p.x; py = p.y;
    }
  }

  /** A single press-move-release near a spot (used for walking a keeper). */
  point(player: PlayerId, delay: number, x: number, y: number, hold = 0.1): void {
    const t0 = this.clock + delay;
    this.push(t0, { type: 'drag', player, x, y, dx: 0, dy: 0, phase: 'start' });
    this.push(t0 + hold, { type: 'drag', player, x, y, dx: 0, dy: 0, phase: 'end' });
  }
}

export type SwipePoint = { x: number; y: number; t: number };

/**
 * The finger path of a swipe from (sx, sy) to (ex, ey) over `duration` seconds, sampled once per frame. `ease` above 1 makes the
 * finger faster toward the end, like a flick; `bulge` (px) bends the path sideways at its middle, to the right of the travel direction.
 */
export function swipePoints(sx: number, sy: number, ex: number, ey: number, duration: number, bulge = 0, ease = 1.25, frame = 1 / 60): SwipePoint[] {
  const steps = Math.max(2, Math.round(duration / frame));
  const dx = ex - sx; const dy = ey - sy;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len; const ny = dx / len;
  const out: SwipePoint[] = [{ x: sx, y: sy, t: 0 }];
  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    const e = Math.pow(u, ease);
    const b = bulge * 4 * e * (1 - e);
    out.push({ x: sx + dx * e + nx * b, y: sy + dy * e + ny * b, t: i * frame });
  }
  return out;
}
