import type { PlayerId } from '../core/GameTypes';

export type MatchFormat = {
  /** 1 = a single round, otherwise best of N (3, 5, 7...). */
  bestOf: number;
  /** When all rounds are played and the score is level, keep playing until someone leads. */
  suddenDeath: boolean;
};

export type RoundRecord = {
  round: number;
  winner: PlayerId | 'draw';
  scores: readonly [number, number];
  durationSec: number;
};

export const roundsToWin = (bestOf: number): number => Math.floor(bestOf / 2) + 1;

export type MatchState = { winner: PlayerId | 'draw' | null; roundsWon: readonly [number, number]; roundsPlayed: number };

/** Decide whether the match is over from the rounds recorded so far. */
export function evaluateMatch(history: readonly RoundRecord[], format: MatchFormat): MatchState {
  const won: [number, number] = [0, 0];
  for (const r of history) {
    if (r.winner === 'p1') won[0]++;
    else if (r.winner === 'p2') won[1]++;
  }
  const need = roundsToWin(format.bestOf);
  if (won[0] >= need) return { winner: 'p1', roundsWon: won, roundsPlayed: history.length };
  if (won[1] >= need) return { winner: 'p2', roundsWon: won, roundsPlayed: history.length };
  if (history.length >= format.bestOf) {
    if (won[0] !== won[1]) return { winner: won[0] > won[1] ? 'p1' : 'p2', roundsWon: won, roundsPlayed: history.length };
    if (!format.suddenDeath) return { winner: 'draw', roundsWon: won, roundsPlayed: history.length };
  }
  return { winner: null, roundsWon: won, roundsPlayed: history.length };
}
