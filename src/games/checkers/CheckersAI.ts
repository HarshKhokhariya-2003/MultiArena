import { SeededRandom } from '../shared/ai/SeededRandom';
import { evaluateCheckers } from './CheckersEvaluation';
import { applyMove, legalMoves } from './CheckersRules';
import type { CheckersMove, CheckersPosition, Variant } from './CheckersTypes';

export const CK_MATE = 100000;
export type CheckersDifficulty = 'beginner' | 'easy' | 'medium' | 'hard' | 'expert';

export interface CheckersProfile {
  /** Search depth in plies, per variant (10×10 branches far more, so it is searched shallower). */
  depth: Record<Variant, number>;
  timeMs: number;
  maxNodes: number;
  variation: number;
  blunder: number;
}

/** Uncalibrated strength settings. No rating is claimed. Every level still obeys mandatory captures: it only ever picks from legal moves. */
export const CHECKERS_PROFILES: Record<CheckersDifficulty, CheckersProfile> = {
  beginner: { depth: { american: 1, international: 1 }, timeMs: 200, maxNodes: 3000, variation: 160, blunder: 0.3 },
  easy: { depth: { american: 2, international: 2 }, timeMs: 350, maxNodes: 12000, variation: 90, blunder: 0.1 },
  medium: { depth: { american: 5, international: 3 }, timeMs: 700, maxNodes: 80000, variation: 25, blunder: 0 },
  hard: { depth: { american: 9, international: 5 }, timeMs: 1000, maxNodes: 220000, variation: 0, blunder: 0 },
  expert: { depth: { american: 14, international: 8 }, timeMs: 2200, maxNodes: 700000, variation: 0, blunder: 0 },
};

export interface CheckersSearchResult { move: CheckersMove; score: number; depth: number; nodes: number; elapsedMs: number; evaluated: boolean }
export interface CancelToken { cancelled: boolean }

const Z_LO = new Int32Array(5 * 100); const Z_HI = new Int32Array(5 * 100);
{ const r = new SeededRandom(0xBADC0DE); for (let i = 0; i < Z_LO.length; i++) { Z_LO[i] = (r.next() * 4294967296) | 0; Z_HI[i] = (r.next() * 4294967296) | 0; } }
export function hashCheckers(pos: CheckersPosition): number {
  let lo = pos.turn === 1 ? 0 : 0x2545f491; let hi = pos.turn === 1 ? 0 : 0x4f6cdd1d;
  const b = pos.board;
  for (let i = 0; i < b.length; i++) { const v = b[i]; if (v !== 0) { const k = (v + 2) * 100 + i; lo ^= Z_LO[k]; hi ^= Z_HI[k]; } }
  return (lo >>> 0) * 2097152 + (hi >>> 11);
}

interface Entry { depth: number; score: number; flag: 0 | 1 | 2; best: number }

class Searcher {
  nodes = 0; stopped = false;
  private tt = new Map<number, Entry>();
  private path: number[] = [];
  constructor(private readonly token: CancelToken, private readonly deadline: number, private readonly maxNodes: number, private readonly seen: ReadonlyMap<number, number>) {}

  private tick(): void {
    if ((this.nodes & 511) !== 0) return;
    if (this.token.cancelled || Date.now() > this.deadline || this.nodes >= this.maxNodes) this.stopped = true;
  }

  negamax(pos: CheckersPosition, depth: number, alpha: number, beta: number, ply: number, qd: number): number {
    this.nodes++; this.tick();
    if (this.stopped) return 0;
    const moves = legalMoves(pos);
    if (moves.length === 0) return -CK_MATE + ply;
    const key = hashCheckers(pos);
    if (ply > 0 && ((this.seen.get(key) ?? 0) >= 1 || this.path.includes(key))) return 0;
    const forced = moves[0].captures.length > 0;
    if (depth <= 0) {
      // Never stop in the middle of a forced capture exchange: look a few more plies while captures are mandatory.
      if (!forced || qd <= 0) return evaluateCheckers(pos);
      depth = 1; qd--;
    }
    const entry = this.tt.get(key);
    if (entry && entry.depth >= depth && ply > 0) {
      if (entry.flag === 0) return entry.score;
      if (entry.flag === 1 && entry.score >= beta) return entry.score;
      if (entry.flag === 2 && entry.score <= alpha) return entry.score;
    }
    // ordering: previous best first, then longer captures, then advancing moves
    const order = moves.map((m, i) => ({ m, w: (entry && entry.best === i ? 1e6 : 0) + m.captures.length * 100 + (m.promoted ? 50 : 0) }));
    order.sort((a, b) => b.w - a.w);
    const origAlpha = alpha; let best = -CK_MATE; let bestIdx = 0;
    this.path.push(key);
    for (let i = 0; i < order.length; i++) {
      const score = -this.negamax(applyMove(pos, order[i].m), depth - 1, -beta, -alpha, ply + 1, qd);
      if (this.stopped) { this.path.pop(); return 0; }
      if (score > best) { best = score; bestIdx = moves.indexOf(order[i].m); }
      if (score > alpha) alpha = score;
      if (alpha >= beta) break;
    }
    this.path.pop();
    if (this.tt.size > 100_000) this.tt.clear();
    this.tt.set(key, { depth, score: best, flag: best <= origAlpha ? 2 : best >= beta ? 1 : 0, best: bestIdx });
    return best;
  }
}

