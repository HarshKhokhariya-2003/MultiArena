import type { SeededRandom } from '../shared/ai/SeededRandom';
import { FIELD } from './SnakeBattleArenas';
import { isOccupied, segmentBlocked } from './SnakeBattleCollision';
import { SNAKE, type FoodKind } from './SnakeBattleConfig';
import type { FoodItem, SnakeState, SnakeUnit } from './SnakeBattleTypes';

type Rng = Pick<SeededRandom, 'next' | 'range'>;
const KINDS: readonly FoodKind[] = ['normal', 'golden', 'energy', 'crystal'];

export const activeFood = (s: SnakeState): number => { let n = 0; for (const f of s.food) if (f.active) n++; return n; };

function pickKind(rng: Rng): FoodKind {
  const w = SNAKE.food.weights;
  let total = 0;
  for (const k of KINDS) total += w[k];
  let roll = rng.next() * total;
  for (const k of KINDS) { roll -= w[k]; if (roll <= 0) return k; }
  return 'normal';
}

function validSpot(s: SnakeState, x: number, y: number): boolean {
  const m = SNAKE.food.margin;
  if (x < FIELD.left + m || x > FIELD.right - m || y < FIELD.top + m || y > FIELD.bottom - m) return false;
  if (isOccupied(s, x, y, 16)) return false;
  for (const f of s.food) if (f.active && Math.hypot(f.x - x, f.y - y) < 14) return false;
  for (const p of s.powers) if (p.active && Math.hypot(p.x - x, p.y - y) < 18) return false;
  return true;
}

/**
 * A random point that is inside the arena, clear of walls, obstacles, snake bodies and other items. Tries a bounded
 * number of random points, then scans a fixed lattice; returns null when the arena is genuinely full.
 */
export function findSpot(s: SnakeState, rng: Rng, out: { x: number; y: number }): boolean {
  const m = SNAKE.food.margin;
  for (let i = 0; i < SNAKE.food.attempts; i++) {
    const x = rng.range(FIELD.left + m, FIELD.right - m);
    const y = rng.range(FIELD.top + m, FIELD.bottom - m);
    if (validSpot(s, x, y)) { out.x = x; out.y = y; return true; }
  }
  const off = rng.next() * 20;
  for (let y = FIELD.top + m + off % 10; y < FIELD.bottom - m; y += 20) {
    for (let x = FIELD.left + m + off % 10; x < FIELD.right - m; x += 20) {
      if (validSpot(s, x, y)) { out.x = x; out.y = y; return true; }
    }
  }
  return false;
}

const spot = { x: 0, y: 0 };

export function spawnFood(s: SnakeState, rng: Rng, kind: FoodKind = pickKind(rng)): FoodItem | null {
  if (!findSpot(s, rng, spot)) return null;
  const life = SNAKE.food.lifetime[kind];
  let item = s.food.find(f => !f.active);
  if (!item) { item = { id: 0, kind, x: 0, y: 0, age: 0, life: 0, born: 0, active: false }; s.food.push(item); }
  item.id = s.nextId++; item.kind = kind; item.x = spot.x; item.y = spot.y; item.age = 0; item.life = life; item.born = 0; item.active = true;
  return item;
}

/** Spawn timer, expiry of timed fruit, spawn animation clock. */
export function updateFood(s: SnakeState, dt: number, rng: Rng): void {
  s.foodTimer -= dt;
  if (s.foodTimer <= 0) {
    s.foodTimer = SNAKE.food.interval;
    if (activeFood(s) < SNAKE.food.max) spawnFood(s, rng);
  }
  for (const f of s.food) {
    if (!f.active) continue;
    f.age += dt;
    f.born = Math.min(1, f.born + dt * 4);
    if (f.life > 0 && f.age >= f.life) f.active = false;
  }
}

/** Food Magnet: pulls nearby food toward the head, never through an obstacle. */
export function applyMagnet(s: SnakeState, u: SnakeUnit, dt: number): void {
  if (u.effects.magnet <= 0) return;
  for (const f of s.food) {
    if (!f.active) continue;
    const dx = u.x - f.x;
    const dy = u.y - f.y;
    const d = Math.hypot(dx, dy);
    if (d > SNAKE.power.magnetRadius || d < 1 || segmentBlocked(s, f.x, f.y, u.x, u.y)) continue;
    const step = Math.min(d, SNAKE.power.magnetPull * dt);
    f.x += (dx / d) * step;
    f.y += (dy / d) * step;
  }
}
