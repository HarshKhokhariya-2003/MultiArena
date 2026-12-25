/** A circular playing area. A body is "out" once its centre is farther from the middle than the radius. */
export type CircleArena = { x: number; y: number; radius: number };

export const distanceFromCentre = (a: CircleArena, x: number, y: number): number => Math.hypot(x - a.x, y - a.y);

/** The single, shared ring-out rule: the body's centre has crossed the edge of the platform. */
export const isRingOut = (a: CircleArena, x: number, y: number): boolean => distanceFromCentre(a, x, y) > a.radius;

/** How far past the edge the centre is (0 when inside). Used to break the rare tie of two simultaneous ring-outs. */
export const overhang = (a: CircleArena, x: number, y: number): number => Math.max(0, distanceFromCentre(a, x, y) - a.radius);

/** Unit vector from the middle toward (x, y); (0, 0) exactly at the middle. */
export function directionFromCentre(a: CircleArena, x: number, y: number): { x: number; y: number } {
  const d = distanceFromCentre(a, x, y);
  return d < 1e-9 ? { x: 0, y: 0 } : { x: (x - a.x) / d, y: (y - a.y) / d };
}
