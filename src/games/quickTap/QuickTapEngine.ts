import { stageTargetParams, type StageMetrics, type StageSpec } from './QuickTapChallenges';
import { areaFor, makeLayout, ownerAt, toLocal, type QtLayout } from './QuickTapLayout';
import { PointerBook, TouchClock, mean, perfNow } from './ReactionTimer';
import { scheduleBaseScore, TargetRush } from './modes/TargetRush';
import { ColorReflex } from './modes/ColorReflex';
import { PrecisionTap } from './modes/PrecisionTap';
import { ReactionDuel } from './modes/ReactionDuel';
import { SpeedTap } from './modes/SpeedTap';
import type { FalseStartRule, ModeCore, OpponentKind, PlayMode, QtEvent, QtLevel } from './QuickTapTypes';

export type StageSetup = {
  mode: PlayMode;
  opponent: OpponentKind;
  level: QtLevel;
  rounds: number;
  durationSec: number;
  falseStart: FalseStartRule;
  seed: number;
  /** Challenge stage data (ghost times, target tuning); undefined for free play. */
  stage?: StageSpec;
};

/** Builds the mode state machine for a setup and layout. Pure: no clocks, no timers. */
export function buildMode(setup: StageSetup, layout: QtLayout): ModeCore {
  const area = areaFor(layout, 0);
  const st = setup.stage;
  const rc = { rounds: st?.rounds ?? setup.rounds, opponent: setup.opponent, falseStart: setup.falseStart, level: setup.level, seed: setup.seed, ghostMs: st?.ghostMs, area };
  switch (setup.mode) {
    case 'duel': return new ReactionDuel(rc);
    case 'color': return new ColorReflex(rc, st?.extraItems ?? 0);
    case 'speed': return new SpeedTap({ durationSec: st?.durationSec ?? setup.durationSec, opponent: setup.opponent, level: setup.level, seed: setup.seed, ghostRate: st?.ghostRate });
    case 'target': return new TargetRush({ durationSec: st?.durationSec ?? setup.durationSec, opponent: setup.opponent, level: setup.level, seed: setup.seed, area, params: st ? stageTargetParams(st) : undefined });
    case 'precision': return new PrecisionTap({ rounds: st?.rounds ?? setup.rounds, opponent: setup.opponent, level: setup.level, seed: setup.seed, boost: st?.boost });
  }
}

/** Metrics of the human player (owner 0) for challenge pass checks. */
export function stageMetrics(mode: ModeCore): StageMetrics {
  const s = mode.stats[0];
  const base = mode instanceof TargetRush ? scheduleBaseScore(mode.schedule) : 0;
  const accuracy = mode instanceof TargetRush ? mode.accuracy(0) : mode instanceof PrecisionTap ? mode.accuracy(0) : 0;
  return {
    wins: mode.roundsWon[0],
    avgReaction: mean(s.reactions),
    taps: s.taps,
    score: mode.scores[0],
    scorePct: base > 0 ? mode.scores[0] / base : 0,
    accuracy,
    combo: s.highestCombo,
  };
}

/**
 * Ties the pure mode to touch input: it converts platform timestamps, owns pointer bookkeeping, routes touches to the zone
 * where they started, and handles pause (a reaction measurement is voided, never resumed). It has no timers of its own:
 * the frame pump calls `tick()`, so disposal can leave nothing pending.
 */
export class QuickTapEngine {
  mode: ModeCore;
  layout: QtLayout;
  readonly pointers = new PointerBook();
  readonly touchClock = new TouchClock();
  private paused = false;
  private pausedAt = 0;
  private disposed = false;
  private started = false;
  /** Set when the frame pump has seen GO, so down-before-signal bookkeeping happens exactly once per signal. */
  private seenGoAt = -1;

  constructor(readonly setup: StageSetup, w: number, h: number, readonly clock: () => number = perfNow) {
    this.layout = makeLayout(w, h, setup.opponent === 'ghost');
    this.mode = buildMode(setup, this.layout);
  }

  get isPaused(): boolean { return this.paused; }
  get isDisposed(): boolean { return this.disposed; }
  get opponent(): OpponentKind { return this.setup.opponent; }

  start(now: number = this.clock()): void {
    if (this.started || this.disposed) return;
    this.started = true;
    this.mode.start(now);
  }

  /** Advances the machine. Call it at the top of each animation-frame callback, immediately before drawing. */
  tick(now: number = this.clock()): void {
    if (this.disposed || this.paused) return;
    this.mode.tick(now);
    const m = this.mode;
    if (m instanceof ReactionDuel && m.phase === 'go' && m.signalAt !== this.seenGoAt) { this.seenGoAt = m.signalAt; this.pointers.markStaleAll(); }
  }

  /** Raw touch-down. Allocation-light, no React. Returns true when it was accepted as a new touch. */
  touchDown(id: number, fx: number, fy: number, eventTs: unknown, handlerNow: number = this.clock(), activeIds?: readonly number[]): boolean {
    if (this.disposed || this.paused) return false;
    if (activeIds) this.pointers.reconcile(activeIds);
    const t = this.touchClock.convert(eventTs, handlerNow);
    const owner = ownerAt(this.layout, fy, this.setup.opponent);
    if (owner === null) return false;
    if (!this.pointers.down(id, owner, t)) return false;
    const l = toLocal(this.layout, owner, fx, fy);
    this.mode.tap(owner, l.x, l.y, t, handlerNow);
    return true;
  }
  touchUp(id: number): void { this.pointers.up(id); }
  /** A cancelled touch (system gesture, pause) is dropped without scoring. */
  touchCancel(id: number): void { this.pointers.cancel(id); }

  pause(now: number = this.clock()): void {
    if (this.paused || this.disposed) return;
    this.paused = true;
    this.pausedAt = now;
    this.mode.pause(now);
    this.pointers.clear();
  }
  resume(now: number = this.clock()): void {
    if (!this.paused || this.disposed) return;
    this.paused = false;
    this.mode.resume(now, Math.max(0, now - this.pausedAt));
  }

  drain(): QtEvent[] { return this.mode.drain(); }

  dispose(): void {
    this.disposed = true;
    this.pointers.clear();
    this.mode.events = [];
  }
}
