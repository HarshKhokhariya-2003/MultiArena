import type { TrackGeometry } from './TrackGeometry';

/**
 * Speed plan along a racing line, from curvature: in each corner the car can carry sqrt(lateralLimit / curvature), and a
 * backward pass makes sure it can still brake to that speed from before the corner. All distances are in track units.
 */
export function planSpeeds(track: TrackGeometry, lateralLimit: number, brake: number, topSpeed: number, gripAt?: (i: number) => number): Float32Array {
  const n = track.n;
  const v = new Float32Array(n);
  const kappa = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    // Curvature of the offset line: k / (1 - off * k) for the line at lateral offset `off`.
    const k = track.curv[i];
    const off = track.lineOff[i];
    const denom = Math.max(0.35, 1 - off * k);
    kappa[i] = Math.abs(k) / denom;
  }
  for (let i = 0; i < n; i++) {
    // Look at the worst curvature within a short window so the car commits before the apex.
    let k = 0;
    for (let w = -2; w <= 4; w++) k = Math.max(k, kappa[(i + w + n) % n]);
    const grip = gripAt ? gripAt(i) : 1;
    v[i] = Math.min(topSpeed, k < 1e-4 ? topSpeed : Math.sqrt((lateralLimit * grip) / k));
    if (grip < 1) v[i] = Math.min(v[i], topSpeed * (0.45 + 0.55 * grip)); // slippery stretches are driven slower even when straight
  }
  const ds = track.ds;
  for (let pass = 0; pass < 3; pass++) {
    for (let i = n - 1; i >= 0; i--) {
      const j = (i + 1) % n;
      v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * brake * ds));
    }
  }
  return v;
}

/** The racing line's world position at sample `i` (used as the AI's steering target). */
export function linePoint(track: TrackGeometry, i: number, extraLateral: number, out: { x: number; y: number }): void {
  const k = ((i % track.n) + track.n) % track.n;
  track.pointAt(k, track.lineOff[k] + extraLateral, out);
}
