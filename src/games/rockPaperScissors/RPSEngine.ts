import { SeededRandom } from '../shared/ai/SeededRandom';
import { decide, type AILevel } from './RPSAI';
import { choicesFor, matchWinner, outcome, tallyHistory, type Choice, type Outcome, type RoundRecord, type Variant } from './RPSRules';

export type Phase =
  | 'choosing-p1' | 'pass' | 'choosing-p2' | 'choosing-both'
  | 'locked' | 'countdown' | 'reveal' | 'outcome' | 'match-end';

export type EngineConfig = {
  variant: Variant;
  bestOf: number;
  mode: 'ai' | 'local';
  /** Two humans: take turns on one hand-off screen, or both pick at once from opposite edges. */
  select: 'private' | 'opposing';
  level: AILevel;
  /** Selection time in ms, 0 for none. */
  timerMs: number;
  seed: number;
};

export type Player = 0 | 1;
export type Revealed = { roundId: number; p1: Choice; p2: Choice };
export type RoundResult = { roundId: number; p1: Choice; p2: Choice; outcome: Outcome; matchWinner: 'p1' | 'p2' | null; duplicate: false };
export type MatchResult = { winner: 'p1' | 'p2' | 'draw'; reason: 'rounds' | 'forfeit' };
export type TimeoutEvent = { player: Player; choice: Choice };

/** Locks live in a module-private WeakMap, so no property or getter on the engine can ever expose a pending choice. */
const secrets = new WeakMap<object, { locks: [Choice | null, Choice | null]; auto: [boolean, boolean] }>();

/**
 * The Rock Paper Scissors match state machine.
 *
 * Choices are locked privately. Nothing on the engine reveals a lock before both players have locked and `reveal()` is
 * called. The completed-round history is the single source of truth: scores, streaks and the round number are derived
 * from it, so a save is just that history. In AI mode the computer's choice is decided at the start of each round from
 * the completed history alone (see `decide`), before the human picks.
 */
export class RPSEngine {
  private _config: EngineConfig;
  private _phase: Phase = 'choosing-p1';
  private _history: RoundRecord[] = [];
  private _roundId = 1;
  private _resolvedRound = 0;
  private _revealedRound = 0;
  private _result: MatchResult | null = null;
  private _deadline = 0;
  private _paused: number | null = null;
  private _generation = 0;
  private _lastReveal: Revealed | null = null;

  constructor(config: EngineConfig, history: ReadonlyArray<RoundRecord> = []) {
    this._config = config;
    secrets.set(this, { locks: [null, null], auto: [false, false] });
    this._history = history.slice();
    this.beginRound();
  }

  // ---- public, non-secret state ----
  get config(): EngineConfig { return this._config; }
  get phase(): Phase { return this._phase; }
  get history(): ReadonlyArray<RoundRecord> { return this._history; }
  get roundId(): number { return this._roundId; }
  /** Rounds that have produced a result, plus the one in progress (draws replay the same number). */
  get roundNumber(): number { return tallyHistory(this._history).decisive + 1; }
  get scores(): readonly [number, number] { const t = tallyHistory(this._history); return [t.p1, t.p2]; }
  get draws(): number { return tallyHistory(this._history).draws; }
  get streak(): number { return tallyHistory(this._history).streak; }
  get longestStreak(): number { return tallyHistory(this._history).longestStreak; }
  get result(): MatchResult | null { return this._result; }
  /** Which players have locked. Booleans only. */
  get locked(): readonly [boolean, boolean] { const s = secrets.get(this)!; return [s.locks[0] !== null, s.locks[1] !== null]; }
  get autoLocked(): readonly [boolean, boolean] { const s = secrets.get(this)!; return [s.auto[0], s.auto[1]]; }
  /** Which human currently has the controls, or null when nobody may pick. */
  get picker(): Player | null { return this._phase === 'choosing-p1' ? 0 : this._phase === 'choosing-p2' ? 1 : null; }
  /** Bumped by every restart so stale callbacks can be recognised. */
  get generation(): number { return this._generation; }
  /** Only set after `reveal`, never before. */
  get lastReveal(): Revealed | null { return this._lastReveal; }
  get choices(): readonly Choice[] { return choicesFor(this.config.variant); }
  get finished(): boolean { return this._phase === 'match-end'; }

  /** Mixes the engine seed with the history length so the computer's randomness differs every round yet is reproducible. */
  static aiSeed(seed: number, historyLength: number): number { return (Math.imul(seed ^ 0x9e3779b9, 2654435761) + historyLength * 7919) >>> 0; }

  // ---- round flow ----
  private beginRound(now = 0): void {
    const s = secrets.get(this)!;
    s.locks = [null, null]; s.auto = [false, false];
    this._lastReveal = null;
    const cfg = this.config;
    if (cfg.mode === 'ai') {
      // Decided before the human moves, from completed rounds only.
      s.locks[1] = decide(this._history, new SeededRandom(RPSEngine.aiSeed(cfg.seed, this._history.length)), cfg.level, cfg.variant);
      this._phase = 'choosing-p1';
    } else this._phase = cfg.select === 'opposing' ? 'choosing-both' : 'choosing-p1';
    this._paused = null;
    this._deadline = cfg.timerMs > 0 && now > 0 ? now + cfg.timerMs : 0;
  }

