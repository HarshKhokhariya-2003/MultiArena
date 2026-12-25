import type { GameInput, PlayerId } from '../core/GameTypes';
import type { AIProfile } from './AIDifficulty';
import { SeededRandom } from './SeededRandom';

/**
 * AI plays through the same input channel as a human, so it is bound by the same rules and speed limits and sees
 * only the (public) game state it is handed.
 */
export interface AIController<S> {
  /** Called once per simulation step while playing. Returns inputs to feed the engine this step. */
  update(state: Readonly<S>, dt: number): readonly GameInput[];
  /** Drop pending decisions and stop acting (pause, round over, dispose). */
  suspend(): void;
  resume(): void;
  dispose(): void;
}

const NONE: readonly GameInput[] = [];

/**
 * Base for continuous games. Decisions are made at `decisionInterval`, then applied only after `reactionDelay`,
 * and the resulting command is held until the next decision. Subclasses implement `decide`.
 */
export abstract class RealtimeAIController<S, Cmd> implements AIController<S> {
  private sinceDecision = Infinity;
  /** Decisions waiting out the reaction delay, oldest first. Several can be in flight at once. */
  private queue: { cmd: Cmd; at: number }[] = [];
  private current: Cmd | null = null;
  private clock = 0;
  private suspended = false;
  private disposed = false;
  private out: GameInput[] = [];

  constructor(protected readonly player: PlayerId, protected readonly profile: AIProfile, protected readonly rng: SeededRandom) {}

  protected abstract decide(state: Readonly<S>): Cmd;
  protected abstract toInputs(cmd: Cmd, out: GameInput[]): void;

  update(state: Readonly<S>, dt: number): readonly GameInput[] {
    if (this.suspended || this.disposed) return NONE;
    this.clock += dt;
    this.sinceDecision += dt;
    if (this.sinceDecision >= this.profile.decisionInterval) {
      this.sinceDecision = 0;
      this.queue.push({ cmd: this.decide(state), at: this.clock + this.profile.reactionDelay });
    }
    while (this.queue.length > 0 && this.clock >= this.queue[0].at) this.current = (this.queue.shift() as { cmd: Cmd }).cmd;
    this.out.length = 0;
    if (this.current !== null) this.toInputs(this.current, this.out);
    return this.out;
  }

  suspend(): void { this.suspended = true; this.queue.length = 0; this.current = null; }
  resume(): void { if (!this.disposed) { this.suspended = false; this.sinceDecision = Infinity; } }
  dispose(): void { this.disposed = true; this.queue.length = 0; this.current = null; }
}

export type Timers = {
  set: (fn: () => void, ms: number) => unknown;
  clear: (handle: unknown) => void;
};
const realTimers: Timers = { set: (fn, ms) => setTimeout(fn, ms), clear: h => clearTimeout(h as ReturnType<typeof setTimeout>) };

/** Schedules a "thinking" delay before a turn-based AI move, and guarantees no callback outlives the session. */
export class TurnAIScheduler {
  private handle: unknown = null;
  private cancelled = false;
  constructor(private readonly timers: Timers = realTimers) {}

  schedule(thinkMs: number, move: () => void): void {
    this.cancel();
    this.cancelled = false;
    this.handle = this.timers.set(() => {
      this.handle = null;
      if (!this.cancelled) move();
    }, thinkMs);
  }

  cancel(): void {
    this.cancelled = true;
    if (this.handle !== null) { this.timers.clear(this.handle); this.handle = null; }
  }

  get pending(): boolean { return this.handle !== null; }
}
