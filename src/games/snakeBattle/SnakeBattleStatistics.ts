import type { PlayerId } from '../shared/core/GameTypes';
import type { SnakeStats } from './SnakeBattleTypes';

export const createSnakeStats = (): SnakeStats => ({ food: [0, 0], maxLength: [0, 0], powerUps: [0, 0], boostSeconds: [0, 0], survival: [0, 0], eliminations: [0, 0], roundStart: 0 });
const idx = (p: PlayerId): 0 | 1 => (p === 'p1' ? 0 : 1);
export const addFood = (s: SnakeStats, p: PlayerId): void => { s.food[idx(p)]++; };
export const addPower = (s: SnakeStats, p: PlayerId): void => { s.powerUps[idx(p)]++; };
export const noteLength = (s: SnakeStats, p: PlayerId, segs: number): void => { s.maxLength[idx(p)] = Math.max(s.maxLength[idx(p)], segs); };
export const addBoost = (s: SnakeStats, p: PlayerId, dt: number): void => { s.boostSeconds[idx(p)] += dt; };
export const addSurvival = (s: SnakeStats, p: PlayerId, dt: number): void => { s.survival[idx(p)] += dt; };

/** Flat record in the units declared in gameStats.ts (seconds are rounded to whole seconds for display). */
export function snakeStatsToRecord(s: SnakeStats): Record<string, number> {
  return {
    p1Food: s.food[0], p2Food: s.food[1], p1MaxLength: s.maxLength[0], p2MaxLength: s.maxLength[1],
    p1PowerUps: s.powerUps[0], p2PowerUps: s.powerUps[1],
    p1Boost: Math.round(s.boostSeconds[0]), p2Boost: Math.round(s.boostSeconds[1]),
    p1Survival: Math.round(s.survival[0]), p2Survival: Math.round(s.survival[1]),
  };
}
