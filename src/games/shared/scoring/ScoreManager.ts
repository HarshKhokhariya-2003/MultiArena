import type { PlayerId } from '../core/GameTypes';
import { evaluateMatch, type MatchFormat, type MatchState, type RoundRecord } from './RoundManager';

export type ScoreResult = { ok: true; score: number } | { ok: false; reason: 'duplicate' | 'closed' | 'invalid' };

const index = (p: PlayerId): 0 | 1 => (p === 'p1' ? 0 : 1);

/**
 * Points for the current round plus the history of finished rounds. Every score event may carry an id; an id is
 * accepted exactly once, so a collision that fires twice cannot score twice.
 */
export class ScoreManager {
  private scores: [number, number] = [0, 0];
  private seen = new Set<string>();
  private history: RoundRecord[] = [];
  private open = true;
  private roundElapsed = 0;
  private matchElapsed = 0;

  constructor(readonly format: MatchFormat = { bestOf: 1, suddenDeath: false }) {}

  get current(): readonly [number, number] { return this.scores; }
  get rounds(): readonly RoundRecord[] { return this.history; }
  get roundNumber(): number { return this.history.length + 1; }
  get duration(): number { return this.matchElapsed; }
  get isOpen(): boolean { return this.open; }
  get match(): MatchState { return evaluateMatch(this.history, this.format); }

  addTime(dt: number): void {
    if (!this.open) return;
    this.roundElapsed += dt;
    this.matchElapsed += dt;
  }

  /** Add points. Rejects invalid amounts, duplicate event ids and scoring after the round has closed. */
  add(player: PlayerId, points = 1, eventId?: string): ScoreResult {
    if (!this.open) return { ok: false, reason: 'closed' };
    if (!Number.isFinite(points) || points === 0) return { ok: false, reason: 'invalid' };
    if (eventId !== undefined) {
      if (this.seen.has(eventId)) return { ok: false, reason: 'duplicate' };
      this.seen.add(eventId);
    }
    const i = index(player);
    this.scores[i] = Math.max(0, this.scores[i] + points);
    return { ok: true, score: this.scores[i] };
  }

  /** Close the current round. Returns the record, or null if it was already closed. */
  endRound(winner: PlayerId | 'draw'): RoundRecord | null {
    if (!this.open) return null;
    this.open = false;
    const record: RoundRecord = { round: this.roundNumber, winner, scores: [this.scores[0], this.scores[1]], durationSec: this.roundElapsed };
    this.history.push(record);
    return record;
  }

  /** Start the next round: scores reset, history kept. */
  nextRound(): void {
    this.scores = [0, 0];
    this.seen.clear();
    this.roundElapsed = 0;
    this.open = true;
  }

  /** Forget everything (restart match). */
  reset(): void {
    this.history = [];
    this.matchElapsed = 0;
    this.nextRound();
  }

  /** Leader of the current round, or 'draw' when level. */
  leader(): PlayerId | 'draw' {
    return this.scores[0] === this.scores[1] ? 'draw' : this.scores[0] > this.scores[1] ? 'p1' : 'p2';
  }
}
