import type { PlayerId } from '../shared/core/GameTypes';

export type SumoStatistics = {
  p1Charges: number; p2Charges: number;
  p1Guards: number; p2Guards: number;
  p1RingOuts: number; p2RingOuts: number;
  p1Stamina: number; p2Stamina: number;
};
export const createStatistics = (): SumoStatistics => ({ p1Charges: 0, p2Charges: 0, p1Guards: 0, p2Guards: 0, p1RingOuts: 0, p2RingOuts: 0, p1Stamina: 0, p2Stamina: 0 });
export const recordCharge = (s: SumoStatistics, p: PlayerId): void => { if (p === 'p1') s.p1Charges++; else s.p2Charges++; };
export const recordGuard = (s: SumoStatistics, p: PlayerId): void => { if (p === 'p1') s.p1Guards++; else s.p2Guards++; };
export const recordRingOut = (s: SumoStatistics, winner: PlayerId): void => { if (winner === 'p1') s.p1RingOuts++; else s.p2RingOuts++; };
/** `p1Stamina`/`p2Stamina` are the totals each player spent, summed across rounds. */
export const statisticsToRecord = (s: SumoStatistics): Record<string, number> => ({ ...s, p1Stamina: Math.round(s.p1Stamina), p2Stamina: Math.round(s.p2Stamina) });
