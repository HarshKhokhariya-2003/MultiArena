/** Shared types for Quick Tap. Pure data: no React, no Skia. */

/** 0 = player one (bottom pad), 1 = player two / the computer / the solo ghost (top pad). */
export type Owner = 0 | 1;
export type PlayMode = 'duel' | 'speed' | 'target' | 'color' | 'precision';
export type QtMode = PlayMode | 'challenge';
export type QtLevel = 'beginner' | 'easy' | 'medium' | 'hard' | 'expert';
export type FalseStartRule = 'lose' | 'penalty' | 'redo';
export type SignalKind = 'visual' | 'audio';
export type QtEnv = 'arcade' | 'circuit' | 'sports' | 'space' | 'factory' | 'stage';
export type Motion = 'full' | 'quick';
/** Who controls the second slot. `ghost` is the fixed-time opponent used by solo challenge levels. */
export type OpponentKind = 'human' | 'ai' | 'ghost';

export type QtOptions = {
  mode: QtMode;
  level: QtLevel;
  rounds: number;
  /** Seconds, as chosen in setup. Use `effectiveDuration` for the mode actually played. */
  duration: number;
  falseStart: FalseStartRule;
  signal: SignalKind;
  env: QtEnv;
  motion: Motion;
};

export type Rect = { x: number; y: number; w: number; h: number };
/** One player's upright coordinate space: origin top-left, +y toward the player. `play` is where targets and pads may go. */
export type LocalArea = { w: number; h: number; play: Rect };

export type ModePhase = 'idle' | 'countdown' | 'wait' | 'go' | 'between' | 'playing' | 'over';

export type TargetKind = 'static' | 'moving' | 'shrinking' | 'bonus' | 'distractor';
export type Judgement = 'perfect' | 'great' | 'good' | 'miss';
export type PrecisionPattern = 'linear' | 'pingpong' | 'accelerating';

export type RoundEndReason = 'faster' | 'falseStart' | 'tie' | 'timeout' | 'score';

export type QtEvent =
  | { k: 'tick'; n: number }
  | { k: 'wait'; round: number }
  | { k: 'go'; at: number }
  | { k: 'reaction'; who: Owner; ms: number; adj: number; late: boolean }
  | { k: 'falseStart'; who: Owner; rule: FalseStartRule }
  | { k: 'wrong'; who: Owner }
  | { k: 'roundEnd'; round: number; winner: Owner | null; reason: RoundEndReason }
  | { k: 'replay'; reason: 'tie' | 'redo' | 'timeout' | 'void' }
  | { k: 'tap'; who: Owner; valid: boolean; count: number }
  | { k: 'spawn'; who: Owner; id: number; kind: TargetKind }
  | { k: 'hit'; who: Owner; id: number; kind: TargetKind; points: number; combo: number; mult: number; x: number; y: number }
  | { k: 'miss'; who: Owner; x: number; y: number; points: number }
  | { k: 'distractor'; who: Owner; id: number; points: number; x: number; y: number }
  | { k: 'expire'; who: Owner; id: number }
  | { k: 'judge'; who: Owner; j: Judgement; points: number; error: number }
  | { k: 'void' }
  | { k: 'matchEnd' };

/** Per-player measurements gathered while a mode runs. */
export type PlayerStats = {
  /** Valid reaction times in ms (raw, penalty not included). Interrupted and false-start rounds are never here. */
  reactions: number[];
  falseStarts: number;
  wrong: number;
  taps: number;
  invalidTaps: number;
  peakRate: number;
  hits: number;
  misses: number;
  distractorTaps: number;
  highestCombo: number;
  judgements: Record<Judgement, number>;
};

export const newPlayerStats = (): PlayerStats => ({
  reactions: [], falseStarts: 0, wrong: 0, taps: 0, invalidTaps: 0, peakRate: 0, hits: 0, misses: 0, distractorTaps: 0, highestCombo: 0,
  judgements: { perfect: 0, great: 0, good: 0, miss: 0 },
});

export type ModeResult = {
  winner: 'p1' | 'p2' | 'draw';
  scores: [number, number];
  roundsWon: [number, number];
  roundCount: number;
  reason: 'score' | 'rounds' | 'time';
};

/** The surface every mode exposes to the controller and to the renderer. */
export interface ModeCore {
  readonly kind: PlayMode;
  readonly players: 1 | 2;
  phase: ModePhase;
  phaseAt: number;
  round: number;
  readonly totalRounds: number;
  scores: [number, number];
  roundsWon: [number, number];
  readonly stats: [PlayerStats, PlayerStats];
  events: QtEvent[];
  start(now: number): void;
  tick(now: number): void;
  /** A touch-down. `x`,`y` are in the owner's local coordinates, `t` is the touch time, `now` the processing time. */
  tap(owner: Owner, x: number, y: number, t: number, now: number): void;
  pause(now: number): void;
  resume(now: number, pausedMs: number): void;
  isOver(): boolean;
  result(): ModeResult;
  drain(): QtEvent[];
}
