import type { SeededRandom } from '../ai/SeededRandom';
import type { SearchBudget } from './SearchBudget';
import type { TranspositionTable } from './TranspositionTable';

/** Score of a forced win. Heuristic scores must stay well below this. */
export const MATE = 100000;
const INF = 1e9;
const MATE_BAND = 1000;

/** What the searcher needs to know about a game position. Moves are plain integers chosen by the game. */
export interface SearchGame {
  /** Side to move (1 or 2). */
  readonly toMove: 1 | 2;
  /** Candidate moves, best-looking first. May be a pruned list; it must contain every forced move. */
  moves(ply: number, depthLeft: number): number[];
  make(move: number): void;
  unmake(): void;
  /** After a move: the score for the side now to move if the game is over (-(MATE-ply) when the previous mover won, 0 for a draw), else null. */
  terminalScore(ply: number): number | null;
  /** Heuristic value for the side to move. */
  evaluate(): number;
  hashLo(): number;
  hashHi(): number;
}

export type RootScore = { move: number; score: number };
export type SearchResult = {
  move: number;
  score: number;
  /** Deepest depth that finished completely. */
  depth: number;
  nodes: number;
  timeMs: number;
  /** The search stopped early (budget or cancel); the move is the best completed one. */
  interrupted: boolean;
  cancelled: boolean;
  ranked: RootScore[];
};

type Ctx = { g: SearchGame; budget: SearchBudget; tt: TranspositionTable | null; aborted: boolean };

function* negamax(c: Ctx, depth: number, alpha: number, beta: number, ply: number): Generator<void, number> {
  const g = c.g;
  const alpha0 = alpha;
  let ttMove = -1;
  let lo = 0; let hi = 0;
  if (c.tt) {
    lo = g.hashLo(); hi = g.hashHi();
    const e = c.tt.probe(lo, hi);
    if (e) {
      ttMove = e.move;
      if (e.depth >= depth) {
        let s = e.score;
        if (s > MATE - MATE_BAND) s -= ply; else if (s < -MATE + MATE_BAND) s += ply;
        if (e.flag === 0) return s;
        if (e.flag === 1 && s > alpha) alpha = s; else if (e.flag === 2 && s < beta) beta = s;
        if (alpha >= beta) return s;
      }
    }
  }
  const moves = g.moves(ply, depth);
  if (moves.length === 0) return 0;
  if (ttMove >= 0) {
    const i = moves.indexOf(ttMove);
    if (i > 0) { moves.splice(i, 1); moves.unshift(ttMove); }
  }
  let best = -INF;
  let bestMove = moves[0];
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    const b = c.budget;
    b.nodes++;
    if ((b.nodes & b.yieldMask) === 0) {
      if (b.exceeded()) { c.aborted = true; return 0; }
      yield;
      if (b.cancelled) { c.aborted = true; return 0; }
    }
    g.make(m);
    let s: number;
    const t = g.terminalScore(ply + 1);
    if (t !== null) s = -t;
    else if (depth <= 1) s = -g.evaluate();
    else {
      s = -(yield* negamax(c, depth - 1, -beta, -alpha, ply + 1));
      if (c.aborted) { g.unmake(); return 0; }
    }
    g.unmake();
    if (s > best) { best = s; bestMove = m; }
    if (s > alpha) alpha = s;
    if (alpha >= beta) break;
  }
  if (c.tt) {
    const flag: 0 | 1 | 2 = best <= alpha0 ? 2 : best >= beta ? 1 : 0;
    let s = best;
    if (s > MATE - MATE_BAND) s += ply; else if (s < -MATE + MATE_BAND) s -= ply;
    c.tt.store(lo, hi, depth, s, flag, bestMove);
  }
  return best;
}

export type SearchOptions = {
  maxDepth: number;
  tt?: TranspositionTable | null;
  /** When set, moves tied for best are picked at random (so play varies), at the cost of searching tied moves exactly. */
  random?: SeededRandom | null;
  /** The move to play if not even depth 1 finishes. */
  fallback?: number;
};

/**
 * Iterative deepening with alpha-beta pruning. Each finished depth improves the answer; if the budget runs out or the
 * search is cancelled mid-depth, the best completed result is returned (never an unfinished guess).
 */
export function* iterativeDeepening(g: SearchGame, budget: SearchBudget, opts: SearchOptions): Generator<void, SearchResult> {
  const c: Ctx = { g, budget, tt: opts.tt ?? null, aborted: false };
  const rootMoves = g.moves(0, opts.maxDepth);
  const out: SearchResult = { move: opts.fallback ?? (rootMoves.length > 0 ? rootMoves[0] : -1), score: 0, depth: 0, nodes: 0, timeMs: 0, interrupted: false, cancelled: false, ranked: [] };
  if (rootMoves.length === 0) return out;
  let order = rootMoves.slice();
  const maxDepth = Math.min(opts.maxDepth, budget.cfg.maxDepth);
  for (let depth = 1; depth <= maxDepth; depth++) {
    let alpha = -INF;
    const beta = INF;
    const scores: RootScore[] = [];
    let bestScore = -INF;
    for (let i = 0; i < order.length; i++) {
      const m = order[i];
      g.make(m);
      let s: number;
      const t = g.terminalScore(1);
      if (t !== null) s = -t;
      else if (depth <= 1) s = -g.evaluate();
      else {
        // Searching tied moves exactly (window just below the best) lets equal moves be told apart when randomising.
        const a = opts.random && bestScore > -INF ? bestScore - 1 : alpha;
        s = -(yield* negamax(c, depth - 1, -beta, -a, 1));
      }
      g.unmake();
      if (c.aborted) break;
      scores.push({ move: m, score: s });
      if (budget.exceeded()) { c.aborted = true; yield; break; }
      yield;
      if (s > bestScore) bestScore = s;
      if (s > alpha) alpha = s;
      budget.nodes++;
    }
    const interrupted = c.aborted;
    if (scores.length > 0) {
      // A partly finished depth is usable: the previous best was searched first, so the best of the finished moves is at least as good.
      let top = -INF;
      for (const r of scores) if (r.score > top) top = r.score;
      if (!interrupted || top >= out.score || depth === 1) {
        const tied = scores.filter(r => r.score === top);
        out.move = opts.random && tied.length > 1 ? tied[Math.floor(opts.random.next() * tied.length)].move : tied[0].move;
        out.score = top;
        if (!interrupted) out.depth = depth;
        out.ranked = scores.slice().sort((x, y) => y.score - x.score);
      }
    }
    if (interrupted) { out.interrupted = true; break; }
    // Re-order the root: best first, so the next depth starts with the previous answer.
    order = scores.slice().sort((x, y) => y.score - x.score).map(r => r.move);
    if (out.score >= MATE - MATE_BAND || out.score <= -MATE + MATE_BAND) break; // a forced result: deeper search cannot change it
    if (budget.exceeded()) { out.interrupted = depth < maxDepth; break; }
    yield;
  }
  out.cancelled = budget.cancelled;
  out.nodes = budget.nodes;
  out.timeMs = budget.elapsedMs;
  return out;
}
