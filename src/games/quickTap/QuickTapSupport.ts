import type { MatchSummary } from '../registry/gameTypes';
import { TIMING } from './QuickTapConfig';
import { CHALLENGE_LEVELS, type ChallengeLevel, type StageMetrics } from './QuickTapChallenges';
import { mean, median } from './ReactionTimer';
import { PrecisionTap } from './modes/PrecisionTap';
import { SpeedTap } from './modes/SpeedTap';
import { TargetRush } from './modes/TargetRush';
import type { ModeCore, Owner, PlayMode, PlayerStats, SignalKind } from './QuickTapTypes';

/** The slice of useCasualStore the persistence helpers need, so tests can use a fake. */
export interface CasualLike {
  setRecord(key: string, value: number, lowerIsBetter: boolean): boolean;
  raiseProgress(key: string, value: number): void;
  pushHist(key: string, value: number): void;
}

/** Only measured reactions at or above the plausibility floor and below the timeout ever count. */
export const validReactions = (xs: readonly number[]): number[] => xs.filter(v => Number.isFinite(v) && v >= TIMING.floorMs && v <= TIMING.goTimeoutMs);

export const reactionRecordKey = (mode: PlayMode, signal: SignalKind): string => `qt.${mode}.${signal}.bestReaction`;
export const reactionHistKey = (signal: SignalKind): string => `qt.reaction.${signal}`;
export const speedRecordKey = (durationSec: number): string => `qt.speed.${durationSec}.taps`;
export const targetRecordKey = (durationSec: number): string => `qt.target.${durationSec}.score`;
export const PRECISION_RECORD_KEY = 'qt.precision.score';
export const LEVEL_PROGRESS_KEY = 'qt.level';
export const starsKey = (level: number): string => `qt.stars.${level}`;

/**
 * Pushes the reactions not yet stored to the history and returns the new cursor. Call it after each batch of events so the
 * history survives a quit mid-match. Reactions are kept per signal type: visual and audio never mix.
 */
export function flushReactions(store: CasualLike, signal: SignalKind, stats: PlayerStats, cursor: number): number {
  const all = stats.reactions;
  for (let i = cursor; i < all.length; i++) if (validReactions([all[i]]).length) store.pushHist(reactionHistKey(signal), Math.round(all[i]));
  return all.length;
}

export type RecordContext = { mode: PlayMode; signal: SignalKind; durationSec: number; owners: readonly Owner[] };

/** Stores personal bests for the owners that were people. Returns labels of the records that were beaten. */
export function storeRecords(store: CasualLike, core: ModeCore, ctx: RecordContext): string[] {
  const fresh: string[] = [];
  for (const o of ctx.owners) {
    const st = core.stats[o];
    if (ctx.mode === 'duel' || ctx.mode === 'color') {
      const v = validReactions(st.reactions);
      if (v.length && store.setRecord(reactionRecordKey(ctx.mode, ctx.signal), Math.round(Math.min(...v)), true)) fresh.push('Best reaction');
    } else if (ctx.mode === 'speed' && core.isOver() && st.taps > 0) {
      if (store.setRecord(speedRecordKey(ctx.durationSec), core.scores[o], false)) fresh.push('Most taps');
    } else if (ctx.mode === 'target' && core.isOver() && core.scores[o] > 0) {
      if (store.setRecord(targetRecordKey(ctx.durationSec), core.scores[o], false)) fresh.push('High score');
    } else if (ctx.mode === 'precision' && core.isOver() && core.scores[o] > 0) {
      if (store.setRecord(PRECISION_RECORD_KEY, core.scores[o], false)) fresh.push('High score');
    }
  }
  return Array.from(new Set(fresh));
}

/** Records a finished challenge level. Returns true when it unlocks progress or improves stars. */
export function storeChallenge(store: CasualLike, level: ChallengeLevel, stars: 0 | 1 | 2 | 3): void {
  if (stars <= 0) return;
  store.raiseProgress(LEVEL_PROGRESS_KEY, level.id);
  store.raiseProgress(starsKey(level.id), stars);
}

export const totalStars = (progress: Readonly<Record<string, number>>): number => CHALLENGE_LEVELS.reduce((a, l) => a + Math.max(0, Math.min(3, progress[starsKey(l.id)] ?? 0)), 0);

/** Combines per-player stats into the single set the result screen shows (one person: theirs; two: best / mean / max). */
export function summaryStats(core: ModeCore, owners: readonly Owner[], _durationSec: number): Record<string, number> {
  const picked = owners.map(o => ({ o, s: core.stats[o] }));
  const reactions = picked.flatMap(p => validReactions(p.s.reactions));
  const acc = (o: Owner): number => (core instanceof TargetRush ? core.accuracy(o) : core instanceof PrecisionTap ? core.accuracy(o) : 0);
  const accs = picked.map(p => acc(p.o)).filter(a => a > 0);
  const tps = core instanceof SpeedTap ? Math.max(0, ...picked.map(p => core.tapsPerSecond(p.o))) : 0;
  return {
    bestReaction: reactions.length ? Math.round(Math.min(...reactions)) : 0,
    avgReaction: reactions.length ? Math.round(mean(reactions)) : 0,
    medianReaction: reactions.length ? Math.round(median(reactions)) : 0,
    falseStarts: picked.reduce((a, p) => a + p.s.falseStarts, 0),
    tapsPerSecond: Math.round(tps * 100) / 100,
    targetAccuracy: accs.length ? Math.round(mean(accs) * 1000) / 1000 : 0,
    highestCombo: Math.max(0, ...picked.map(p => p.s.highestCombo)),
  };
}

export function buildMatchSummary(core: ModeCore, owners: readonly Owner[], durationSec: number, playedSec: number): MatchSummary {
  const r = core.result();
  return {
    winner: r.winner, scores: r.scores, roundsWon: r.roundsWon, roundCount: Math.max(1, r.roundCount), durationSec: Math.max(0, Math.round(playedSec)),
    reason: r.reason, stats: summaryStats(core, owners, durationSec),
  };
}

export const metricsLabel = (m: StageMetrics): string => `wins ${m.wins}, avg ${Math.round(m.avgReaction)} ms, taps ${m.taps}, score ${m.score}`;
