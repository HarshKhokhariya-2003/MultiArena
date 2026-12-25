import type { Difficulty, MatchOptions } from '../registry/gameTypes';
import { POOL_LEVELS, type PoolAiLevel } from './PoolAI';
import type { PoolState } from './PoolRules';
import { cloneBalls, makeBall } from './PoolPhysics';
import { findTable } from './PoolTables';
import { findCue } from './PoolCues';
import type { Aid, BallBody, PoolRuleset } from './PoolTypes';
import { SPORTS_SCHEMA_VERSION, type PoolSave } from '../../stores/useSportsStore';

export const LEVEL_NAMES: Record<PoolAiLevel, string> = { beginner: 'Beginner', easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert' };

export interface PoolSettings {
  ruleset: PoolRuleset;
  level: PoolAiLevel;
  table: string;
  cue: string;
  rounds: number;
  /** Seconds per shot, 0 = off. */
  timer: number;
  aid: Aid;
}

const asLevel = (v: unknown, d: Difficulty): PoolAiLevel => ((POOL_LEVELS as readonly unknown[]).includes(v) ? (v as PoolAiLevel) : d === 'hard' ? 'hard' : d === 'medium' ? 'medium' : 'easy');

export function parsePoolOptions(o: MatchOptions, d: Difficulty): PoolSettings {
  const rounds = typeof o.bestOf === 'number' && [1, 3, 5].includes(o.bestOf) ? o.bestOf : 1;
  const timer = typeof o.timer === 'number' && [0, 20, 30, 45, 60].includes(o.timer) ? o.timer : 0;
  const aid: Aid = o.aid === 'off' || o.aid === 'short' || o.aid === 'full' ? o.aid : 'standard';
  return {
    ruleset: o.ruleset === 'nine' ? 'nine' : 'eight',
    level: asLevel(o.level, d),
    table: findTable(o.table).id,
    cue: findCue(o.cue).id,
    rounds, timer, aid,
  };
}

export interface PoolStats { shots: number; pocketed: number; fouls: number; scratches: number; breaks: number; streak: number; best: number; accurate: number; total: [number, number] }
export const freshPoolStats = (): PoolStats => ({ shots: 0, pocketed: 0, fouls: 0, scratches: 0, breaks: 0, streak: 0, best: 0, accurate: 0, total: [0, 0] });

export function makePoolSave(sig: string, ruleset: PoolRuleset, balls: readonly BallBody[], st: PoolState, scores: [number, number], round: number, starter: 0 | 1, stats: PoolStats, seed: number): PoolSave {
  return {
    v: SPORTS_SCHEMA_VERSION, sig, ruleset,
    balls: balls.map(b => ({ id: b.id, x: b.x, y: b.y, status: b.status })),
    state: { current: st.current, onTable: st.onTable.slice(), groups: [st.groups[0], st.groups[1]], open: st.open, breakPending: st.breakPending, ballInHand: st.ballInHand, handZone: st.handZone, fouls: [st.fouls[0], st.fouls[1]], pushOutAvailable: st.pushOutAvailable, pushOutChoicePending: st.pushOutChoicePending, shots: st.shots },
    scores: [scores[0], scores[1]], round, starter, seed, savedAt: Date.now(),
    stats: { shots: stats.shots, pocketed: stats.pocketed, fouls: stats.fouls, scratches: stats.scratches, breaks: stats.breaks, streak: stats.streak, best: stats.best, accurate: stats.accurate, t0: stats.total[0], t1: stats.total[1] },
  };
}

export function restorePool(save: PoolSave): { balls: BallBody[]; state: PoolState } | null {
  const n = save.ruleset === 'eight' ? 16 : 10;
  const balls: BallBody[] = [];
  for (let i = 0; i < n; i++) {
    const s = save.balls.find(b => b.id === i);
    if (!s) return null;
    const b = makeBall(i, s.x, s.y); b.status = s.status; balls.push(b);
  }
  const g = save.state.groups as PoolState['groups'];
  const state: PoolState = {
    ruleset: save.ruleset, current: save.state.current, onTable: save.state.onTable.slice(), groups: [g[0], g[1]], open: save.state.open, breakPending: save.state.breakPending,
    ballInHand: save.state.ballInHand, handZone: save.state.handZone, winner: null, reason: '', fouls: [save.state.fouls[0], save.state.fouls[1]],
    pushOutAvailable: save.state.pushOutAvailable, pushOutChoicePending: save.state.pushOutChoicePending, shots: save.state.shots,
  };
  // Cross-check: the balls on the table must agree with the rules' view of the table.
  for (const b of balls) if ((b.status === 'live') !== state.onTable[b.id] && !(save.ruleset === 'nine' && b.id > 9)) { if (b.id !== 0) return null; }
  return { balls: cloneBalls(balls), state };
}
