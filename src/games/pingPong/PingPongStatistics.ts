import type { PlayerId } from '../shared/core/GameTypes';

/** Counters accumulated over the whole match (not reset between rounds). See games/registry/gameStats.ts for definitions. */
export type PingPongStatistics = {
  /** Points completed. Every point is one rally, even if it ended without a return. */
  rallies: number;
  longestRally: number;
  p1Returns: number;
  p2Returns: number;
  maxSpeed: number;
};

export const createStatistics = (): PingPongStatistics => ({ rallies: 0, longestRally: 0, p1Returns: 0, p2Returns: 0, maxSpeed: 0 });

export function recordReturn(s: PingPongStatistics, player: PlayerId): void {
  if (player === 'p1') s.p1Returns++;
  else s.p2Returns++;
}

/** Call exactly once per point, when the point ends. `rallyHits` is the number of paddle hits in that point. */
export function recordPointEnd(s: PingPongStatistics, rallyHits: number): void {
  s.rallies++;
  if (rallyHits > s.longestRally) s.longestRally = rallyHits;
}

export function recordSpeed(s: PingPongStatistics, speed: number): void {
  if (Number.isFinite(speed) && speed > s.maxSpeed) s.maxSpeed = speed;
}

export const statisticsToRecord = (s: PingPongStatistics): Record<string, number> => ({
  rallies: s.rallies, longestRally: s.longestRally, p1Returns: s.p1Returns, p2Returns: s.p2Returns, maxSpeed: Math.round(s.maxSpeed),
});
