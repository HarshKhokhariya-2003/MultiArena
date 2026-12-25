import { Camera2D, fitZoom } from '../shared/camera/Camera2D';
import type { RacingState } from './RacingCarsTypes';

/** The window of the 360x640 canvas where the race is framed (between the two control bands). */
export type ViewRect = { x: number; y: number; w: number; h: number };
const VIEW_LOCAL: ViewRect = { x: 0, y: 156, w: 360, h: 324 };
const VIEW_SOLO: ViewRect = { x: 0, y: 6, w: 360, h: 474 };
/** Two players need the top band for player 2's controls; one player gets the whole area above their own. */
export const viewFor = (local: boolean): ViewRect => (local ? VIEW_LOCAL : VIEW_SOLO);

export const createRacingCamera = (): Camera2D => new Camera2D(4, 1.4);

/** Zoom that shows the whole circuit in the view window. */
export function sharedZoom(s: Pick<RacingState, 'track' | 'settings'>): number {
  const b = s.track.bounds;
  return (() => { const v = viewFor(s.settings.local); return fitZoom(b.maxX - b.minX, b.maxY - b.minY, v.w, v.h, 4); })();
}

export function snapCamera(s: RacingState): void {
  const b = s.track.bounds;
  if (s.settings.camera === 'shared') s.camera.snap((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, sharedZoom(s));
  else { const c = s.cars.p1; s.camera.snap(c.x, c.y, followZoom(s, 0)); }
}

const followZoom = (s: RacingState, speed: number): number => s.settings.zoom * 1.0 * (1 - 0.2 * Math.min(1, speed / 300));

/**
 * Shared Track View: fixed, the whole circuit stays in view for both players. Follow Camera: eases toward the human car with a
 * little look-ahead and a slight zoom-out at speed. Both are smoothed with frame-rate-independent factors and clamped to the
 * track bounds, so there is no shaking, no sudden jump and the car cannot leave the screen.
 */
export function updateCamera(s: RacingState, dt: number): void {
  const b = s.track.bounds;
  if (s.settings.camera === 'shared') {
    s.camera.snap((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, sharedZoom(s));
    return;
  }
  const c = s.cars.p1;
  const look = 0.28;
  const tx = c.x + c.vx * look;
  const ty = c.y + c.vy * look;
  s.camera.follow(tx, ty, followZoom(s, c.speed), dt);
  const v = viewFor(s.settings.local);
  s.camera.clamp(b.minX - 40, b.minY - 40, b.maxX + 40, b.maxY + 40, v.w, v.h);
}
