import { DEFAULT_TARGET_PARAMS, type TargetParams } from './modes/TargetRush';
import type { PlayMode } from './QuickTapTypes';

/** What a finished stage reports. Reaction metrics are zero when no valid reaction was measured. */
export type StageMetrics = {
  /** Rounds won against the ghost. */
  wins: number;
  avgReaction: number;
  taps: number;
  /** Raw score (targets, precision). */
  score: number;
  /** Score divided by the base value of every positive target in the stage's schedule. */
  scorePct: number;
  accuracy: number;
  combo: number;
};
export type Metric = keyof StageMetrics;
export type Cond = { metric: Metric; op: '>=' | '<='; value: number };

export type StageSpec = {
  mode: PlayMode;
  label: string;
  rounds?: number;
  durationSec?: number;
  /** Duel and Colour Reflex: the ghost's reaction time in ms. */
  ghostMs?: number;
  /** Speed Tap ghost rate, taps per second. */
  ghostRate?: number;
  target?: Partial<TargetParams>;
  extraItems?: number;
  boost?: number;
  pass: Cond[];
  /** Extra conditions for the second and third star (checked in addition to `pass`). */
  stars: [Cond[], Cond[]];
};

export type ChallengeLevel = { id: number; name: string; tier: 1 | 2 | 3 | 4 | 5; stages: StageSpec[] };

const ge = (metric: Metric, value: number): Cond => ({ metric, op: '>=', value });
const le = (metric: Metric, value: number): Cond => ({ metric, op: '<=', value });

export function meets(m: StageMetrics, c: Cond): boolean {
  const v = m[c.metric];
  if (c.metric === 'avgReaction' && v <= 0) return false;
  return c.op === '>=' ? v >= c.value : v <= c.value;
}
export const meetsAll = (m: StageMetrics, cs: readonly Cond[]): boolean => cs.every(c => meets(m, c));

/** 0 = not passed, 1..3 stars. */
export function starsForStage(stage: StageSpec, m: StageMetrics): 0 | 1 | 2 | 3 {
  if (!meetsAll(m, stage.pass)) return 0;
  if (meetsAll(m, stage.stars[1])) return 3;
  if (meetsAll(m, stage.stars[0])) return 2;
  return 1;
}
/** A level passes when every stage passes; its stars are the lowest stage rating. */
export function starsForLevel(level: ChallengeLevel, metrics: readonly StageMetrics[]): 0 | 1 | 2 | 3 {
  let min: 0 | 1 | 2 | 3 = 3;
  level.stages.forEach((s, i) => { const r = metrics[i] ? starsForStage(s, metrics[i]) : 0; if (r < min) min = r; });
  return min;
}

// ---- stage builders (all numbers are explicit per level below) ----
const duel = (rounds: number, ghostMs: number, label = 'Beat the ghost'): StageSpec => {
  const need = Math.floor(rounds / 2) + 1;
  return { mode: 'duel', label, rounds, ghostMs, pass: [ge('wins', need)], stars: [[ge('wins', Math.min(rounds, need + 1))], [ge('wins', rounds), le('avgReaction', ghostMs - 80)]] };
};
const color = (rounds: number, ghostMs: number, extraItems: number, label = 'Match the shape'): StageSpec => {
  const need = Math.floor(rounds / 2) + 1;
  return { mode: 'color', label, rounds, ghostMs, extraItems, pass: [ge('wins', need)], stars: [[ge('wins', Math.min(rounds, need + 1))], [ge('wins', rounds)]] };
};
const speed = (durationSec: number, pass: number, two: number, three: number, label = 'Tap tap tap'): StageSpec => ({
  mode: 'speed', label, durationSec, ghostRate: pass,
  pass: [ge('taps', Math.round(pass * durationSec))], stars: [[ge('taps', Math.round(two * durationSec))], [ge('taps', Math.round(three * durationSec))]],
});
const target = (durationSec: number, params: Partial<TargetParams>, pass: [number, number], two: [number, number], three: [number, number], label = 'Clear the field'): StageSpec => ({
  mode: 'target', label, durationSec, target: params,
  pass: [ge('scorePct', pass[0]), ge('accuracy', pass[1])], stars: [[ge('scorePct', two[0]), ge('accuracy', two[1])], [ge('scorePct', three[0]), ge('accuracy', three[1])]],
});
const precision = (rounds: number, boost: number, passAcc: number, pass: number, two: number, three: number, label = 'Hit the zone'): StageSpec => ({
  mode: 'precision', label, rounds, boost,
  pass: [ge('accuracy', passAcc), ge('score', pass * rounds)], stars: [[ge('score', two * rounds)], [ge('score', three * rounds)]],
});
const T = (o: Partial<TargetParams>): Partial<TargetParams> => o;

