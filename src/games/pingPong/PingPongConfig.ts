import type { Difficulty, MatchOptions } from '../registry/gameTypes';
import type { GameConfiguration } from '../shared/core/GameTypes';
import { PING_PONG_THEME_IDS, type PingPongThemeId } from './PingPongThemes';

export type PingPongPhysicsParams = {
  ballRadius: number;
  ballMass: number;
  /** Speed of the first ball of a rally (logical units / s). */
  serveSpeed: number;
  minSpeed: number;
  maxSpeed: number;
  paddleWidth: number;
  paddleHeight: number;
  paddleMaxSpeed: number;
  /** Paddle acceleration (units / s^2). */
  paddleAccel: number;
  paddleRestitution: number;
  wallRestitution: number;
  /** Radians per (unit/s) of paddle velocity, converted to ball spin. */
  spinStrength: number;
  maxSpin: number;
  /** Exponential decay of spin (1/s). */
  spinDecay: number;
  /** Largest angle from the vertical a returned ball may leave at (radians). */
  maxBounceAngle: number;
  /** Smallest |vy| / speed the ball may ever have: stops endless horizontal rallies. */
  minVerticalFraction: number;
  /** Speed multiplier applied on every paddle hit during a rally. */
  rallyGain: number;
  /** Share of the paddle's own velocity added to the outgoing ball (0..1). */
  paddleInfluence: number;
  /** Seconds the ball waits at centre before each serve. */
  serveDelay: number;
  /** Seconds a scored point stays on screen before the next serve. */
  pointDelay: number;
};

export const DEFAULT_PING_PONG_PHYSICS: PingPongPhysicsParams = {
  ballRadius: 9,
  ballMass: 1,
  serveSpeed: 300,
  minSpeed: 240,
  maxSpeed: 760,
  paddleWidth: 78,
  paddleHeight: 14,
  paddleMaxSpeed: 950,
  paddleAccel: 9000,
  paddleRestitution: 1,
  wallRestitution: 1,
  spinStrength: 0.0016,
  maxSpin: 1.1,
  spinDecay: 1.1,
  maxBounceAngle: (58 * Math.PI) / 180,
  minVerticalFraction: 0.42,
  rallyGain: 1.045,
  paddleInfluence: 0.3,
  serveDelay: 0.9,
  pointDelay: 1.1,
};

export const TARGET_SCORES = [5, 7, 11] as const;
export const ROUND_COUNTS = [1, 3, 5] as const;
export const SENSITIVITIES = { low: 0.75, normal: 1, high: 1.35 } as const;
export type SensitivityId = keyof typeof SENSITIVITIES;
export type ControlMode = 'relative' | 'direct';

export type PingPongSettings = {
  targetScore: number;
  winByTwo: boolean;
  rounds: number;
  theme: PingPongThemeId;
  sensitivity: number;
  controlMode: ControlMode;
  difficulty: Difficulty;
  physics: PingPongPhysicsParams;
};

export const DEFAULTS = { targetScore: 7, winByTwo: false, rounds: 1, theme: 'classic' as PingPongThemeId, sensitivity: 'normal' as SensitivityId, control: 'relative' as ControlMode };

const num = (o: MatchOptions, k: string): number | undefined => (typeof o[k] === 'number' && Number.isFinite(o[k]) ? (o[k] as number) : undefined);
const str = (o: MatchOptions, k: string): string | undefined => (typeof o[k] === 'string' ? (o[k] as string) : undefined);

/** Returns a message when the options cannot start a match, otherwise null. Unknown values never fall back silently. */
export function validatePingPongOptions(o: MatchOptions): string | null {
  const t = num(o, 'pointsToWin');
  if (t !== undefined && !(TARGET_SCORES as readonly number[]).includes(t)) return `Unsupported target score: ${t}`;
  const r = num(o, 'bestOf');
  if (r !== undefined && !(ROUND_COUNTS as readonly number[]).includes(r)) return `Unsupported round count: ${r}`;
  const th = str(o, 'theme');
  if (th !== undefined && !(PING_PONG_THEME_IDS as readonly string[]).includes(th)) return `Unknown arena theme: ${th}`;
  const s = str(o, 'sensitivity');
  if (s !== undefined && !(s in SENSITIVITIES)) return `Unknown sensitivity: ${s}`;
  const c = str(o, 'control');
  if (c !== undefined && c !== 'relative' && c !== 'direct') return `Unknown control mode: ${c}`;
  const w = str(o, 'winByTwo');
  if (w !== undefined && w !== 'on' && w !== 'off') return `Unknown win-by-two value: ${w}`;
  return null;
}

/** Reads a validated configuration into typed settings, applying the documented defaults for absent options. */
export function resolvePingPongSettings(config: Pick<GameConfiguration, 'options' | 'difficulty'>, physics: Partial<PingPongPhysicsParams> = {}): PingPongSettings {
  const o = config.options;
  const sens = (str(o, 'sensitivity') ?? DEFAULTS.sensitivity) as SensitivityId;
  return {
    targetScore: num(o, 'pointsToWin') ?? DEFAULTS.targetScore,
    winByTwo: (str(o, 'winByTwo') ?? 'off') === 'on',
    rounds: num(o, 'bestOf') ?? DEFAULTS.rounds,
    theme: (str(o, 'theme') ?? DEFAULTS.theme) as PingPongThemeId,
    sensitivity: SENSITIVITIES[sens] ?? 1,
    controlMode: (str(o, 'control') ?? DEFAULTS.control) as ControlMode,
    difficulty: config.difficulty,
    physics: { ...DEFAULT_PING_PONG_PHYSICS, ...physics },
  };
}
