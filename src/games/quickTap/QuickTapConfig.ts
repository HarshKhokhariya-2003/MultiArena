import type { Difficulty, MatchOptions } from '../registry/gameTypes';
import type { FalseStartRule, Motion, PlayMode, QtEnv, QtLevel, QtMode, QtOptions, SignalKind } from './QuickTapTypes';

export const QT_MODES: readonly QtMode[] = ['duel', 'speed', 'target', 'color', 'precision', 'challenge'];
export const QT_LEVELS: readonly QtLevel[] = ['beginner', 'easy', 'medium', 'hard', 'expert'];
export const QT_ENVS: readonly QtEnv[] = ['arcade', 'circuit', 'sports', 'space', 'factory', 'stage'];
export const QT_ENV_LABEL: Record<QtEnv, string> = { arcade: 'Classic Arcade', circuit: 'Neon Circuit', sports: 'Digital Sports Arena', space: 'Space Control', factory: 'Mechanical Factory', stage: 'Championship Stage' };
export const QT_LEVEL_LABEL: Record<QtLevel, string> = { beginner: 'Beginner', easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert' };
export const QT_MODE_LABEL: Record<QtMode, string> = { duel: 'Reaction Duel', speed: 'Speed Tap', target: 'Target Rush', color: 'Color Reflex', precision: 'Precision Tap', challenge: 'Solo Challenge' };

/** Reaction and timing constants shared by every reaction-style mode. */
export const TIMING = {
  /** A touch earlier than this after GO is anticipation, not a reaction. */
  floorMs: 80,
  /** Two reactions closer than this (about half a 60 Hz frame) are a tie. */
  tieMs: 8,
  penaltyMs: 400,
  delayMinMs: 1500,
  delayMaxMs: 5000,
  /** After the first valid tap, wait this long for a competitor whose touch event was delivered late. */
  settleMs: 50,
  /** No valid tap this long after GO voids the round. */
  goTimeoutMs: 5000,
  countdownStepMs: 700,
  countdownSteps: 3,
  betweenMs: 1500,
  /** Wrong tap lockout in Color Reflex. */
  lockMs: 700,
  /** After this many false starts in one replayed round the player loses it. */
  maxRedo: 3,
} as const;
export const COUNTDOWN_MS = TIMING.countdownStepMs * TIMING.countdownSteps;

/**
 * Simulated opponent tuning. Reaction ranges (ms) are tuning knobs, not human classifications. Everything below is only
 * ever sampled from the AI's own seeded generator from the moment a signal or target becomes active.
 */
export type AiProfile = {
  react: readonly [number, number];
  /** Taps per second range for Speed Tap. */
  tps: readonly [number, number];
  /** Extra seconds-to-recognise for a target, on top of `react`. */
  aimMs: readonly [number, number];
  /** Aim jitter in px (one standard deviation). */
  jitterPx: number;
  missRate: number;
  distractorRate: number;
  wrongColorRate: number;
  /** Std deviation of the Precision Tap timing error, ms. */
  precisionErrMs: number;
  /** Relative error when leading a moving target. */
  leadError: number;
  /** Minimum time between two target taps. */
  tapGapMs: number;
};
export const AI_PROFILES: Record<QtLevel, AiProfile> = {
  beginner: { react: [650, 1000], tps: [3.5, 4.6], aimMs: [120, 260], jitterPx: 34, missRate: 0.35, distractorRate: 0.4, wrongColorRate: 0.22, precisionErrMs: 150, leadError: 0.45, tapGapMs: 420 },
  easy: { react: [450, 750], tps: [4.6, 5.6], aimMs: [100, 220], jitterPx: 24, missRate: 0.25, distractorRate: 0.28, wrongColorRate: 0.15, precisionErrMs: 95, leadError: 0.32, tapGapMs: 330 },
  medium: { react: [300, 550], tps: [5.6, 6.8], aimMs: [80, 180], jitterPx: 16, missRate: 0.15, distractorRate: 0.16, wrongColorRate: 0.09, precisionErrMs: 58, leadError: 0.2, tapGapMs: 260 },
  hard: { react: [220, 400], tps: [6.8, 8.0], aimMs: [60, 140], jitterPx: 10, missRate: 0.08, distractorRate: 0.08, wrongColorRate: 0.05, precisionErrMs: 34, leadError: 0.12, tapGapMs: 200 },
  expert: { react: [160, 300], tps: [8.0, 9.0], aimMs: [40, 100], jitterPx: 5, missRate: 0.03, distractorRate: 0.03, wrongColorRate: 0.02, precisionErrMs: 18, leadError: 0.06, tapGapMs: 150 },
};

const isMode = (v: unknown): v is QtMode => QT_MODES.includes(v as QtMode);
const isLevel = (v: unknown): v is QtLevel => QT_LEVELS.includes(v as QtLevel);
const isEnv = (v: unknown): v is QtEnv => QT_ENVS.includes(v as QtEnv);
const num = (v: unknown, fallback: number): number => {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : fallback;
};
const oneOf = (v: number, allowed: readonly number[], fallback: number): number => (allowed.includes(v) ? v : fallback);

const DIFF_LEVEL: Record<Difficulty, QtLevel> = { easy: 'easy', medium: 'medium', hard: 'hard' };

/** Parses host options defensively. Unknown or missing values fall back to the defaults; `level` follows `difficulty` when absent. */
export function parseQuickTapOptions(options: MatchOptions | undefined, difficulty: Difficulty = 'medium'): QtOptions {
  const o = options ?? {};
  const falseStart: FalseStartRule = o.falseStart === 'penalty' || o.falseStart === 'redo' ? o.falseStart : 'lose';
  const signal: SignalKind = o.signal === 'audio' ? 'audio' : 'visual';
  const motion: Motion = o.motion === 'quick' ? 'quick' : 'full';
  return {
    mode: isMode(o.mode) ? o.mode : 'duel',
    level: isLevel(o.level) ? o.level : (DIFF_LEVEL[difficulty] ?? 'medium'),
    rounds: oneOf(num(o.rounds, 5), [3, 5, 7, 9], 5),
    duration: oneOf(num(o.duration, 10), [5, 10, 15, 30, 45, 60], 10),
    falseStart,
    signal,
    env: isEnv(o.env) ? o.env : 'arcade',
    motion,
  };
}

const SPEED_ALLOWED = [5, 10, 15, 30] as const;
const TARGET_ALLOWED = [30, 45, 60] as const;
/** The duration actually played: Speed Tap allows 5/10/15/30, Target Rush 30/45/60 (shorter picks are raised to 30, longer clamped). */
export function effectiveDuration(mode: PlayMode, duration: number): number {
  const snap = (allowed: readonly number[]) => allowed.reduce((best, d) => (Math.abs(d - duration) < Math.abs(best - duration) ? d : best), allowed[0]);
  if (mode === 'speed') return snap(SPEED_ALLOWED);
  if (mode === 'target') return snap(TARGET_ALLOWED);
  return duration;
}
