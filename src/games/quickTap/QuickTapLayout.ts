import type { LocalArea, Owner, OpponentKind } from './QuickTapTypes';

/** Height of the centre HUD band between the two halves (pause button, round, timer). */
export const MID_BAND = 44;
/** Bottom strip of each half reserved for the player chip. */
export const CHIP_STRIP = 46;
/** Top strip of the solo screen reserved for the HUD. */
export const SOLO_HUD = 64;

export type QtLayout = {
  w: number;
  h: number;
  solo: boolean;
  /** y of the centre line in field coordinates (two-player layouts). */
  mid: number;
  /** One local area per active zone: [P1] for solo, [P1, P2] otherwise. */
  areas: LocalArea[];
};

/** Field is the full play surface; two-player layouts split it in half, P2 on top, rotated 180 degrees. */
export function makeLayout(w: number, h: number, solo: boolean): QtLayout {
  const W = Math.max(1, w);
  const H = Math.max(1, h);
  if (solo) {
    return { w: W, h: H, solo, mid: H / 2, areas: [{ w: W, h: H, play: { x: 12, y: SOLO_HUD, w: Math.max(1, W - 24), h: Math.max(1, H - SOLO_HUD - 28) } }] };
  }
  const half = H / 2;
  const top = MID_BAND / 2 + 8;
  const a: LocalArea = { w: W, h: half, play: { x: 12, y: top, w: Math.max(1, W - 24), h: Math.max(1, half - top - CHIP_STRIP) } };
  return { w: W, h: H, solo, mid: half, areas: [a, a] };
}

export const areaFor = (layout: QtLayout, owner: Owner): LocalArea => layout.areas[owner] ?? layout.areas[0];

/** Which player owns a touch that starts at field point (x, y), or null when it belongs to nobody (computer's pad). */
export function ownerAt(layout: QtLayout, y: number, opponent: OpponentKind): Owner | null {
  if (layout.solo) return 0;
  const o: Owner = y >= layout.mid ? 0 : 1;
  if (o === 1 && opponent !== 'human') return null;
  return o;
}

/** Field point to the owner's upright local coordinates (P2's half is rotated 180 degrees). */
export function toLocal(layout: QtLayout, owner: Owner, x: number, y: number): { x: number; y: number } {
  if (layout.solo) return { x, y };
  return owner === 0 ? { x, y: y - layout.mid } : { x: layout.w - x, y: layout.mid - y };
}

/** Local point back to field coordinates, for drawing and tests. */
export function toField(layout: QtLayout, owner: Owner, x: number, y: number): { x: number; y: number } {
  if (layout.solo) return { x, y };
  return owner === 0 ? { x, y: y + layout.mid } : { x: layout.w - x, y: layout.mid - y };
}
