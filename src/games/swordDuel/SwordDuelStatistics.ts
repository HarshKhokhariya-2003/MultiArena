import type { PlayerId } from '../shared/core/GameTypes';

export type SwordStatistics = {
  p1Hits: number; p2Hits: number; p1Blocks: number; p2Blocks: number; p1Dodges: number; p2Dodges: number;
  p1Damage: number; p2Damage: number; p1Health: number; p2Health: number;
};
export const createStatistics = (): SwordStatistics => ({ p1Hits: 0, p2Hits: 0, p1Blocks: 0, p2Blocks: 0, p1Dodges: 0, p2Dodges: 0, p1Damage: 0, p2Damage: 0, p1Health: 100, p2Health: 100 });
export type CountKey = 'Hits' | 'Blocks' | 'Dodges';
export const bump = (s: SwordStatistics, p: PlayerId, key: CountKey): void => { s[`${p}${key}` as const]++; };
export const addDamage = (s: SwordStatistics, p: PlayerId, n: number): void => { s[`${p}Damage` as const] += n; };
export const statisticsToRecord = (s: SwordStatistics): Record<string, number> => ({
  ...s, p1Damage: Math.round(s.p1Damage), p2Damage: Math.round(s.p2Damage), p1Health: Math.round(s.p1Health), p2Health: Math.round(s.p2Health),
});