const L = (id: number, name: string, tier: ChallengeLevel['tier'], ...stages: StageSpec[]): ChallengeLevel => ({ id, name, tier, stages });

export const CHALLENGE_LEVELS: readonly ChallengeLevel[] = [
  // Tier 1: basic reaction duels against a ghost with a fixed time.
  L(1, 'First Signal', 1, duel(3, 700)),
  L(2, 'Steady Hands', 1, duel(3, 650)),
  L(3, 'Sharp Eyes', 1, duel(3, 600)),
  L(4, 'Ghost Rider', 1, duel(5, 560)),
  L(5, 'Heartbeat', 1, duel(5, 520)),
  L(6, 'Lightning Rod', 1, duel(5, 470)),
  L(7, 'Blink', 1, duel(5, 410)),
  L(8, 'Flash Finish', 1, duel(5, 350)),
  // Tier 2: speed and accuracy.
  L(9, 'Warm Up', 2, speed(5, 3.5, 4.8, 6.2)),
  L(10, 'Finger Drum', 2, speed(8, 4, 5.4, 6.8)),
  L(11, 'Rapid Fire', 2, speed(10, 4.5, 5.9, 7.2)),
  L(12, 'Machine Gun', 2, speed(10, 5, 6.4, 7.6)),
  L(13, 'Bullseye', 2, precision(5, 0, 0.6, 40, 62, 90)),
  L(14, 'Steady Aim', 2, precision(5, 1, 0.6, 45, 64, 92)),
  L(15, 'Sweet Spot', 2, precision(7, 2, 0.62, 45, 60, 88)),
  L(16, 'Needle Thread', 2, precision(7, 3, 0.62, 45, 62, 88)),
  // Tier 3: several targets at once. Score thresholds are fractions of the stage's base point total (combos can exceed 1).
  L(17, 'Pop Up', 3, target(20, T({ maxConcurrent: 2, movingRate: 0.1, distractorRate: 0, gapStart: 900 }), [0.5, 0.6], [0.9, 0.8], [1.2, 0.9])),
  L(18, 'Double Trouble', 3, target(20, T({ maxConcurrent: 3, movingRate: 0.2, distractorRate: 0, gapStart: 800 }), [0.55, 0.6], [0.95, 0.8], [1.2, 0.9])),
  L(19, 'Moving Day', 3, target(25, T({ maxConcurrent: 3, movingRate: 0.3, distractorRate: 0, gapStart: 750, speed: 1.1 }), [0.6, 0.62], [1.0, 0.8], [1.25, 0.9])),
  L(20, 'Crowded Sky', 3, target(25, T({ maxConcurrent: 4, movingRate: 0.3, distractorRate: 0, gapStart: 700, speed: 1.1 }), [0.65, 0.62], [1.0, 0.8], [1.3, 0.9])),
  L(21, 'Gold Rush', 3, target(30, T({ maxConcurrent: 4, movingRate: 0.25, bonusRate: 0.14, distractorRate: 0.06, gapStart: 700 }), [0.7, 0.65], [1.05, 0.8], [1.35, 0.9])),
  L(22, 'Shrinking Violet', 3, target(30, T({ maxConcurrent: 4, shrinkRate: 0.3, movingRate: 0.2, distractorRate: 0.06, gapStart: 680, lifeStart: 2100 }), [0.75, 0.65], [1.1, 0.8], [1.4, 0.9])),
  L(23, 'Swarm', 3, target(30, T({ maxConcurrent: 5, movingRate: 0.3, distractorRate: 0.08, gapStart: 620, speed: 1.2 }), [0.8, 0.68], [1.1, 0.8], [1.45, 0.9])),
  L(24, 'Storm Front', 3, target(30, T({ maxConcurrent: 5, movingRate: 0.35, shrinkRate: 0.2, distractorRate: 0.1, gapStart: 580, speed: 1.3 }), [0.85, 0.7], [1.15, 0.8], [1.5, 0.9])),
  // Tier 4: distractors and timing.
  L(25, 'Decoys', 4, target(30, T({ maxConcurrent: 3, distractorRate: 0.22, movingRate: 0.15, gapStart: 800 }), [0.8, 0.65], [1.05, 0.8], [1.3, 0.9])),
  L(26, 'Look Twice', 4, target(30, T({ maxConcurrent: 4, distractorRate: 0.3, movingRate: 0.2, gapStart: 720 }), [0.85, 0.65], [1.1, 0.8], [1.35, 0.9])),
  L(27, 'Trap Door', 4, target(30, T({ maxConcurrent: 4, distractorRate: 0.34, shrinkRate: 0.2, gapStart: 700 }), [0.9, 0.7], [1.15, 0.8], [1.45, 0.9])),
  L(28, 'Minefield', 4, target(30, T({ maxConcurrent: 5, distractorRate: 0.4, movingRate: 0.25, gapStart: 650, speed: 1.2 }), [0.95, 0.7], [1.2, 0.8], [1.5, 0.9])),
  L(29, 'Colour Match', 4, color(5, 950, 0)),
  L(30, 'Shape Shifter', 4, color(5, 880, 1)),
  L(31, 'Moving Zone', 4, precision(7, 4, 0.5, 30, 50, 80)),
  L(32, 'Razor Edge', 4, precision(9, 5, 0.4, 20, 45, 75)),
  // Tier 5: mixed.
  L(33, 'Combo Opener', 5, duel(5, 400, 'Stage 1'), speed(8, 5, 6, 7, 'Stage 2')),
  L(34, 'Two Step', 5, speed(10, 5.5, 6.6, 7.4, 'Stage 1'), target(20, T({ maxConcurrent: 3, distractorRate: 0.1 }), [0.8, 0.65], [1.1, 0.8], [1.5, 0.9], 'Stage 2')),
  L(35, 'Think Fast', 5, color(5, 820, 1, 'Stage 1'), precision(5, 2, 0.6, 45, 65, 90, 'Stage 2')),
  L(36, 'Hazard Pay', 5, target(25, T({ maxConcurrent: 4, distractorRate: 0.3, movingRate: 0.2 }), [0.85, 0.65], [1.2, 0.8], [1.4, 0.9], 'Stage 1'), duel(5, 380, 'Stage 2')),
  L(37, 'Triple Threat', 5, speed(10, 5.8, 6.8, 7.5, 'Stage 1'), precision(7, 3, 0.6, 45, 62, 85, 'Stage 2'), duel(5, 390, 'Stage 3')),
  L(38, 'Overload', 5, color(7, 780, 2, 'Stage 1'), target(30, T({ maxConcurrent: 5, distractorRate: 0.3, movingRate: 0.3, speed: 1.2 }), [0.9, 0.68], [1.2, 0.8], [1.5, 0.9], 'Stage 2')),
  L(39, 'Gauntlet', 5, precision(7, 4, 0.5, 30, 50, 80, 'Stage 1'), speed(10, 6, 7, 7.8, 'Stage 2'), color(5, 760, 2, 'Stage 3')),
  L(40, 'Grand Final', 5, duel(7, 370, 'Stage 1'), target(30, T({ maxConcurrent: 5, distractorRate: 0.28, movingRate: 0.3, speed: 1.25 }), [0.95, 0.7], [1.25, 0.8], [1.5, 0.9], 'Stage 2'), color(7, 740, 2, 'Stage 3'), precision(9, 4, 0.45, 25, 45, 75, 'Stage 4')),
];

export const findChallenge = (id: number): ChallengeLevel | null => CHALLENGE_LEVELS.find(l => l.id === id) ?? null;

/** Effective target parameters for a stage. */
export const stageTargetParams = (s: StageSpec): TargetParams => ({ ...DEFAULT_TARGET_PARAMS, ...(s.target ?? {}) });

/** Highest level a player may start, given the highest completed one. */
export const unlockedLevel = (completed: number): number => Math.min(CHALLENGE_LEVELS.length, Math.max(0, Math.floor(completed)) + 1);

export function describeCond(c: Cond): string {
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  switch (c.metric) {
    case 'wins': return `win ${c.value} round${c.value === 1 ? '' : 's'}`;
    case 'avgReaction': return `average under ${c.value} ms`;
    case 'taps': return `${c.value} taps`;
    case 'score': return `score ${c.value}`;
    case 'scorePct': return `${pct(c.value)} of the available points`;
    case 'accuracy': return `${pct(c.value)} accuracy`;
    case 'combo': return `combo ${c.value}`;
  }
}
export const describeStage = (s: StageSpec): string => s.pass.map(describeCond).join(' and ');
