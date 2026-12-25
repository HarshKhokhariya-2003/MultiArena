import type { ComponentType } from 'react';
import type { SkCanvas } from '@shopify/react-native-skia';
import type { Difficulty, GameDefinition, GameId, GameMode, GameTiming, MatchOptions } from '../../registry/gameTypes';
import type { AvatarId, PlayerColorId } from '../../../constants/players';
import type { AIController } from '../ai/AIController';
import type { SeededRandom } from '../ai/SeededRandom';
import type { ControlZone } from '../input/InputTypes';
import type { InputManager } from '../input/InputManager';
import type { PhysicsBody } from '../physics/PhysicsBody';
import type { CollisionEvent } from '../physics/PhysicsWorld';
import type { SoundId } from '../audio/SoundIds';
import type { QualityProfile } from '../performance/GraphicsQuality';
import type { MatchFormat } from '../scoring/RoundManager';
import type { GameSession } from './GameSession';
import type { GameStatus } from './GameLifecycle';

export type { GameDefinition, GameStatus };
export type { GameMode };
export type GameDifficulty = Difficulty;
export type { PhysicsBody, CollisionEvent };
/** Real games plus the developer-only engine playground, which is never in the registry. */
export type EngineGameId = GameId | 'enginePlayground';
export type PlayerId = 'p1' | 'p2';
export const PLAYER_IDS: readonly PlayerId[] = ['p1', 'p2'];

export type GamePlayer = {
  id: PlayerId;
  name: string;
  avatar: AvatarId;
  colorId: PlayerColorId;
  /** Resolved hex colour, ready for drawing. */
  color: string;
  isAI: boolean;
};

export type GameConfiguration<O extends MatchOptions = MatchOptions> = {
  gameId: EngineGameId;
  mode: GameMode;
  difficulty: GameDifficulty;
  options: O;
  players: readonly [GamePlayer, GamePlayer];
  format: MatchFormat;
  /** Seeds every random decision so a match can be replayed. */
  seed: number;
  /** Per-round time limit in seconds. Absent or 0 means untimed. */
  timeLimitSec?: number;
  countdownSec?: number;
  /** Seconds the round-result overlay stays before the next round. */
  roundOverSec?: number;
};

/** Everything a player can do with a finger, already attributed to a player. */
export type GameInput =
  | { type: 'axis'; player: PlayerId; x: number; y: number }
  | { type: 'button'; player: PlayerId; id: string; pressed: boolean }
  | { type: 'tap'; player: PlayerId; x: number; y: number; id?: number }
  | { type: 'drag'; player: PlayerId; x: number; y: number; dx: number; dy: number; phase: 'start' | 'move' | 'end'; /** Which finger, when several are down. */ id?: number; /** An 'end' caused by cancelling (pause, backgrounding) rather than lifting a finger. */ cancelled?: boolean }
  | { type: 'swipe'; player: PlayerId; dx: number; dy: number; speed: number }
  | { type: 'hold'; player: PlayerId; id: string; durationMs: number };

export type GameEvent<T extends string = string, P = undefined> = P extends undefined ? { type: T } : { type: T; payload: P };

export type RoundOutcome = { winner: PlayerId | 'draw'; reason?: string };

/** Per-session services handed to a game module. */
export type EngineContext<E = never> = {
  readonly config: GameConfiguration;
  readonly rng: SeededRandom;
  readonly input: InputManager;
  /** Simulation seconds since the match started (excludes pauses and countdowns). */
  readonly time: number;
  readonly round: number;
  emit: (event: E) => void;
  /** Score points. Pass an `eventId` for anything that could fire twice. */
  score: (player: PlayerId, points?: number, eventId?: string) => boolean;
  endRound: (outcome: RoundOutcome) => void;
  feedback: (event: GameFeedbackEvent) => void;
  /** Play a specific sound. `volume` is 0..1 (use impact strength); respects the sound setting and per-sound cooldowns. */
  sound: (id: SoundId, volume?: number) => void;
  /** Start (on) or stop (off) a looping sound such as a hum. Loops stop by themselves on pause, round end and exit. */
  loop: (id: SoundId, on: boolean, volume?: number, rate?: number) => void;
  /** Trigger a haptic pulse (respects the vibration setting and a global cooldown). */
  haptic: (strength: 'light' | 'medium' | 'heavy') => void;
  /** Bring back rounds already played when an unfinished match is restored (only valid before play begins). */
  restoreRounds?: (winners: readonly (PlayerId | 'draw')[]) => void;
};

