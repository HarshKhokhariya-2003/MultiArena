import type { SeededRandom } from '../shared/ai/SeededRandom';
import { FIELD_CX, FIELD_CY } from './SnakeBattleArenas';
import { findSpot } from './SnakeBattleFood';
import { POWER_KINDS, SNAKE, type PowerKind } from './SnakeBattleConfig';
import type { PowerItem as PowerEntry, SnakeState, SnakeUnit } from './SnakeBattleTypes';
import type { PlayerId } from '../shared/core/GameTypes';

type Rng = Pick<SeededRandom, 'next' | 'range' | 'int'>;
const spot = { x: 0, y: 0 };

export const POWER_LABEL: Record<PowerKind, string> = { speed: 'Speed', shield: 'Shield', magnet: 'Magnet', double: '2x Score', slow: 'Slow Field' };
export const POWER_COLOR: Record<PowerKind, string> = { speed: '#FFD23F', shield: '#5BC8FF', magnet: '#FF5CA8', double: '#7CFF6B', slow: '#B28CFF' };

export const activePowers = (s: SnakeState): number => s.powers.reduce((n, p) => n + (p.active ? 1 : 0), 0);

function put(s: SnakeState, kind: PowerKind, x: number, y: number): void {
  let item = s.powers.find(p => !p.active);
  if (!item) { item = { id: 0, kind, x: 0, y: 0, age: 0, active: false } as PowerEntry; s.powers.push(item); }
  item.id = s.nextId++; item.kind = kind; item.x = x; item.y = y; item.age = 0; item.active = true;
}

/**
 * Power-ups appear in mirrored pairs (the second is the first rotated half a turn about the arena centre), so both
 * players always have an equally placed one to reach. A new pair appears only when none are left, and never more than two exist.
 */
export function updatePowerSpawns(s: SnakeState, dt: number, rng: Rng): void {
  if (!s.settings.powerUps) return;
  for (const p of s.powers) if (p.active) p.age += dt;
  if (activePowers(s) > 0) return;
  s.powerTimer -= dt;
  if (s.powerTimer > 0) return;
  s.powerTimer = rng.range(SNAKE.power.intervalMin, SNAKE.power.intervalMax);
  if (!findSpot(s, rng, spot)) return;
  const kind = POWER_KINDS[rng.int(0, POWER_KINDS.length)];
  put(s, kind, spot.x, spot.y);
  put(s, kind, 2 * FIELD_CX - spot.x, 2 * FIELD_CY - spot.y);
}

/** Apply a collected power-up. Re-collecting refreshes the timer; nothing stacks beyond one instance. */
export function applyPower(s: SnakeState, u: SnakeUnit, kind: PowerKind): void {
  const d = SNAKE.power.duration;
  switch (kind) {
    case 'speed': u.effects.speed = d.speed; break;
    case 'double': u.effects.double = d.double; break;
    case 'magnet': u.effects.magnet = d.magnet; break;
    case 'shield': u.effects.shield = SNAKE.power.shieldMax; break;
    case 'slow': s.field.x = u.x; s.field.y = u.y; s.field.r = SNAKE.power.slowRadius; s.field.t = d.slow; s.field.owner = u.id; s.field.active = true; break;
  }
}

export function updateEffects(s: SnakeState, u: SnakeUnit, dt: number): void {
  const e = u.effects;
  e.speed = Math.max(0, e.speed - dt);
  e.double = Math.max(0, e.double - dt);
  e.magnet = Math.max(0, e.magnet - dt);
  e.shield = Math.max(0, e.shield - dt);
  u.grace = Math.max(0, u.grace - dt);
  if (s.field.active) { s.field.t -= dt; if (s.field.t <= 0) s.field.active = false; }
}

/** The slow field slows only the snake that did not collect it, and only to a fixed fraction, only while inside it and only for its short life. */
export function slowFactorFor(s: SnakeState, u: SnakeUnit): number {
  const f = s.field;
  if (!f.active || f.owner === u.id) return 1;
  return Math.hypot(u.x - f.x, u.y - f.y) < f.r ? SNAKE.power.slowFactor : 1;
}

export const opponentOf = (id: PlayerId): PlayerId => (id === 'p1' ? 'p2' : 'p1');
