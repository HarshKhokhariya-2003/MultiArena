import type { PlayerId } from '../shared/core/GameTypes';
import { percent } from '../shared/sports/AccuracyStatistics';
import type { PlayerPenaltyStats, ShotOutcome } from './PenaltyShootoutTypes';

export const createPlayerStats = (): PlayerPenaltyStats => ({ shots: 0, goals: 0, misses: 0, saves: 0, postHits: 0, curved: 0, streak: 0, bestStreak: 0, faced: 0, points: 0 });

/** Update both players' numbers for one finished kick. Called exactly once per kick (the engine guards it with the shot's `resolved` flag). */
export function recordShot(stats: Record<PlayerId, PlayerPenaltyStats>, shooter: PlayerId, keeper: PlayerId, outcome: ShotOutcome, curved: boolean, postHit: boolean, points: number, keeperActive: boolean): void {
  const a = stats[shooter];
  a.shots++;
  if (curved) a.curved++;
  if (postHit) a.postHits++;
  if (keeperActive) stats[keeper].faced++;
  if (outcome === 'goal' || outcome === 'target') { a.goals++; a.points += points; a.streak++; if (a.streak > a.bestStreak) a.bestStreak = a.streak; }
  else {
    a.streak = 0;
    if (outcome === 'save') stats[keeper].saves++; else a.misses++;
  }
}

export function penaltyStatsRecord(stats: Record<PlayerId, PlayerPenaltyStats>, seconds: number): Record<string, number> {
  const out: Record<string, number> = { duration: Math.round(seconds) };
  for (const p of ['p1', 'p2'] as const) {
    const s = stats[p]; const o = stats[p === 'p1' ? 'p2' : 'p1'];
    out[`${p}Shots`] = s.shots; out[`${p}Goals`] = s.goals; out[`${p}Misses`] = s.misses; out[`${p}Saves`] = s.saves;
    out[`${p}Accuracy`] = percent(s.goals, s.shots);
    out[`${p}SavePct`] = percent(s.saves, s.faced);
    out[`${p}PostHits`] = s.postHits; out[`${p}Curved`] = s.curved; out[`${p}Streak`] = s.bestStreak;
    void o;
  }
  return out;
}