export type GameFeedbackEvent =
  | 'buttonPress' | 'collision' | 'score' | 'roundStart' | 'countdownTick'
  | 'roundEnd' | 'win' | 'lose' | 'draw';

export interface GameRules<S> {
  /** Checked every simulation step while playing. Return an outcome to end the round. */
  evaluate(state: Readonly<S>, ctx: { scores: readonly [number, number]; time: number; round: number; config: GameConfiguration; overtime: boolean }): RoundOutcome | null;
}

export type RenderContext = {
  /** Logical arena size the game was authored in. */
  width: number;
  height: number;
  /** Interpolation factor between the previous and current simulation state. */
  alpha: number;
  quality: QualityProfile;
  /** Simulation time in seconds, for cosmetic animation. */
  time: number;
};

export interface GameRenderer<S> {
  draw(canvas: SkCanvas, state: Readonly<S>, rc: RenderContext): void;
  /** Release any cached graphics resources. */
  dispose?(): void;
}

export interface GameLifecycle {
  readonly status: GameStatus;
  start(): void;
  pause(): void;
  resume(): void;
  restart(): void;
  dispose(): void;
}

/** What every game module implements. S = state, A = turn actions, E = game events. */
export interface GameEngine<S, A = never, E = never, C extends GameConfiguration = GameConfiguration> {
  /** Returns a message when the configuration is unusable, otherwise null. */
  validateConfig(config: C): string | null;
  createInitialState(config: C, ctx: EngineContext<E>): S;
  /** Discrete input (taps, buttons, drags). Continuous input can instead be polled from `ctx.input`. */
  handleInput(state: S, input: GameInput, ctx: EngineContext<E>): void;
  /** One fixed simulation step (real-time games). */
  update?(state: S, dt: number, ctx: EngineContext<E>): void;
  /** Apply a turn-based action (turn-based games). */
  applyAction?(state: S, action: A, ctx: EngineContext<E>): void;
  /** Reset in place for a new round. */
  resetRound(state: S, ctx: EngineContext<E>): void;
  /** Free anything the state owns. */
  dispose?(state: S): void;
}

export type ControlsProps = { session: GameSession<any, any, any, any>; input: InputManager };

export interface GameModule<S, A = never, E = never, C extends GameConfiguration = GameConfiguration>
  extends GameEngine<S, A, E, C> {
  id: EngineGameId;
  timing: GameTiming;
  logicalSize: { width: number; height: number };
  rules: GameRules<S>;
  renderer: GameRenderer<S>;
  createAI?(config: C, rng: SeededRandom): AIController<S> | null;
  /** Touch zones for the full-surface input layer, per orientation. */
  createZones?(orientation: 'portrait' | 'landscape', config?: C): ControlZone[];
  /** Game-specific on-screen controls, drawn over the canvas. */
  Controls?: ComponentType<ControlsProps>;
  /** Fit the canvas between the on-screen control bands (bottom for one player, top and bottom for two) so nothing overlaps. */
  reserveControlBands?: boolean;
  /** Whether to run the simulation loop. Turn-based games render on demand instead. */
  continuous?: boolean;
  /** Sudden-death seconds played when a timed round ends level. Omit for no overtime (a level round is a draw). */
  overtimeSec?: number;
  /** Match statistics reported with the final result. Accumulate across rounds in state. */
  getStats?(state: Readonly<S>): Record<string, number>;
}

export type SessionSnapshot = {
  id: string;
  status: GameStatus;
  scores: readonly [number, number];
  round: number;
  roundsWon: readonly [number, number];
  timeLeft: number | null;
  countdown: number | null;
  elapsed: number;
  overtime: boolean;
};
