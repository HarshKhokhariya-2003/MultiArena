import type { PlayerId } from '../shared/core/GameTypes';
import type { PenaltyMode } from './PenaltyShootoutConfig';

export type Decision = { done: false; sudden: boolean } | { done: true; winner: PlayerId | 'draw'; reason: string; sudden: boolean };

export type RuleInput = {
  mode: PenaltyMode;
  attempts: number;
  taken: Readonly<Record<PlayerId, number>>;
  score: Readonly<Record<PlayerId, number>>;
  /** Extra pairs allowed in a Target Challenge tie before it is called a draw. */
  suddenCap?: number;
};

const other = (p: PlayerId): PlayerId => (p === 'p1' ? 'p2' : 'p1');

/**
 * Decide whether the shoot-out is over after a kick. Player 1 always kicks first, so after kick k the counts are either level or
 * player 1 is one ahead.
 *  - Normal play: the match ends as soon as one side can no longer be caught (the other cannot equal it with the kicks it has left).
 *  - After all regular kicks, a tie goes to sudden death: pairs of kicks until one side leads after both have kicked.
 */
export function decideShootout(r: RuleInput): Decision {
  const { attempts: n, taken, score } = r;
  const regularDone = taken.p1 >= n && taken.p2 >= n;
  if (!regularDone) {
    const per = r.mode === 'target' ? 3 : 1;
    for (const p of ['p1', 'p2'] as const) {
      const rest = n - taken[other(p)];
      if (score[p] > score[other(p)] + Math.max(0, rest) * per) return { done: true, winner: p, reason: 'decided', sudden: false };
    }
    return { done: false, sudden: false };
  }
  if (score.p1 !== score.p2 && taken.p1 === taken.p2 && taken.p1 === n) return { done: true, winner: score.p1 > score.p2 ? 'p1' : 'p2', reason: 'score', sudden: false };
  // Sudden death: decide after each completed pair beyond the regular kicks.
  if (taken.p1 === taken.p2) {
    if (score.p1 !== score.p2) return { done: true, winner: score.p1 > score.p2 ? 'p1' : 'p2', reason: taken.p1 > n ? 'suddenDeath' : 'score', sudden: taken.p1 > n };
    if (taken.p1 - n >= (r.suddenCap ?? (r.mode === 'target' ? 3 : 12))) return { done: true, winner: 'draw', reason: 'draw', sudden: true };
  }
  return { done: false, sudden: true };
}

/** Which player kicks next: player 1, then player 2, alternating. */
export const shooterForKick = (kick: number): PlayerId => (kick % 2 === 0 ? 'p1' : 'p2');
