import type { PlayerId } from '../shared/core/GameTypes';

/** Definitions are in games/registry/gameStats.ts. Each gameplay event is recorded exactly once, at the place it is decided. */
export type SpinnerStatistics = {
  collisions: number;
  p1Boosts: number; p2Boosts: number;
  p1RingOuts: number; p2RingOuts: number;
  /** Spin energy each player had left when the last round ended. */
  p1Energy: number; p2Energy: number;
};

export const createStatistics = (): SpinnerStatistics => ({ collisions: 0, p1Boosts: 0, p2Boosts: 0, p1RingOuts: 0, p2RingOuts: 0, p1Energy: 0, p2Energy: 0 });
export const recordBoost = (s: SpinnerStatistics, p: PlayerId): void => { if (p === 'p1') s.p1Boosts++; else s.p2Boosts++; };
export const recordRingOut = (s: SpinnerStatistics, winner: PlayerId): void => { if (winner === 'p1') s.p1RingOuts++; else s.p2RingOuts++; };
export const statisticsToRecord = (s: SpinnerStatistics): Record<string, number> => ({
  collisions: s.collisions, p1Boosts: s.p1Boosts, p2Boosts: s.p2Boosts, p1RingOuts: s.p1RingOuts, p2RingOuts: s.p2RingOuts,
  p1Energy: Math.round(s.p1Energy), p2Energy: Math.round(s.p2Energy),
});
