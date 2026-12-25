import { SeededRandom } from '../ai/SeededRandom';
import type { AIController } from '../ai/AIController';
import type { GameFeedback } from '../audio/GameAudioEvents';
import { InputManager } from '../input/InputManager';
import { PerformanceMonitor } from '../performance/PerformanceMonitor';
import { ScoreManager } from '../scoring/ScoreManager';
import { buildMatchResult, type MatchResult } from '../scoring/MatchResult';
import type { RoundRecord } from '../scoring/RoundManager';
import { monotonicNow } from '../utils/timeUtils';
import { Emitter } from './GameEvents';
import { assertTransition, canTransition, type GameStatus } from './GameLifecycle';
import { FixedStepLoop, type FrameInfo, type LoopScheduler } from './GameLoop';
import type {
  EngineContext, GameConfiguration, GameFeedbackEvent, GameInput, GameLifecycle, GameModule,
  PlayerId, RoundOutcome, SessionSnapshot,
} from './GameTypes';

export type SessionEvents = {
  status: { status: GameStatus; previous: GameStatus };
  score: { player: PlayerId; scores: readonly [number, number] };
  roundOver: { outcome: RoundOutcome; record: RoundRecord };
  finished: MatchResult;
  error: { message: string };
};

export type SessionOptions<S, A, E, C extends GameConfiguration> = {
  module: GameModule<S, A, E, C>;
  config: C;
  feedback?: GameFeedback;
  scheduler?: LoopScheduler;
  now?: () => number;
  monitor?: PerformanceMonitor;
};

let counter = 0;
const SNAPSHOT_EQ = (a: SessionSnapshot, b: SessionSnapshot): boolean =>
  a.status === b.status && a.round === b.round && a.scores[0] === b.scores[0] && a.scores[1] === b.scores[1]
  && a.roundsWon[0] === b.roundsWon[0] && a.roundsWon[1] === b.roundsWon[1] && a.timeLeft === b.timeLeft && a.countdown === b.countdown && a.overtime === b.overtime;

/**
 * One match. Owns the loop, input, scoring and AI for a game module, and enforces the lifecycle so nothing can
 * score after the match ends, start a second loop, or run after disposal.
 */
export class GameSession<S = unknown, A = never, E = never, C extends GameConfiguration = GameConfiguration> implements GameLifecycle {
  readonly id: string;
  readonly config: C;
  readonly module: GameModule<S, A, E, C>;
  readonly input: InputManager;
  readonly scoring: ScoreManager;
  readonly monitor: PerformanceMonitor;
  readonly events = new Emitter<SessionEvents>();
  readonly rng: SeededRandom;

  private _status: GameStatus = 'idle';
  private _state: S | null = null;
  private ai: AIController<S> | null = null;
  private readonly loop: FixedStepLoop;
  private readonly feedback?: GameFeedback;
  private readonly now: () => number;
  private readonly ctx: EngineContext<E>;
  private gameEvents: Emitter<{ event: E }> = new Emitter();

  private elapsed = 0;
  private countdownLeft = 0;
  private lastCountdownTick = -1;
  private roundOverLeft = 0;
  private timeLeft: number | null;
  private overtime = false;
  private pendingFinish: MatchResult | null = null;
  private pausedFrom: GameStatus = 'playing';
  private resuming = false;
  private cached: SessionSnapshot;
  private listeners = new Set<() => void>();
  private render: ((alpha: number, state: S, time: number) => void) | null = null;
  private lastError: string | null = null;
  /** Receives every frame duration (ms), e.g. for adaptive graphics quality. */
  frameListener: ((frameMs: number) => void) | null = null;

