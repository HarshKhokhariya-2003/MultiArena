import type { RacingStats } from './RacingCarsTypes';

export const createRacingStats = (): RacingStats => ({
  lapTimes: [[], []], collisions: [0, 0], maxSpeed: [0, 0], distance: [0, 0], time: [0, 0], nitro: [0, 0], record: [false, false], positions: [0, 0], roundsRaced: 0,
});

const avg = (d: number, t: number): number => (t > 0.5 ? d / t : 0);

/** Flat record of the numbers declared in gameStats.ts. Speeds are in km/h-style units, times in seconds. */
export function racingStatsToRecord(s: RacingStats, kmh: number): Record<string, number> {
  const best = (i: 0 | 1): number => (s.lapTimes[i].length ? Math.min(...s.lapTimes[i]) : 0);
  return {
    p1Position: s.positions[0], p2Position: s.positions[1],
    p1Time: Math.round(s.time[0] * 100) / 100, p2Time: Math.round(s.time[1] * 100) / 100,
    p1BestLap: Math.round(best(0) * 100) / 100, p2BestLap: Math.round(best(1) * 100) / 100,
    p1AvgSpeed: Math.round(avg(s.distance[0], s.time[0]) * kmh), p2AvgSpeed: Math.round(avg(s.distance[1], s.time[1]) * kmh),
    p1MaxSpeed: Math.round(s.maxSpeed[0] * kmh), p2MaxSpeed: Math.round(s.maxSpeed[1] * kmh),
    p1Laps: s.lapTimes[0].length, p2Laps: s.lapTimes[1].length,
    p1Nitro: Math.round(s.nitro[0] * 10) / 10, p2Nitro: Math.round(s.nitro[1] * 10) / 10,
    p1Collisions: s.collisions[0], p2Collisions: s.collisions[1],
    p1Record: s.record[0] ? 1 : 0, p2Record: s.record[1] ? 1 : 0,
  };
}
