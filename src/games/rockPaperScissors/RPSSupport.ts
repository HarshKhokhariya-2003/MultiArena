import type { Difficulty, MatchOptions, MatchSummary } from '../registry/gameTypes';
import { isAILevel, type AILevel } from './RPSAI';
import { isAllowed, isChoice, tallyHistory, type Choice, type RoundRecord, type Variant } from './RPSRules';

export const HAND_SETS = ['classic', 'gloves', 'robot', 'gauntlet', 'cartoon', 'cyber'] as const;
export type HandSet = (typeof HAND_SETS)[number];
export const ENVIRONMENTS = ['classic', 'boxing', 'lab', 'medieval', 'neon', 'space'] as const;
export type EnvId = (typeof ENVIRONMENTS)[number];
export type SelectMode = 'private' | 'opposing';
export type Motion = 'full' | 'quick';
export const BEST_OF_VALUES = [3, 5, 7, 11, 0] as const;

export type RPSSettings = {
  variant: Variant; bestOf: number; level: AILevel; select: SelectMode; timerSec: 0 | 5 | 10;
  hands: HandSet; env: EnvId; motion: Motion;
};

const pickStr = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T => (typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback);
const asNum = (v: unknown): number | null => { const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN; return Number.isFinite(n) ? n : null; };

/** Parses the registry options defensively. Anything missing or unknown falls back to a default. */
export function parseRPSOptions(options: MatchOptions | undefined, difficulty: Difficulty): RPSSettings {
  const o = options ?? {};
  const bo = asNum(o.bestOf);
  const timer = asNum(o.timer);
  const levelFromDifficulty: AILevel = difficulty === 'easy' ? 'easy' : difficulty === 'hard' ? 'hard' : 'medium';
  return {
    variant: pickStr(o.variant, ['standard', 'advanced'] as const, 'standard'),
    bestOf: bo !== null && (BEST_OF_VALUES as readonly number[]).includes(bo) ? bo : 3,
    level: isAILevel(o.level) ? o.level : levelFromDifficulty,
    select: pickStr(o.select, ['private', 'opposing'] as const, 'private'),
    timerSec: timer === 5 ? 5 : timer === 10 ? 10 : 0,
    hands: pickStr(o.hands, HAND_SETS, 'classic'),
    env: pickStr(o.env, ENVIRONMENTS, 'classic'),
    motion: pickStr(o.motion, ['full', 'quick'] as const, 'full'),
  };
}

export const RPS_SAVE_KEY = 'rps';
/** Signature of everything that must match for a save to be resumable. */
export const configSignature = (mode: 'ai' | 'local', s: RPSSettings): string => `${mode}|${s.variant}|${s.bestOf}|${mode === 'ai' ? s.level : s.select}`;

export type RPSSave = { v: 1; sig: string; history: Array<[Choice, Choice]>; savedAt: number };

/** Only completed rounds are ever saved: there is deliberately no field for a pending, unrevealed choice. */
export function makeRPSSave(sig: string, history: ReadonlyArray<RoundRecord>, now = Date.now()): RPSSave {
  return { v: 1, sig, history: history.map(r => [r.p1, r.p2] as [Choice, Choice]), savedAt: now };
}

/** Validates a stored save for the given configuration. Returns the completed-round history, or null when unusable. */
export function restoreRPS(raw: unknown, sig: string, variant: Variant, bestOf: number): RoundRecord[] | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (r.v !== 1 || r.sig !== sig || !Array.isArray(r.history) || r.history.length > 400) return null;
  const history: RoundRecord[] = [];
  for (const e of r.history) {
    if (!Array.isArray(e) || e.length !== 2 || !isChoice(e[0]) || !isChoice(e[1])) return null;
    if (!isAllowed(variant, e[0]) || !isAllowed(variant, e[1])) return null;
    history.push({ p1: e[0], p2: e[1] });
  }
  // A save of a match that was already decided is not resumable.
  const t = tallyHistory(history);
  if (bestOf > 0 && Math.max(t.p1, t.p2) >= Math.ceil(bestOf / 2)) return null;
  if (history.length === 0) return null;
  return history;
}

export const RPS_STAT_KEYS = ['roundWins', 'roundLosses', 'draws', 'longestStreak', 'rock', 'paper', 'scissors', 'lizard', 'spock'] as const;

/** Statistics of the first (human) player, derived from the completed history. */
export function statsFromHistory(history: ReadonlyArray<RoundRecord>): Record<(typeof RPS_STAT_KEYS)[number], number> {
  const t = tallyHistory(history);
  const s = { roundWins: t.p1, roundLosses: t.p2, draws: t.draws, longestStreak: t.longestStreak, rock: 0, paper: 0, scissors: 0, lizard: 0, spock: 0 };
  for (const r of history) s[r.p1]++;
  return s;
}

export function buildSummary(history: ReadonlyArray<RoundRecord>, winner: 'p1' | 'p2' | 'draw', durationSec: number, reason: MatchSummary['reason']): MatchSummary {
  const t = tallyHistory(history);
  return { winner, scores: [t.p1, t.p2], roundsWon: [t.p1, t.p2], roundCount: t.decisive, durationSec, reason, stats: statsFromHistory(history) };
}
