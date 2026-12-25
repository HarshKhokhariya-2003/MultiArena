import { SeededRandom } from '../shared/ai/SeededRandom';
import { makeBall, overlaps } from './PoolPhysics';
import { FOOT_X, HEAD_X, TABLE, type BallBody, type PoolRuleset } from './PoolTypes';

const { R, W } = TABLE;
const ROW = R * Math.sqrt(3) + 0.06;   // row spacing: touching balls plus a hair so nothing starts overlapping
const COL = R + 0.03;

export const isSolid = (id: number): boolean => id >= 1 && id <= 7;
export const isStripe = (id: number): boolean => id >= 9 && id <= 15;

function shuffle<T>(arr: T[], rng: SeededRandom): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** 8-ball triangle: 8 in the centre of the third row, one solid and one stripe on the back corners. */
export function rackEight(rng: SeededRandom): BallBody[] {
  const solids = shuffle([1, 2, 3, 4, 5, 6, 7], rng);
  const stripes = shuffle([9, 10, 11, 12, 13, 14, 15], rng);
  const cornerSolid = rng.next() < 0.5;
  const left = cornerSolid ? solids.pop()! : stripes.pop()!;
  const right = cornerSolid ? stripes.pop()! : solids.pop()!;
  const rest = shuffle([...solids, ...stripes], rng);
  const layout: number[][] = [[0], [0, 0], [0, 8, 0], [0, 0, 0, 0], [left, 0, 0, 0, right]];
  let k = 0;
  const balls: BallBody[] = [makeBall(0, HEAD_X, W / 2)];
  layout.forEach((row, r) => row.forEach((id, c) => {
    const ball = id !== 0 ? id : rest[k++];
    balls.push(makeBall(ball, FOOT_X + r * ROW, W / 2 + (c - (row.length - 1) / 2) * 2 * COL));
  }));
  return balls.sort((a, b) => a.id - b.id);
}

/** 9-ball diamond: 1 at the apex, 9 in the centre, the rest random. */
export function rackNine(rng: SeededRandom): BallBody[] {
  const rest = shuffle([2, 3, 4, 5, 6, 7, 8], rng);
  const layout: number[][] = [[1], [0, 0], [0, 9, 0], [0, 0], [0]];
  let k = 0;
  const balls: BallBody[] = [makeBall(0, HEAD_X, W / 2)];
  layout.forEach((row, r) => row.forEach((id, c) => {
    const ball = id !== 0 ? id : rest[k++];
    balls.push(makeBall(ball, FOOT_X + r * ROW, W / 2 + (c - (row.length - 1) / 2) * 2 * COL));
  }));
  return balls.sort((a, b) => a.id - b.id);
}

export const rack = (ruleset: PoolRuleset, rng: SeededRandom): BallBody[] => (ruleset === 'eight' ? rackEight(rng) : rackNine(rng));

/** Put a ball back on the foot spot, or as close behind it (toward the foot rail) as is free. */
export function spot(balls: BallBody[], id: number): void {
  const b = balls[id];
  for (let i = 0; i < 60; i++) {
    const x = FOOT_X + i * 2;
    if (x > TABLE.L - R) break;
    if (!overlaps(balls, x, W / 2, id, 0.5)) { b.status = 'live'; b.pocket = -1; b.x = x; b.y = W / 2; b.vx = b.vy = b.wx = b.wy = b.wz = 0; return; }
  }
  // fall back: search in front of the spot
  for (let i = 1; i < 120; i++) {
    const x = FOOT_X - i * 2;
    if (!overlaps(balls, x, W / 2, id, 0.5)) { b.status = 'live'; b.pocket = -1; b.x = x; b.y = W / 2; b.vx = b.vy = b.wx = b.wy = b.wz = 0; return; }
  }
}
