export type Crossing = { x: number; t: number; bounces: number };

/**
 * Where a moving object will be when it reaches the horizontal line `y = targetY`, unfolding bounces between two
 * vertical walls at `minX` and `maxX` (the object's centre limits). Returns null when it is not heading there.
 * `damping` (1/s) models exponential slow-down: the path is the same straight line, only the arrival time changes.
 */
export function predictCrossing(
  px: number, py: number, vx: number, vy: number, targetY: number, minX: number, maxX: number, damping = 0,
): Crossing | null {
  const dy = targetY - py;
  if (!Number.isFinite(px + py + vx + vy) || Math.abs(vy) < 1e-6) return dy === 0 ? { x: px, t: 0, bounces: 0 } : null;
  if (Math.sign(dy) !== Math.sign(vy) && dy !== 0) return null;
  const ratio = dy / vy;
  let t = ratio;
  if (damping > 0) {
    const frac = (dy * damping) / vy;
    if (frac >= 1) return null; // it stops before getting there
    t = -Math.log(1 - frac) / damping;
  }
  const raw = px + vx * ratio;
  const width = maxX - minX;
  if (width <= 0) return { x: minX, t, bounces: 0 };
  let u = (raw - minX) % (2 * width);
  if (u < 0) u += 2 * width;
  const x = u <= width ? minX + u : minX + 2 * width - u;
  return { x, t, bounces: Math.floor(Math.abs(raw - minX) / width) };
}
