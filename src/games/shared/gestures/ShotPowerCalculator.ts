const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

export type PowerCurve = {
  /** Swipe length (px) that gives full power by length alone. */
  lengthFull: number;
  /** Release speed (px/s) that gives full power by speed alone. */
  speedFull: number;
  /** Share of the result that comes from speed (the rest comes from length). */
  speedWeight: number;
};

/** Power 0..1 from a swipe: a long, fast flick is full power; a short, slow one is weak. Always clamped. */
export function shotPower(length: number, releaseSpeed: number, curve: PowerCurve, sensitivity = 1): number {
  if (!Number.isFinite(length + releaseSpeed)) return 0;
  const byLen = clamp01(length / curve.lengthFull);
  const bySpeed = clamp01(releaseSpeed / curve.speedFull);
  return clamp01(((1 - curve.speedWeight) * byLen + curve.speedWeight * bySpeed) * sensitivity);
}
