import { SeededRandom } from '../shared/ai/SeededRandom';
import { evaluate, PIECE_VALUE } from './ChessEvaluation';
import { applyMove, inCheck, kingSquare, isAttacked, legalMoves, pseudoLegalMoves } from './ChessRules';
import { opposite, type Move, type Position } from './ChessTypes';

export const MATE = 100000;
export const isMateScore = (s: number): boolean => Math.abs(s) > MATE - 1000;

export type ChessDifficulty = 'beginner' | 'easy' | 'medium' | 'hard' | 'expert';

/**
 * How each level searches. Strength comes from search depth and a time budget; the weaker levels additionally choose among
 * near-equal moves and sometimes pick a plain legal move. No Elo rating is claimed for any level: they are uncalibrated.
 */
export interface SearchProfile {
  maxDepth: number;
  timeMs: number;
  maxNodes: number;
  /** Pick uniformly among root moves scoring within this many centipawns of the best (0 = always the best). */
  variation: number;
  /** Chance of ignoring the search and playing a random legal move (never an illegal one). */
  blunder: number;
  quiescence: boolean;
}

export const CHESS_PROFILES: Record<ChessDifficulty, SearchProfile> = {
  beginner: { maxDepth: 1, timeMs: 250, maxNodes: 4000, variation: 140, blunder: 0.22, quiescence: false },
  easy: { maxDepth: 2, timeMs: 400, maxNodes: 20000, variation: 70, blunder: 0.07, quiescence: true },
  medium: { maxDepth: 3, timeMs: 700, maxNodes: 90000, variation: 22, blunder: 0, quiescence: true },
  hard: { maxDepth: 6, timeMs: 1000, maxNodes: 220000, variation: 0, blunder: 0, quiescence: true },
  expert: { maxDepth: 9, timeMs: 2200, maxNodes: 600000, variation: 0, blunder: 0, quiescence: true },
};

export interface SearchResult {
  move: Move;
  /** Centipawns from the mover's view; mate scores are +/-(MATE - ply). */
  score: number;
  depth: number;
  nodes: number;
  elapsedMs: number;
  /** True if the result is a real searched evaluation (false for a deliberate random blunder). */
  evaluated: boolean;
}

export interface CancelToken { cancelled: boolean }

// ---- hashing -------------------------------------------------------------------------------------------------------
const Z_LO = new Int32Array(13 * 64); const Z_HI = new Int32Array(13 * 64);
{
  const r = new SeededRandom(0xC0FFEE);
  for (let i = 0; i < Z_LO.length; i++) { Z_LO[i] = (r.next() * 4294967296) | 0; Z_HI[i] = (r.next() * 4294967296) | 0; }
}
const Z_SIDE_LO = (new SeededRandom(7).next() * 4294967296) | 0;
function hashPos(pos: Position): number {
  let lo = pos.turn === 'w' ? 0 : Z_SIDE_LO; let hi = pos.turn === 'w' ? 0 : 0x5bd1e995;
  const b = pos.board;
  for (let i = 0; i < 64; i++) { const v = b[i]; if (v !== 0) { const k = (v + 6) * 64 + i; lo ^= Z_LO[k]; hi ^= Z_HI[k]; } }
  lo ^= pos.castling * 0x9e3779b1; hi ^= (pos.ep + 1) * 0x85ebca6b;
  return (lo >>> 0) * 2097152 + (hi >>> 11);
}

interface TTEntry { depth: number; score: number; flag: 0 | 1 | 2; from: number; to: number; promo: number }
const TT_LIMIT = 120_000;

class Searcher {
  nodes = 0;
  stopped = false;
  private tt = new Map<number, TTEntry>();
  private killers: Array<[number, number]> = [];
  private history = new Int32Array(64 * 64);
  private readonly start = Date.now();
  private path: number[] = [];
  constructor(private readonly profile: SearchProfile, private readonly token: CancelToken, private readonly seen: ReadonlyMap<number, number>, private readonly deadline: number) {
    for (let i = 0; i < 80; i++) this.killers.push([-1, -1]);
  }

  private check(): void {
    if ((this.nodes & 1023) !== 0) return;
    if (this.token.cancelled || Date.now() > this.deadline || this.nodes >= this.profile.maxNodes) this.stopped = true;
  }

