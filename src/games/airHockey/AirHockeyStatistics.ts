import type { PlayerId } from '../shared/core/GameTypes';

/** Match-long counters. Definitions are documented in games/registry/gameStats.ts. */
export type AirHockeyStatistics = {
  p1Goals: number; p2Goals: number;
  p1Shots: number; p2Shots: number;
  p1Saves: number; p2Saves: number;
  maxSpeed: number;
};

export const createStatistics = (): AirHockeyStatistics => ({ p1Goals: 0, p2Goals: 0, p1Shots: 0, p2Shots: 0, p1Saves: 0, p2Saves: 0, maxSpeed: 0 });

export const recordGoal = (s: AirHockeyStatistics, p: PlayerId): void => { if (p === 'p1') s.p1Goals++; else s.p2Goals++; };
export const recordShot = (s: AirHockeyStatistics, p: PlayerId): void => { if (p === 'p1') s.p1Shots++; else s.p2Shots++; };
export const recordSave = (s: AirHockeyStatistics, p: PlayerId): void => { if (p === 'p1') s.p1Saves++; else s.p2Saves++; };
export function recordSpeed(s: AirHockeyStatistics, speed: number): void { if (Number.isFinite(speed) && speed > s.maxSpeed) s.maxSpeed = speed; }

export const statisticsToRecord = (s: AirHockeyStatistics): Record<string, number> => ({
  p1Goals: s.p1Goals, p2Goals: s.p2Goals, p1Shots: s.p1Shots, p2Shots: s.p2Shots, p1Saves: s.p1Saves, p2Saves: s.p2Saves, maxSpeed: Math.round(s.maxSpeed),
});

/** Speed (units/s) the puck needs, heading toward a goal, for a striker hit to count as a shot or a save. */
export const SHOT_MIN_SPEED = 180;
