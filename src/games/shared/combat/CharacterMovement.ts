import { clamp } from '../physics/Vector2';

/**
 * Moves `vel` toward the wanted velocity, speeding up at `accel` and slowing at `decel` (units/s^2). Returns the new
 * velocity in `out`. Speeds above the wanted one (after a charge or a hit) fall back at `decel`, never instantly.
 */
export function approachVelocity(vx: number, vy: number, wx: number, wy: number, accel: number, decel: number, dt: number, out: { x: number; y: number }): void {
  const dx = wx - vx;
  const dy = wy - vy;
  const dm = Math.hypot(dx, dy);
  if (dm < 1e-9 || !(dt > 0)) { out.x = vx; out.y = vy; return; }
  // Accelerating (wanted speed higher than current) uses accel, otherwise the stronger braking rate.
  const speeding = Math.hypot(wx, wy) > Math.hypot(vx, vy);
  const step = Math.min(dm, (speeding ? accel : decel) * dt);
  out.x = vx + (dx / dm) * step;
  out.y = vy + (dy / dm) * step;
}

/** Joystick output with its length limited to 1 and NaN removed. */
export function cleanStick(x: number, y: number): { x: number; y: number } {
  const sx = Number.isFinite(x) ? x : 0;
  const sy = Number.isFinite(y) ? y : 0;
  const m = Math.hypot(sx, sy);
  return m > 1 ? { x: sx / m, y: sy / m } : { x: sx, y: sy };
}

export const speedScaleFromStat = (stat: number, lo: number, hi: number): number => lo + (hi - lo) * (clamp(stat, 1, 10) - 1) / 9;
