import { FIELD } from './SnakeBattleArenas';
import { SNAKE } from './SnakeBattleConfig';
import type { PlayerId } from '../shared/core/GameTypes';
import type { SnakeState, SnakeUnit } from './SnakeBattleTypes';

export type HitKind = 'wall' | 'obstacle' | 'body' | 'self';

const OWNER_P1 = 1;
const OWNER_P2 = 2;
/** Tag = owner * 1000 + segment index. */
export const ownerOf = (tag: number): PlayerId => (Math.floor(tag / 1000) === OWNER_P1 ? 'p1' : 'p2');
const tagFor = (id: PlayerId, index: number): number => (id === 'p1' ? OWNER_P1 : OWNER_P2) * 1000 + index;

const tmp = { x: 0, y: 0 };

/**
 * Put every body segment of both snakes into the spatial hash. Rebuilt once per simulation step: O(segments) to build,
 * then each head check only looks at the few segments in its neighbourhood instead of every segment of both snakes.
 */
export function rebuildBodyHash(s: SnakeState): void {
  s.hash.clear();
  for (const id of ['p1', 'p2'] as const) {
    const u = s.units[id];
    if (!u.alive) continue;
    const n = Math.floor(u.length / SNAKE.segGap);
    for (let i = 1; i <= n; i++) {
      if (!u.trail.sample(i * SNAKE.segGap, tmp)) break;
      s.hash.insert(tmp.x, tmp.y, tagFor(id, i));
    }
  }
}

let vSelf: PlayerId = 'p1';
let vFound: HitKind | null = null;
const visit = (tag: number): boolean => {
  const owner = ownerOf(tag);
  if (owner === vSelf && (tag % 1000) * SNAKE.segGap < SNAKE.neckLen) return false;
  vFound = owner === vSelf ? 'self' : 'body';
  return true;
};

/** Which solid thing (if any) a head of snake `id` would touch at (x, y). Walls first, then obstacles, then bodies. */
export function probeHit(s: SnakeState, id: PlayerId, x: number, y: number, ignoreSolids: boolean): HitKind | null {
  const r = SNAKE.headR;
  if (x - r < FIELD.left || x + r > FIELD.right || y - r < FIELD.top || y + r > FIELD.bottom) return 'wall';
  if (ignoreSolids) return null;
  const obstacles = s.settings.arena.obstacles;
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    const dx = x - o.x;
    const dy = y - o.y;
    const reach = o.r + r - 1;
    if (dx * dx + dy * dy < reach * reach) return 'obstacle';
  }
  vSelf = id;
  vFound = null;
  s.hash.queryCircle(x, y, SNAKE.hitDist, visit);
  return vFound;
}

/** True when any snake body, head or obstacle lies within `clear` of the point. Used to keep spawns valid. */
export function isOccupied(s: SnakeState, x: number, y: number, clear: number): boolean {
  for (const o of s.settings.arena.obstacles) if (Math.hypot(x - o.x, y - o.y) < o.r + clear) return true;
  let hit = false;
  s.hash.queryCircle(x, y, clear, () => { hit = true; return true; });
  if (hit) return true;
  for (const id of ['p1', 'p2'] as const) {
    const u = s.units[id];
    if (u.alive && Math.hypot(x - u.x, y - u.y) < clear + 6) return true;
  }
  return false;
}

/** Whether a straight line between two points is blocked by an obstacle (used by the magnet and the AI). */
export function segmentBlocked(s: SnakeState, ax: number, ay: number, bx: number, by: number): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  for (const o of s.settings.arena.obstacles) {
    const t = Math.max(0, Math.min(1, ((o.x - ax) * dx + (o.y - ay) * dy) / len2));
    const px = ax + dx * t;
    const py = ay + dy * t;
    if (Math.hypot(px - o.x, py - o.y) < o.r + 2) return true;
  }
  return false;
}

/** Two heads touching. */
export const headsTouch = (a: SnakeUnit, b: SnakeUnit): boolean => Math.hypot(a.x - b.x, a.y - b.y) < SNAKE.headR * 2;
