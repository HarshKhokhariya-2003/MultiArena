import type { MatchOptions } from '../registry/gameTypes';
import type { GameConfiguration } from '../shared/core/GameTypes';
import { AIR_HOCKEY_THEME_IDS, type AirHockeyThemeId } from './AirHockeyThemes';

export type AirHockeyPhysicsParams = {
  puckRadius: number;
  puckMass: number;
  strikerRadius: number;
  /** Effective mass of a striker in a hit. A striker is kinematic; this sets how much of its speed it hands the puck. */
  strikerMass: number;
  /** Constant slow-down of the puck (units / s^2): it eventually stops. */
  puckFriction: number;
  /** Proportional slow-down (1/s): air resistance on the puck. */
  puckDamping: number;
  /** Coefficient of restitution for puck/striker hits. */
  strikerRestitution: number;
  wallRestitution: number;
  postRestitution: number;
  maxPuckSpeed: number;
  maxStrikerSpeed: number;
  strikerAccel: number;
  /** Largest speed change one hit may give the puck. */
  maxHitImpulse: number;
  goalWidth: number;
  postRadius: number;
  /** Seconds the puck waits, frozen, before play resumes after a goal. */
  restartDelay: number;
  /** Seconds a goal stays on screen before the restart delay. */
  goalDelay: number;
  /** Seconds a puck may rest in one half before it is passed to the other half (a shot clock, so play never stalls). */
  restLimit: number;
};

export const DEFAULT_AIR_HOCKEY_PHYSICS: AirHockeyPhysicsParams = {
  puckRadius: 13,
  puckMass: 0.4,
  strikerRadius: 27,
  strikerMass: 3,
  puckFriction: 9,
  puckDamping: 0.3,
  strikerRestitution: 0.92,
  wallRestitution: 0.9,
  postRestitution: 0.85,
  maxPuckSpeed: 1150,
  maxStrikerSpeed: 1500,
  strikerAccel: 15000,
  maxHitImpulse: 1250,
  goalWidth: 116,
  postRadius: 7,
  restartDelay: 1.3,
  goalDelay: 1.2,
  restLimit: 6,
};

export const GOAL_TARGETS = [3, 5, 7, 10] as const;
export const TIME_LIMITS = [0, 60, 90, 120] as const;
export const ROUND_COUNTS = [1, 3, 5] as const;
export const SENSITIVITIES = { low: 0.75, normal: 1, high: 1.35 } as const;
export type SensitivityId = keyof typeof SENSITIVITIES;
export type ControlMode = 'relative' | 'direct';

export type AirHockeySettings = {
  targetGoals: number;
  /** 0 means untimed. */
  timeLimit: number;
  rounds: number;
  theme: AirHockeyThemeId;
  sensitivity: number;
  controlMode: ControlMode;
  difficulty: GameConfiguration['difficulty'];
  physics: AirHockeyPhysicsParams;
};

/** Sudden-death seconds when a timed round ends level. If nobody scores in this time, the round is a draw. */
export const OVERTIME_SEC = 30;

const num = (o: MatchOptions, k: string): number | undefined => (typeof o[k] === 'number' && Number.isFinite(o[k]) ? (o[k] as number) : undefined);
const str = (o: MatchOptions, k: string): string | undefined => (typeof o[k] === 'string' ? (o[k] as string) : undefined);

export function validateAirHockeyOptions(o: MatchOptions): string | null {
  const g = num(o, 'pointsToWin');
  if (g !== undefined && !(GOAL_TARGETS as readonly number[]).includes(g)) return `Unsupported goal target: ${g}`;
  const t = num(o, 'timeLimit');
  if (t !== undefined && !(TIME_LIMITS as readonly number[]).includes(t)) return `Unsupported match time: ${t}`;
  const r = num(o, 'bestOf');
  if (r !== undefined && !(ROUND_COUNTS as readonly number[]).includes(r)) return `Unsupported round count: ${r}`;
  const th = str(o, 'theme');
  if (th !== undefined && !(AIR_HOCKEY_THEME_IDS as readonly string[]).includes(th)) return `Unknown table theme: ${th}`;
  const s = str(o, 'sensitivity');
  if (s !== undefined && !(s in SENSITIVITIES)) return `Unknown sensitivity: ${s}`;
  const c = str(o, 'control');
  if (c !== undefined && c !== 'relative' && c !== 'direct') return `Unknown control mode: ${c}`;
  return null;
}

export function resolveAirHockeySettings(config: Pick<GameConfiguration, 'options' | 'difficulty'>, physics: Partial<AirHockeyPhysicsParams> = {}): AirHockeySettings {
  const o = config.options;
  const sens = (str(o, 'sensitivity') ?? 'normal') as SensitivityId;
  return {
    targetGoals: num(o, 'pointsToWin') ?? 7,
    timeLimit: num(o, 'timeLimit') ?? 0,
    rounds: num(o, 'bestOf') ?? 1,
    theme: (str(o, 'theme') ?? 'classic') as AirHockeyThemeId,
    sensitivity: SENSITIVITIES[sens] ?? 1,
    controlMode: (str(o, 'control') ?? 'relative') as ControlMode,
    difficulty: config.difficulty,
    physics: { ...DEFAULT_AIR_HOCKEY_PHYSICS, ...physics },
  };
}
