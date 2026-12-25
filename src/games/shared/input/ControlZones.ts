import type { PlayerId } from '../core/GameTypes';
import type { ControlZone, NormRect, PxRect } from './InputTypes';

export const resolveRect = (r: NormRect, width: number, height: number): PxRect => ({
  x: r.x * width, y: r.y * height, width: r.width * width, height: r.height * height,
});

export const hitRect = (r: PxRect, x: number, y: number): boolean =>
  x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height;

/** Reject malformed zones (NaN, out of range, empty) so a bad layout cannot swallow every touch. */
export function validateZones(zones: readonly ControlZone[]): string | null {
  const ids = new Set<string>();
  for (const z of zones) {
    if (ids.has(z.id)) return `Duplicate zone id "${z.id}"`;
    ids.add(z.id);
    const r = z.rect;
    const ok = [r.x, r.y, r.width, r.height].every(Number.isFinite);
    if (!ok || r.width <= 0 || r.height <= 0) return `Zone "${z.id}" has an empty or invalid rectangle`;
    if (r.x < 0 || r.y < 0 || r.x + r.width > 1.0001 || r.y + r.height > 1.0001) return `Zone "${z.id}" lies outside the surface`;
  }
  return null;
}

/**
 * Player areas for a head-to-head layout. Portrait: p2 sits at the top (facing the other way), p1 at the bottom.
 * Landscape: p1 on the left, p2 on the right. `split` is where the divide falls (0..1).
 */
export function splitZones(orientation: 'portrait' | 'landscape', kind: ControlZone['kind'] = 'drag', split = 0.5): ControlZone[] {
  if (orientation === 'portrait') {
    return [
      { id: 'p2-area', player: 'p2', kind, rect: { x: 0, y: 0, width: 1, height: split } },
      { id: 'p1-area', player: 'p1', kind, rect: { x: 0, y: split, width: 1, height: 1 - split } },
    ];
  }
  return [
    { id: 'p1-area', player: 'p1', kind, rect: { x: 0, y: 0, width: split, height: 1 } },
    { id: 'p2-area', player: 'p2', kind, rect: { x: split, y: 0, width: 1 - split, height: 1 } },
  ];
}

export const zonesForPlayer = (zones: readonly ControlZone[], player: PlayerId): ControlZone[] => zones.filter(z => z.player === player);