  constructor(opts: SessionOptions<S, A, E, C>) {
    this.module = opts.module;
    this.config = opts.config;
    this.feedback = opts.feedback;
    this.now = opts.now ?? monotonicNow;
    this.monitor = opts.monitor ?? new PerformanceMonitor();
    this.id = `${opts.config.gameId}-${(counter++).toString(36)}-${Math.floor(this.now()).toString(36)}`;
    this.rng = new SeededRandom(opts.config.seed);
    this.scoring = new ScoreManager(opts.config.format);
    this.input = new InputManager();
    this.input.setEnabled(false);
    this.timeLeft = opts.config.timeLimitSec && opts.config.timeLimitSec > 0 ? opts.config.timeLimitSec : null;

    const owner = (): GameSession<S, A, E, C> => this;
    this.ctx = {
      config: this.config,
      rng: this.rng,
      input: this.input,
      get time() { return owner().elapsed; },
      get round() { return owner().scoring.roundNumber; },
      emit: e => this.gameEvents.emit('event', e),
      score: (player, points = 1, eventId) => this.score(player, points, eventId),
      endRound: outcome => this.endRound(outcome),
      feedback: e => this.feedback?.emit(e),
      sound: (id, volume) => this.feedback?.sound(id, volume),
      loop: (id, on, volume, rate) => this.feedback?.loop(id, on, volume, rate),
      haptic: strength => this.feedback?.haptic(strength),
      restoreRounds: winners => {
        if (this.scoring.rounds.length > 0) return;
        for (const w of winners) { this.scoring.endRound(w); this.scoring.nextRound(); }
      },
    };

    this.loop = new FixedStepLoop({
      scheduler: opts.scheduler,
      now: opts.now,
      step: dt => this.step(dt),
      render: (alpha, info) => this.renderFrame(alpha, info),
    });
    this.input.subscribe(inp => this.dispatchInput(inp));
    this.cached = this.buildSnapshot();
  }

  // ---- observation -----------------------------------------------------------------------------------------

  get status(): GameStatus { return this._status; }
  get state(): S | null { return this._state; }
  get error(): string | null { return this.lastError; }
  get isRunning(): boolean { return this.loop.isRunning; }
  /** The engine context handed to the module (for tools that act on state directly, like the playground). */
  get context(): EngineContext<E> { return this.ctx; }
  get sim(): { elapsed: number } { return { elapsed: this.elapsed }; }