  /** Starts the selection clock for the current picker (call when the controls become usable). */
  startTimer(now: number): void { if (this.config.timerMs > 0) this._deadline = now + this.config.timerMs; }
  get timerActive(): boolean { return this.config.timerMs > 0 && this._deadline > 0 && (this._phase === 'choosing-p1' || this._phase === 'choosing-p2' || this._phase === 'choosing-both'); }
  remainingMs(now: number): number { return !this.timerActive ? 0 : this._paused !== null ? this._paused : Math.max(0, this._deadline - now); }
  pauseTimer(now: number): void { if (this.timerActive && this._paused === null) this._paused = Math.max(0, this._deadline - now); }
  resumeTimer(now: number): void { if (this._paused !== null) { this._deadline = now + this._paused; this._paused = null; } }

  /** Locks a choice. A locked choice can never be changed: a second call is rejected. */
  lock(player: Player, choice: Choice): boolean {
    const s = secrets.get(this)!;
    if (!this.choices.includes(choice)) return false;
    const ph = this._phase;
    const allowed = (ph === 'choosing-p1' && player === 0) || (ph === 'choosing-p2' && player === 1) || (ph === 'choosing-both');
    if (!allowed || s.locks[player] !== null) return false;
    s.locks[player] = choice;
    this.afterLock();
    return true;
  }

  private afterLock(): void {
    const s = secrets.get(this)!;
    if (s.locks[0] !== null && s.locks[1] !== null) { this._phase = 'locked'; return; }
    if (this._phase === 'choosing-p1' && this.config.mode === 'local') this._phase = 'pass';
  }

  /** Called when the second player has taken the device (private turns). */
  acknowledgePass(now = 0): boolean {
    if (this._phase !== 'pass') return false;
    this._phase = 'choosing-p2';
    if (this.config.timerMs > 0 && now > 0) this._deadline = now + this.config.timerMs;
    return true;
  }

  /**
   * Advances the selection timer. When it expires every player who has not locked gets a random seeded choice locked
   * for them. Returns who was timed out (the choice is reported so the UI can say so after the reveal only).
   */
  tick(now: number): TimeoutEvent[] {
    if (!this.timerActive || this._paused !== null || now < this._deadline) return [];
    const out: TimeoutEvent[] = [];
    const s = secrets.get(this)!;
    const rng = new SeededRandom(RPSEngine.aiSeed(this.config.seed + 17, this._history.length + this._roundId * 131));
    const players: Player[] = this._phase === 'choosing-both' ? [0, 1] : [this._phase === 'choosing-p1' ? 0 : 1];
    for (const p of players) {
      if (s.locks[p] !== null) continue;
      const c = rng.pick(this.choices);
      s.locks[p] = c; s.auto[p] = true;
      out.push({ player: p, choice: c });
    }
    this._deadline = 0;
    this.afterLock();
    return out;
  }

  /** locked -> countdown. */
  beginCountdown(): boolean {
    if (this._phase !== 'locked') return false;
    this._phase = 'countdown';
    return true;
  }

  /** The simultaneous reveal. Returns both choices once, only when both are locked and the countdown ran. */
  reveal(roundId: number): Revealed | null {
    if (this._phase !== 'countdown' || roundId !== this._roundId || this._revealedRound === roundId) return null;
    const s = secrets.get(this)!;
    if (s.locks[0] === null || s.locks[1] === null) return null;
    this._revealedRound = roundId;
    this._phase = 'reveal';
    this._lastReveal = { roundId, p1: s.locks[0], p2: s.locks[1] };
    return this._lastReveal;
  }

  /** Scores the revealed round. Idempotent per round id: a second call returns null and changes nothing. */
  resolve(roundId: number): RoundResult | null {
    if (this._phase !== 'reveal' || roundId !== this._roundId || this._resolvedRound === roundId || !this._lastReveal) return null;
    this._resolvedRound = roundId;
    const { p1, p2 } = this._lastReveal;
    this._history.push({ p1, p2 });
    const o = outcome(p1, p2);
    const t = tallyHistory(this._history);
    const w = matchWinner(t.p1, t.p2, this.config.bestOf);
    this._phase = 'outcome';
    if (w) this._result = { winner: w, reason: 'rounds' };
    return { roundId, p1, p2, outcome: o, matchWinner: w, duplicate: false };
  }

  /** Leaves the outcome: starts the next round or ends the match. Draws replay the same round number. */
  next(now = 0): 'round' | 'match-end' | null {
    if (this._phase !== 'outcome') return null;
    if (this._result) { this._phase = 'match-end'; return 'match-end'; }
    this._roundId++;
    this.beginRound(now);
    return 'round';
  }

  /** Endless matches (and quitting any match) end here: the leader wins, level scores draw. Resolved exactly once. */
  endMatch(): MatchResult {
    if (!this._result) {
      const [a, b] = this.scores;
      this._result = { winner: a > b ? 'p1' : b > a ? 'p2' : 'draw', reason: this.config.bestOf === 0 ? 'rounds' : 'forfeit' };
    }
    this._phase = 'match-end';
    return this._result;
  }

  /** Back to round one with the same configuration. Bumps `generation`, discarding every pending lock. */
  restart(seed?: number): void {
    if (seed !== undefined) this._config = { ...this._config, seed };
    this._history = []; this._roundId++; this._result = null; this._paused = null; this._generation++;
    this.beginRound();
  }

  /** Abandons an unfinished round (for example after a pause) and starts a fresh selection, keeping the history. */
  abandonRound(): void {
    if (this._phase === 'match-end' || this._phase === 'outcome') return;
    this._roundId++; this._generation++;
    this.beginRound();
  }

  /** Totals of the first player's choices, for statistics. */
  get p1Counts(): Record<Choice, number> {
    const c: Record<Choice, number> = { rock: 0, paper: 0, scissors: 0, lizard: 0, spock: 0 };
    for (const r of this._history) c[r.p1]++;
    return c;
  }
}