const yieldNow = (): Promise<void> => new Promise(res => setTimeout(res, 0));

/**
 * Iterative-deepening alpha-beta search over complete turns (a whole capture sequence is one move). Yields to the event loop
 * between root moves, honours time/node budgets, and returns null when cancelled. Weaker levels pick among near-equal moves
 * or occasionally a random legal move; they never play an illegal move or skip a mandatory capture.
 */
export async function searchCheckers(pos: CheckersPosition, level: CheckersDifficulty | CheckersProfile, token: CancelToken, rng: SeededRandom, seen: ReadonlyMap<number, number> = new Map()): Promise<CheckersSearchResult | null> {
  const profile = typeof level === 'string' ? CHECKERS_PROFILES[level] : level;
  const t0 = Date.now();
  const root = legalMoves(pos);
  if (root.length === 0) return null;
  if (root.length === 1) return { move: root[0], score: 0, depth: 0, nodes: 0, elapsedMs: 0, evaluated: false };
  if (profile.blunder > 0 && rng.chance(profile.blunder)) return { move: rng.pick(root), score: 0, depth: 0, nodes: 0, elapsedMs: Date.now() - t0, evaluated: false };
  const s = new Searcher(token, t0 + profile.timeMs, profile.maxNodes, seen);
  const varied = profile.variation > 0;
  const maxDepth = profile.depth[pos.variant];
  let ordered = root.slice().sort((a, b) => b.captures.length - a.captures.length);
  let best: Array<{ move: CheckersMove; score: number }> | null = null; let reached = 0;
  for (let depth = 1; depth <= maxDepth; depth++) {
    const scored: Array<{ move: CheckersMove; score: number }> = [];
    let alpha = -CK_MATE; let lastYield = Date.now();
    for (const m of ordered) {
      const lo = varied ? alpha - profile.variation - 1 : alpha;
      const score = -s.negamax(applyMove(pos, m), depth - 1, -CK_MATE, -lo, 1, 4);
      if (token.cancelled) return null;
      if (s.stopped) break;
      scored.push({ move: m, score });
      if (score > alpha) alpha = score;
      if (Date.now() - lastYield > 8) { await yieldNow(); lastYield = Date.now(); if (token.cancelled) return null; }
    }
    if (s.stopped || scored.length < ordered.length) { if (!best && scored.length) { best = scored.sort((a, b) => b.score - a.score); reached = depth; } break; }
    best = scored.sort((a, b) => b.score - a.score); reached = depth;
    ordered = best.map(x => x.move);
    if (Math.abs(best[0].score) > CK_MATE - 1000) break;
    if (Date.now() - t0 > profile.timeMs * 0.6) break;
    await yieldNow();
    if (token.cancelled) return null;
  }
  if (token.cancelled) return null;
  if (!best) return { move: root[0], score: 0, depth: 0, nodes: s.nodes, elapsedMs: Date.now() - t0, evaluated: false };
  let pick = best[0];
  if (varied) pick = rng.pick(best.filter(x => x.score >= best![0].score - profile.variation));
  return { move: pick.move, score: pick.score, depth: reached, nodes: s.nodes, elapsedMs: Date.now() - t0, evaluated: true };
}

export function hashHistoryCheckers(positions: readonly CheckersPosition[]): Map<number, number> {
  const m = new Map<number, number>();
  for (const p of positions) { const h = hashCheckers(p); m.set(h, (m.get(h) ?? 0) + 1); }
  return m;
}
