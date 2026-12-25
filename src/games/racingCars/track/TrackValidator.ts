import { wallOffset } from './TrackDefinition';
import type { TrackGeometry } from './TrackGeometry';

export type TrackReport = { ok: boolean; errors: string[]; length: number; minSeparation: number; maxCurvature: number };

/**
 * Automatic sanity check of a built track: closed and long enough, smooth, with checkpoints ordered, surfaces valid,
 * the barrier of one stretch never touching another, and starting grid, recovery points and racing line safely on the road.
 */
export function validateTrack(track: TrackGeometry, gridSlots: readonly { s: number; lateral: number }[] = []): TrackReport {
  const errors: string[] = [];
  const { def, n } = track;
  if (def.vertices.length < 4) errors.push('needs at least 4 vertices');
  if (track.length < 1500) errors.push(`lap too short (${Math.round(track.length)})`);
  if (track.length > 9000) errors.push(`lap too long (${Math.round(track.length)})`);
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(track.xs[i] + track.ys[i] + track.hw[i] + track.curv[i])) { errors.push(`non-finite sample ${i}`); break; }
  }
  const first = Math.hypot(track.xs[0] - track.xs[n - 1], track.ys[0] - track.ys[n - 1]);
  if (first > track.ds * 1.6) errors.push('loop is not closed');
  let maxCurv = 0;
  for (let i = 0; i < n; i++) maxCurv = Math.max(maxCurv, Math.abs(track.curv[i]));
  const minRadius = 1 / Math.max(1e-6, maxCurv);
  const minHw = Math.min(...Array.from(track.hw));
  if (minRadius < minHw) errors.push(`corner too tight for the road width (radius ${Math.round(minRadius)}, half-width ${Math.round(minHw)})`);
  // Start straight: the first stretch must be straight enough to line up a grid.
  for (let i = -8; i <= 12; i++) if (Math.abs(track.curv[(i + n) % n]) > 1 / 300) { errors.push('start line is not on a straight'); break; }
  // Checkpoints strictly increasing, ordered, and at least 3.
  const cps = track.checkpoints;
  if (cps.length < 3) errors.push('needs at least 3 checkpoints');
  if (cps[0] !== 0) errors.push('checkpoint 0 must be the finish line');
  for (let k = 1; k < cps.length; k++) if (cps[k] <= cps[k - 1]) errors.push('checkpoints are not strictly increasing');
  // Surface zones.
  let last = -1;
  for (const z of def.surfaces) {
    if (!(z.from >= 0 && z.to <= 1 && z.from < z.to)) errors.push(`bad surface zone ${z.from}-${z.to}`);
    if (z.from < last) errors.push('surface zones overlap or are unordered');
    last = z.to;
  }
  // Barrier separation: any two samples far apart along the lap must be further apart than both barriers.
  let minSep = Infinity;
  const stride = 2;
  for (let i = 0; i < n; i += stride) {
    for (let j = i + 1; j < n; j += stride) {
      const arc = Math.min(j - i, n - (j - i)) * track.ds;
      if (arc < 4 * (wallOffset(track.hw[i]) + 40)) continue;
      const d = Math.hypot(track.xs[i] - track.xs[j], track.ys[i] - track.ys[j]);
      const need = wallOffset(track.hw[i]) + wallOffset(track.hw[j]);
      minSep = Math.min(minSep, d - need);
    }
  }
  if (minSep < 24) errors.push(`stretches of the track come too close (clearance ${Math.round(minSep)})`);
  // Grid and recovery positions on the road.
  for (const g of gridSlots) {
    const i = Math.round(g.s / track.ds);
    if (Math.abs(g.lateral) > track.hw[((i % n) + n) % n] * 0.8) errors.push('grid slot too close to the road edge');
  }
  for (let i = 0; i < n; i++) if (Math.abs(track.lineOff[i]) > track.hw[i] * 0.7) { errors.push('racing line leaves the road'); break; }
  return { ok: errors.length === 0, errors, length: track.length, minSeparation: minSep, maxCurvature: maxCurv };
}