  private order(pos: Position, moves: Move[], ttMove: TTEntry | undefined, ply: number): number[] {
    const scores = moves.map(m => {
      if (ttMove && ttMove.from === m.from && ttMove.to === m.to && ttMove.promo === m.promo) return 2_000_000;
      let s = 0;
      if (m.captured) s = 1_000_000 + PIECE_VALUE[m.captured] * 10 - PIECE_VALUE[m.piece];
      if (m.promo) s += 900_000 + PIECE_VALUE[m.promo];
      if (!m.captured) {
        const k = this.killers[ply];
        if (k && (k[0] === (m.from << 6 | m.to) || k[1] === (m.from << 6 | m.to))) s += 800_000;
        else s += this.history[m.from * 64 + m.to];
      }
      return s;
    });
    const idx = moves.map((_, i) => i).sort((a, b) => scores[b] - scores[a]);
    return idx;
  }

  private quiesce(pos: Position, alpha: number, beta: number, qd: number): number {
    this.nodes++; this.check();
    if (this.stopped) return 0;
    const stand = evaluate(pos.board, pos.turn === 'w');
    if (stand >= beta || qd <= 0) return stand;
    if (stand > alpha) alpha = stand;
    const me = pos.turn;
    const moves = pseudoLegalMoves(pos).filter(m => m.captured || m.promo === 5);
    moves.sort((a, b) => (PIECE_VALUE[b.captured] * 10 - PIECE_VALUE[b.piece]) - (PIECE_VALUE[a.captured] * 10 - PIECE_VALUE[a.piece]));
    for (const m of moves) {
      if (stand + PIECE_VALUE[m.captured] + 200 < alpha && !m.promo) continue; // delta pruning
      const next = applyMove(pos, m);
      const k = kingSquare(next.board, me);
      if (isAttacked(next.board, k, opposite(me))) continue;
      const score = -this.quiesce(next, -beta, -alpha, qd - 1);
      if (this.stopped) return 0;
      if (score >= beta) return score;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  negamax(pos: Position, depth: number, alpha: number, beta: number, ply: number): number {
    this.nodes++; this.check();
    if (this.stopped) return 0;
    const key = hashPos(pos);
    if (ply > 0) {
      if (pos.halfmove >= 100) return 0;
      if ((this.seen.get(key) ?? 0) >= 1 || this.path.includes(key)) return 0; // repetition = draw
    }
    const checked = inCheck(pos);
    if (checked) depth++;
    if (depth <= 0) return this.profile.quiescence ? this.quiesce(pos, alpha, beta, 6) : evaluate(pos.board, pos.turn === 'w');

    const entry = this.tt.get(key);
    if (entry && entry.depth >= depth && ply > 0) {
      if (entry.flag === 0) return entry.score;
      if (entry.flag === 1 && entry.score >= beta) return entry.score;
      if (entry.flag === 2 && entry.score <= alpha) return entry.score;
    }
    const me = pos.turn;
    const moves = pseudoLegalMoves(pos);
    const idx = this.order(pos, moves, entry, ply);
    const origAlpha = alpha;
    let best = -MATE; let bestMove: Move | null = null; let legal = 0;
    this.path.push(key);
    for (let n = 0; n < idx.length; n++) {
      const m = moves[idx[n]];
      const next = applyMove(pos, m);
      const k = kingSquare(next.board, me);
      if (isAttacked(next.board, k, opposite(me))) continue;
      legal++;
      let score: number;
      const quiet = !m.captured && !m.promo;
      if (legal > 4 && depth >= 3 && quiet && !checked) {
        score = -this.negamax(next, depth - 2, -alpha - 1, -alpha, ply + 1); // late-move reduction
        if (score > alpha && !this.stopped) score = -this.negamax(next, depth - 1, -beta, -alpha, ply + 1);
      } else score = -this.negamax(next, depth - 1, -beta, -alpha, ply + 1);
      if (this.stopped) { this.path.pop(); return 0; }
      if (score > best) { best = score; bestMove = m; }
      if (score > alpha) alpha = score;
      if (alpha >= beta) {
        if (quiet) {
          const code = m.from << 6 | m.to;
          const kl = this.killers[ply];
          if (kl && kl[0] !== code) { kl[1] = kl[0]; kl[0] = code; }
          this.history[m.from * 64 + m.to] += depth * depth;
        }
        break;
      }
    }
    this.path.pop();
    if (legal === 0) return checked ? -MATE + ply : 0; // mate scores prefer the shortest mate; stalemate is a draw
    if (this.tt.size > TT_LIMIT) this.tt.clear();
    const flag: 0 | 1 | 2 = best <= origAlpha ? 2 : best >= beta ? 1 : 0;
    this.tt.set(key, { depth, score: best, flag, from: bestMove ? bestMove.from : 0, to: bestMove ? bestMove.to : 0, promo: bestMove ? bestMove.promo : 0 });
    return best;
  }
}

const yieldNow = (): Promise<void> => new Promise(res => setTimeout(res, 0));

/**
 * Finds a move for the side to move. Iterative deepening with alpha-beta, a transposition table, killer/history ordering,
 * late-move reductions, check extensions and quiescence search. It yields to the event loop between root moves, so the UI
 * keeps drawing, and stops promptly (returning null) when `token.cancelled` is set.
 * `seen` maps position hashes already played in the game (see `hashHistory`) so repetition is scored as a draw.
 */
export async function searchBestMove(pos: Position, level: ChessDifficulty | SearchProfile, token: CancelToken, rng: SeededRandom, seen: ReadonlyMap<number, number> = new Map()): Promise<SearchResult | null> {
  const profile = typeof level === 'string' ? CHESS_PROFILES[level] : level;
  const t0 = Date.now();
  const rootMoves = legalMoves(pos);
  if (rootMoves.length === 0) return null;
  if (rootMoves.length === 1) return { move: rootMoves[0], score: 0, depth: 0, nodes: 0, elapsedMs: 0, evaluated: false };
  if (profile.blunder > 0 && rng.chance(profile.blunder)) {
    return { move: rng.pick(rootMoves), score: 0, depth: 0, nodes: 0, elapsedMs: Date.now() - t0, evaluated: false };
  }
  const s = new Searcher(profile, token, seen, t0 + profile.timeMs);
  const varied = profile.variation > 0;
  let best: { move: Move; score: number; all: Array<{ move: Move; score: number }> } | null = null;
  let ordered = rootMoves.slice().sort((a, b) => (b.captured * 10 - b.piece) - (a.captured * 10 - a.piece));
  let reached = 0;
  for (let depth = 1; depth <= profile.maxDepth; depth++) {
    const scored: Array<{ move: Move; score: number }> = [];
    let alpha = -MATE; let lastYield = Date.now();
    for (const m of ordered) {
      const next = applyMove(pos, m);
      // Varied levels keep a window `variation` wide below the best so near-equal moves get exact scores while clearly worse ones are cut off.
      const lo = varied ? alpha - profile.variation - 1 : alpha;
      const score = -s.negamax(next, depth - 1, -MATE, -lo, 1);
      if (token.cancelled) return null;
      if (s.stopped) break;
      scored.push({ move: m, score });
      if (score > alpha) alpha = score;
      if (Date.now() - lastYield > 8) { await yieldNow(); lastYield = Date.now(); if (token.cancelled) return null; }
    }
    if (s.stopped || scored.length < ordered.length) {
      // A partially searched iteration is only trusted for its best move when that move was searched first (the previous best).
      if (!best && scored.length) { scored.sort((a, b) => b.score - a.score); best = { move: scored[0].move, score: scored[0].score, all: scored }; reached = depth; }
      break;
    }
    scored.sort((a, b) => b.score - a.score);
    best = { move: scored[0].move, score: scored[0].score, all: scored };
    reached = depth;
    ordered = scored.map(x => x.move); // principal move first next iteration
    if (isMateScore(scored[0].score)) break;
    if (Date.now() - t0 > profile.timeMs * 0.6) break; // the next iteration would not finish
    await yieldNow();
    if (token.cancelled) return null;
  }
  if (token.cancelled) return null;
  if (!best) return { move: rootMoves[0], score: 0, depth: 0, nodes: s.nodes, elapsedMs: Date.now() - t0, evaluated: false };
  let pick = best.move; let score = best.score;
  if (varied) {
    const pool = best.all.filter(x => x.score >= best.score - profile.variation && !(isMateScore(best!.score) && !isMateScore(x.score)));
    const c = rng.pick(pool);
    pick = c.move; score = c.score;
  }
  return { move: pick, score, depth: reached, nodes: s.nodes, elapsedMs: Date.now() - t0, evaluated: true };
}

/** Hashes of every position already reached in a game, for the search's repetition detection. */
export function hashHistory(positions: readonly Position[]): Map<number, number> {
  const m = new Map<number, number>();
  for (const p of positions) { const h = hashPos(p); m.set(h, (m.get(h) ?? 0) + 1); }
  return m;
}
