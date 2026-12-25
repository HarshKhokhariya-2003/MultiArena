import type { PlayerId } from '../core/GameTypes';

export type AttemptRecord = { player: PlayerId; success: boolean; points: number };

/**
 * Tracks attempts for a two-player shoot-out: who has shot how many times, how many succeeded, and the running score.
 * Pure bookkeeping, shared by Penalty Shootout and the basketball turn modes.
 */
export class AttemptManager {
  readonly taken: Record<PlayerId, number> = { p1: 0, p2: 0 };
  readonly made: Record<PlayerId, number> = { p1: 0, p2: 0 };
  readonly points: Record<PlayerId, number> = { p1: 0, p2: 0 };
  readonly history: AttemptRecord[] = [];

  constructor(public perPlayer: number) {}

  record(player: PlayerId, success: boolean, points = success ? 1 : 0): void {
    this.taken[player]++;
    if (success) this.made[player]++;
    this.points[player] += points;
    this.history.push({ player, success, points });
  }

  remaining(player: PlayerId): number { return Math.max(0, this.perPlayer - this.taken[player]); }
  get complete(): boolean { return this.taken.p1 >= this.perPlayer && this.taken.p2 >= this.perPlayer; }
  /** Both players have taken the same number of attempts. */
  get balanced(): boolean { return this.taken.p1 === this.taken.p2; }
  reset(perPlayer = this.perPlayer): void {
    this.perPlayer = perPlayer;
    this.taken.p1 = this.taken.p2 = this.made.p1 = this.made.p2 = this.points.p1 = this.points.p2 = 0;
    this.history.length = 0;
  }
}
