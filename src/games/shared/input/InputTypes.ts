import type { PlayerId } from '../core/GameTypes';

/** Rectangle in normalized surface coordinates (0..1), so zones are independent of device size. */
export type NormRect = { x: number; y: number; width: number; height: number };
export type PxRect = NormRect;

export type ZoneKind = 'joystick' | 'drag' | 'button' | 'hold' | 'tap' | 'area';

export type ControlZone = {
  id: string;
  player: PlayerId;
  kind: ZoneKind;
  rect: NormRect;
  /** Button / hold id reported to the game. Defaults to the zone id. */
  buttonId?: string;
  /** Higher wins when zones overlap. */
  priority?: number;
  /** Fingers this zone accepts at once. Joystick/drag default to 1; buttons are unlimited. */
  maxPointers?: number;
  /** Joystick: radius in px at which output reaches 1. */
  maxRange?: number;
  /** Joystick: fraction (0..1) of range ignored near the centre. */
  deadZone?: number;
  /** Multiplier applied to joystick output (clamped to 1). */
  sensitivity?: number;
  /** Joystick: origin follows the first touch (floating) instead of the zone centre. */
  floating?: boolean;
  tapMaxMs?: number;
  holdMs?: number;
  swipeMinDist?: number;
};

export type Pointer = {
  id: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  startTime: number;
  lastTime: number;
  zoneId: string | null;
  player: PlayerId | null;
  moved: boolean;
};

export type PlayerInputState = {
  axisX: number;
  axisY: number;
  dragging: boolean;
  dragX: number;
  dragY: number;
  pointers: number;
};

export const TAP_SLOP_PX = 12;
export const DEFAULT_TAP_MS = 280;
export const DEFAULT_HOLD_MS = 350;
export const DEFAULT_SWIPE_DIST = 48;
export const MAX_POINTERS = 10;