  /** Listen to game-specific events emitted by the module via `ctx.emit`. */
  onGameEvent(fn: (e: E) => void): () => void { return this.gameEvents.on('event', fn); }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  }

  /** Stable between changes, so it can back `useSyncExternalStore`. */
  getSnapshot = (): SessionSnapshot => this.cached;

  /** Attach the per-frame draw callback (the Skia canvas). Pass null to detach. */
  setRenderTarget(fn: ((alpha: number, state: S, time: number) => void) | null): void { this.render = fn; }

  // ---- lifecycle -------------------------------------------------------------------------------------------

  load(): boolean {
    if (this._status !== 'idle' && this._status !== 'error') return false;
    this.go('loading');
    const problem = this.module.validateConfig(this.config);
    if (problem) return this.fail(problem);
    try {
      this._state = this.module.createInitialState(this.config, this.ctx);
      this.ai = this.config.mode === 'ai' ? this.module.createAI?.(this.config, this.rng) ?? null : null;
    } catch (e) {
      return this.fail(e instanceof Error ? e.message : 'Failed to create the game.');
    }
    this.go('ready');
    return true;
  }

  /** ready -> countdown -> playing. */
  start(): boolean {
    if (this._status !== 'ready') return false;
    this.beginCountdown(this.config.countdownSec ?? 3);
    this.loop.start();
    return true;
  }

  pause(): boolean {
    if (this._status !== 'playing' && this._status !== 'countdown') return false;
    this.pausedFrom = this._status;
    this.go('paused');
    this.loop.pause();
    this.input.cancelAll();
    this.input.setEnabled(false);
    this.ai?.suspend();
    this.feedback?.suspendAudio();
    this.sync();
    return true;
  }

  /** Resume shows a short countdown so players can get their fingers back; frame timing is reset. */
  resume(): boolean {
    if (this._status !== 'paused') return false;
    this.feedback?.resumeAudio();
    this.resuming = this.pausedFrom === 'playing';
    this.beginCountdown(this.pausedFrom === 'playing' ? 2 : this.config.countdownSec ?? 3);
    this.loop.resume();
    this.loop.resetTiming();
    return true;
  }

  restart(): boolean {
    const s = this._status;
    if (s !== 'playing' && s !== 'paused' && s !== 'roundOver' && s !== 'finished') return false;
    const old = this._state;
    this.ai?.dispose();
    this.input.cancelAll();
    if (old !== null) this.module.dispose?.(old);
    this.scoring.reset();
    this.elapsed = 0;
    this.pendingFinish = null;
    this.resuming = false;
    this.timeLeft = this.config.timeLimitSec && this.config.timeLimitSec > 0 ? this.config.timeLimitSec : null;
    this.overtime = false;
    try {
      this._state = this.module.createInitialState(this.config, this.ctx);
      this.ai = this.config.mode === 'ai' ? this.module.createAI?.(this.config, this.rng) ?? null : null;
    } catch (e) {
      return this.fail(e instanceof Error ? e.message : 'Failed to restart the game.');
    }
    this.beginCountdown(this.config.countdownSec ?? 3);
    if (!this.loop.isRunning) this.loop.start();
    else { if (this.loop.isPaused) this.loop.resume(); this.loop.resetTiming(); }
    return true;
  }

  exit(): void { this.dispose(); }

  dispose(): void {
    if (this._status === 'disposed') return;
    const prev = this._status;
    this._status = 'disposed';
    this.loop.stop();
    this.input.cancelAll();
    this.input.subscribe(null);
    this.ai?.dispose();
    this.ai = null;
    if (this._state !== null) this.module.dispose?.(this._state);
    this.module.renderer.dispose?.();
    this.feedback?.dispose();
    this.render = null;
    this.cached = this.buildSnapshot();
    this.events.emit('status', { status: 'disposed', previous: prev });
    this.listeners.forEach(l => l());
    this.listeners.clear();
    this.events.clear();
    this.gameEvents.clear();
    this._state = null;
  }

  // ---- gameplay API (used by modules through the engine context) -------------------------------------------

  /** Award points. Rejected unless the match is in play, and ignored for a repeated `eventId`. */
  score(player: PlayerId, points = 1, eventId?: string): boolean {
    if (this._status !== 'playing') return false;
    const r = this.scoring.add(player, points, eventId);
    if (!r.ok) return false;
    this.feedback?.emit('score');
    this.events.emit('score', { player, scores: this.scoring.current });
    this.sync();
    return true;
  }

  endRound(outcome: RoundOutcome): boolean {
    if (this._status !== 'playing') return false;
    const record = this.scoring.endRound(outcome.winner);
    if (!record) return false;
    this.input.cancelAll();
    this.input.setEnabled(false);
    this.ai?.suspend();
    this.feedback?.emit('roundEnd');
    this.go('roundOver');
    const match = this.scoring.match;
    if (match.winner !== null) {
      this.pendingFinish = buildMatchResult({
        sessionId: this.id, winner: match.winner, rounds: this.scoring.rounds, roundsWon: match.roundsWon,
        durationSec: this.scoring.duration, reason: outcome.reason === 'time' ? 'time' : undefined,
        stats: this._state !== null ? this.module.getStats?.(this._state) : undefined,
      });
    }
    this.roundOverLeft = this.config.roundOverSec ?? 1.6;
    this.events.emit('roundOver', { outcome, record });
    this.sync();
    return true;
  }

  /** Feed a discrete input (also what the AI uses). Ignored unless playing. */
  dispatchInput(input: GameInput): void {
    if (this._status !== 'playing' || this._state === null) return;
    this.module.handleInput(this._state, input, this.ctx);
  }

  // ---- loop ------------------------------------------------------------------------------------------------

  private step(dt: number): void {
    switch (this._status) {
      case 'countdown': this.stepCountdown(dt); break;
      case 'playing': this.stepPlaying(dt); break;
      case 'roundOver': this.stepRoundOver(dt); break;
      default: break;
    }
  }

  private stepCountdown(dt: number): void {
    this.countdownLeft -= dt;
    const shown = Math.ceil(this.countdownLeft);
    if (shown !== this.lastCountdownTick && shown > 0) {
      this.lastCountdownTick = shown;
      this.feedback?.emit('countdownTick');
      this.sync();
    }
    if (this.countdownLeft > 0) return;
    this.go('playing');
    this.input.setEnabled(true);
    this.ai?.resume();
    if (!this.resuming) this.feedback?.emit('roundStart');
    this.resuming = false;
    this.sync();
  }

  private stepPlaying(dt: number): void {
    const state = this._state;
    if (state === null) return;
    this.elapsed += dt;
    this.scoring.addTime(dt);
    this.input.update(this.now());

    if (this.ai) {
      for (const inp of this.ai.update(state, dt)) this.module.handleInput(state, inp, this.ctx);
      if (this._status !== 'playing') return;
    }
    this.module.update?.(state, dt, this.ctx);
    if (this._status !== 'playing') return; // the game ended the round inside update

    const outcome = this.module.rules.evaluate(state, { scores: this.scoring.current, time: this.elapsed, round: this.scoring.roundNumber, config: this.config, overtime: this.overtime });
    if (outcome) { this.endRound(outcome); return; }

    if (this.timeLeft !== null) {
      const before = Math.ceil(this.timeLeft);
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft === 0) {
        const leader = this.scoring.leader();
        const ot = this.module.overtimeSec ?? 0;
        if (leader === 'draw' && ot > 0 && !this.overtime) {
          // Level at full time: one sudden-death period. The module's rules end it on the first score.
          this.overtime = true;
          this.timeLeft = ot;
          this.sync();
          return;
        }
        this.endRound({ winner: leader, reason: 'time' });
        return;
      }
      if (Math.ceil(this.timeLeft) !== before) this.sync();
    }
  }

  private stepRoundOver(dt: number): void {
    this.roundOverLeft -= dt;
    if (this.roundOverLeft > 0) return;
    if (this.pendingFinish) {
      const result = this.pendingFinish;
      this.pendingFinish = null;
      this.go('finished');
      this.feedback?.emit(result.winner === 'draw' ? 'draw' : result.winner === 'p1' ? 'win' : 'lose');
      this.loop.stop();
      this.events.emit('finished', result); // exactly once: pendingFinish is cleared above
      this.sync();
      return;
    }
    this.scoring.nextRound();
    if (this._state !== null) this.module.resetRound(this._state, this.ctx);
    if (this.config.mode === 'ai') this.ai?.resume();
    this.timeLeft = this.config.timeLimitSec && this.config.timeLimitSec > 0 ? this.config.timeLimitSec : null;
    this.overtime = false;
    this.beginCountdown(this.config.countdownSec ?? 3);
  }

  private renderFrame(alpha: number, info: FrameInfo): void {
    this.monitor.recordFrame(info.frameMs, info.steps);
    this.frameListener?.(info.frameMs);
    this.monitor.pointers = this.input.activePointerCount;
    if (this.render && this._state !== null) this.render(alpha, this._state, this.elapsed);
  }

  // ---- internals -------------------------------------------------------------------------------------------

  private beginCountdown(seconds: number): void {
    this.go('countdown');
    this.countdownLeft = seconds;
    this.lastCountdownTick = -1;
    this.input.setEnabled(false);
    this.sync();
  }

  private go(next: GameStatus): void {
    const prev = this._status;
    if (prev === next) return;
    assertTransition(prev, next);
    this._status = next;
    this.events.emit('status', { status: next, previous: prev });
  }

  private fail(message: string): false {
    this.lastError = message;
    if (canTransition(this._status, 'error')) this.go('error');
    this.events.emit('error', { message });
    this.sync();
    return false;
  }

  private buildSnapshot(): SessionSnapshot {
    const match = this.scoring.match;
    return {
      id: this.id,
      status: this._status,
      scores: [this.scoring.current[0], this.scoring.current[1]],
      round: this.scoring.roundNumber,
      roundsWon: match.roundsWon,
      timeLeft: this.timeLeft === null ? null : Math.ceil(this.timeLeft),
      countdown: this._status === 'countdown' ? Math.max(1, Math.ceil(this.countdownLeft)) : null,
      elapsed: this.elapsed,
      overtime: this.overtime,
    };
  }

  /** Publish a new snapshot only when something a UI cares about changed. */
  private sync(): void {
    const next = this.buildSnapshot();
    if (SNAPSHOT_EQ(next, this.cached)) return;
    this.cached = next;
    this.listeners.forEach(l => l());
  }
}

export type { GameFeedbackEvent };
