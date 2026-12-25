import type { PlayerId } from '../shared/core/GameTypes';
import { percent } from '../shared/sports/AccuracyStatistics';
import type { LaneStats } from './BasketballTypes';

export const createLaneStats = (): LaneStats => ({ shots: 0, baskets: 0, misses: 0, clean: 0, bank: 0, three: 0, bestCombo: 0, longestStreak: 0, points: 0 });

export function basketballStatsRecord(stats: Record<PlayerId, LaneStats>, seconds: number): Record<string, number> {
  const out: Record<string, number> = { duration: Math.round(seconds) };
  for (const p of ['p1', 'p2'] as const) {
    const s = stats[p];
    out[`${p}Shots`] = s.shots; out[`${p}Baskets`] = s.baskets; out[`${p}Misses`] = s.misses; out[`${p}Accuracy`] = percent(s.baskets, s.shots);
    out[`${p}Clean`] = s.clean; out[`${p}Bank`] = s.bank; out[`${p}Three`] = s.three; out[`${p}BestCombo`] = s.bestCombo; out[`${p}Streak`] = s.longestStreak; out[`${p}Points`] = s.points;
  }
  return out;
}
