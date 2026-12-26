/** Animation maths for the card flip (pure, unit tested). */
export const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);
export const easeInOut = (t: number): number => { const x = clamp01(t); return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };
export const easeOutBack = (t: number): number => { const x = clamp01(t); const c1 = 1.70158; const c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };

export interface FlipPose {
  /** Which side is visible. The face changes exactly at the 90 degree midpoint. */
  face: 'back' | 'front';
  /** Horizontal scale |cos(angle)|, 0 at the midpoint. */
  scaleX: number;
  /** Signed perspective term for the projection matrix (never mirrors the face). */
  persp: number;
  /** 0..1 height of the lift (peaks mid-flip). */
  lift: number;
  /** sin(angle): how much of the card edge is visible. */
  edge: number;
}

/** progress 0 = face down, 1 = face up. */
export function flipPose(progress: number): FlipPose {
  const p = clamp01(progress);
  const angle = p * Math.PI;
  const s = Math.sin(angle);
  const front = p > 0.5;
  return { face: front ? 'front' : 'back', scaleX: Math.abs(Math.cos(angle)), persp: front ? -s : s, lift: s, edge: s };
}

/** Row-major 3x3 for Skia: horizontal squash with a perspective divide, in card-local coordinates (origin at the centre). */
export function flipMatrix(pose: FlipPose, cardW: number, depth = 0.35): number[] {
  return [pose.scaleX, 0, 0, 0, 1, 0, (pose.persp * depth) / cardW, 0, 1];
}

/** Damped horizontal shake offset in pixels; t in 0..1. */
export function shakeOffset(t: number, amplitude: number): number {
  const x = clamp01(t);
  return Math.sin(x * Math.PI * 6) * (1 - x) * amplitude;
}

export function flipProgress(from: number, to: number, startMs: number, durMs: number, delayMs: number, now: number): number {
  if (durMs <= 0) return to;
  const t = (now - startMs - delayMs) / durMs;
  return from + (to - from) * easeInOut(t);
}
