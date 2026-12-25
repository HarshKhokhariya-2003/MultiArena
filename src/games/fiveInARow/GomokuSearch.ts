import type { SeededRandom } from '../shared/ai/SeededRandom';
import type { AIMove, AIPlan, DifficultyProfile } from '../shared/strategyAI/AIPlan';
import { iterativeDeepening, type SearchResult } from '../shared/strategyAI/Negamax';
import { SearchBudget } from '../shared/strategyAI/SearchBudget';
import type { TranspositionTable } from '../shared/strategyAI/TranspositionTable';
import { WindowSearchGame, type WindowEvalOptions } from '../shared/strategyAI/WindowSearchGame';
import type { BoardRules, PlayerNo } from '../shared/turnBased/BoardTypes';
import { otherNo } from '../shared/turnBased/BoardTypes';
import { analyzeCell, Pat } from './GomokuPatterns';

/** Windows of five: the more of one colour with none of the other, the better. Open runs have more windows, so they count more. */
export const GOMOKU_WINDOWS: WindowEvalOptions = { windowWeight: [0, 2, 24, 260, 3200, 0], cellWeight: null, playableThreat: 0, moveLimit: 0 };
const EVAL_CAP = 50000;
const RADIUS = 2;

export type Candidate = { cell: number; attack: number; defence: number; five: boolean; blocksFive: boolean; score: number; fourThree: boolean; doubleThree: boolean; doubleFour: boolean };

/** Every empty square within two squares of a stone, ranked by what a stone there would do for each side. */
export function rankCandidates(rules: BoardRules, board: Readonly<Int8Array>, me: PlayerNo, defenceWeight = 0.9): Candidate[] {
  const { width: w, height: h, exact } = rules.config;
  const foe = otherNo(me);
  const out: Candidate[] = [];
  const seen = new Uint8Array(w * h);
  let any = false;
  for (let i = 0; i < board.length; i++) {
    if (board[i] === 0) continue;
    any = true;
    const r0 = Math.floor(i / w); const c0 = i % w;
    for (let dr = -RADIUS; dr <= RADIUS; dr++) {
      for (let dc = -RADIUS; dc <= RADIUS; dc++) {
        const r = r0 + dr; const c = c0 + dc;
        if (r < 0 || r >= h || c < 0 || c >= w) continue;
        const cell = r * w + c;
        if (board[cell] !== 0 || seen[cell]) continue;
        seen[cell] = 1;
        const a = analyzeCell(board, w, h, cell, me, exact);
        const d = analyzeCell(board, w, h, cell, foe, exact);
        out.push({ cell, attack: a.score, defence: d.score, five: a.five, blocksFive: d.five, score: a.score + d.score * defenceWeight, fourThree: a.fourThree, doubleThree: a.doubleThree, doubleFour: a.doubleFour });
      }
    }
  }
  if (!any) {
    const mid = Math.floor(h / 2) * w + Math.floor(w / 2);
    out.push({ cell: mid, attack: 0, defence: 0, five: false, blocksFive: false, score: 0, fourThree: false, doubleThree: false, doubleFour: false });
  }
  out.sort((x, y) => y.score - x.score || x.cell - y.cell);
  return out;
}

/** Alpha-beta position for Five in a Row. Quiet moves come from the ranked candidates; a win or a forced block replaces the whole list. */
export class GomokuSearchGame extends WindowSearchGame {
  private readonly near: Int16Array;
  private readonly height: number;
  constructor(rules: BoardRules, board: Readonly<Int8Array>, toMove: PlayerNo) {
    super(rules, board, toMove, GOMOKU_WINDOWS);
    this.height = rules.config.height;
    this.near = new Int16Array(this.cells);
    for (let i = 0; i < board.length; i++) if (board[i] !== 0) this.bump(i, 1);
  }

  private bump(cell: number, d: number): void {
    const w = this.w; const h = this.height;
    const r0 = Math.floor(cell / w); const c0 = cell % w;
    for (let dr = -RADIUS; dr <= RADIUS; dr++) {
      const r = r0 + dr; if (r < 0 || r >= h) continue;
      for (let dc = -RADIUS; dc <= RADIUS; dc++) {
        const c = c0 + dc; if (c < 0 || c >= w) continue;
        this.near[r * w + c] += d;
      }
    }
  }

  override make(move: number): void { super.make(move); this.bump(this.stack[this.stack.length - 1].cell, 1); }
  override unmake(): void { const cell = this.stack[this.stack.length - 1].cell; this.bump(cell, -1); super.unmake(); }

  protected override justWon(): boolean {
    if (!this.lastWin) return false;
    const e = this.stack[this.stack.length - 1];
    const mover: PlayerNo = this.toMove === 1 ? 2 : 1;
    const res = this.rules.result(this.board, e.cell, mover);
    return res !== null && res.winner === mover;
  }

  override evaluate(): number { const v = super.evaluate(); return v > EVAL_CAP ? EVAL_CAP : v < -EVAL_CAP ? -EVAL_CAP : v; }

  override moves(ply = 0, depthLeft = 1): number[] {
    const { width: w, height: h, exact } = this.rules.config;
    const me = this.toMove; const foe = otherNo(me);
    if (this.filled === 0) return [Math.floor(h / 2) * w + Math.floor(w / 2)];
    const cands: { cell: number; score: number }[] = [];
    const blocks: number[] = [];
    for (let cell = 0; cell < this.cells; cell++) {
      if (this.board[cell] !== 0 || this.near[cell] === 0) continue;
      const a = analyzeCell(this.board, w, h, cell, me, exact);
      if (a.five) return [cell];
      const d = analyzeCell(this.board, w, h, cell, foe, exact);
      if (d.five) { blocks.push(cell); continue; }
      cands.push({ cell, score: a.score + d.score * 0.9 });
    }
    if (blocks.length > 0) return blocks;
    cands.sort((x, y) => y.score - x.score || x.cell - y.cell);
    const width = ply === 0 ? 14 : ply < 3 ? 9 : 6;
    const limit = depthLeft <= 1 ? Math.min(width, 5) : width;
    const out: number[] = [];
    for (let i = 0; i < cands.length && i < limit; i++) out.push(cands[i].cell);
    return out;
  }
}

export type GomokuPlanArgs = { rules: BoardRules; board: Readonly<Int8Array>; toMove: PlayerNo; profile: DifficultyProfile; rng: SeededRandom; tt: TranspositionTable | null; now?: () => number };

/** Choose a Five in a Row move: take a win, stop a loss, otherwise play from the ranked moves (easy) or search (medium, hard). */
export function planGomoku(a: GomokuPlanArgs): AIPlan {
  const { rules, board, toMove, profile, rng } = a;
  const budget = new SearchBudget(profile.budget, a.now);
  function* run(): Generator<void, AIMove> {
    const { width: w, height: h } = rules.config;
    const ranked = rankCandidates(rules, board, toMove);
    if (ranked.length === 0) return { move: -1, kind: 'random' };
    let empty = true;
    for (let i = 0; i < board.length; i++) if (board[i] !== 0) { empty = false; break; }
    if (empty) {
      const mid = Math.floor(h / 2) * w + Math.floor(w / 2);
      const jitter = profile.useSearch ? [0, 1, -1, w, -w][Math.floor(rng.next() * 5)] : [0, 1, -1, w, -w, w + 1, -w - 1][Math.floor(rng.next() * 7)];
      return { move: mid + jitter, kind: 'opening' };
    }
    const win = ranked.find(c => c.five);
    if (win && rng.chance(profile.winChance)) return { move: win.cell, kind: 'win' };
    const block = ranked.find(c => c.blocksFive);
    if (block && rng.chance(profile.blockChance)) return { move: block.cell, kind: 'block' };
    yield;
    if (!profile.useSearch) {
      // Easy: usually one of the better-looking moves, sometimes just a move near the stones.
      if (rng.chance(0.3)) return { move: ranked[Math.floor(rng.next() * Math.min(ranked.length, 12))].cell, kind: 'random' };
      const top = ranked.slice(0, Math.min(4, ranked.length));
      return { move: top[Math.floor(rng.next() * top.length)].cell, kind: 'search' };
    }
    const g = new GomokuSearchGame(rules, board, toMove);
    const res: SearchResult = yield* iterativeDeepening(g, budget, { maxDepth: profile.budget.maxDepth, tt: a.tt, random: profile.randomTies ? rng : null, fallback: ranked[0].cell });
    let move = res.move;
    let kind: AIMove['kind'] = 'search';
    if (profile.mistakeRate > 0 && res.ranked.length > 1 && !win && !block && rng.chance(profile.mistakeRate)) {
      const pool = res.ranked.slice(1, Math.max(2, profile.mistakeTop));
      move = pool[Math.floor(rng.next() * pool.length)].move;
      kind = 'mistake';
    }
    return { move, kind, search: res };
  }
  return { gen: run(), budget };
}

/** A plain-language reason for a move, from the pattern it makes (and the ones it stops). */
export function explainGomoku(rules: BoardRules, board: Readonly<Int8Array>, player: PlayerNo, move: number, search?: SearchResult): string {
  const { width: w, height: h, exact } = rules.config;
  const a = analyzeCell(board, w, h, move, player, exact);
  const d = analyzeCell(board, w, h, move, otherNo(player), exact);
  if (a.five) return 'This move makes five in a row and wins.';
  if (d.five) return 'Your opponent was one move from five here. This blocks it.';
  if (a.openFour || a.doubleFour) return 'This makes an open four (or two fours at once). Your opponent cannot stop both ends, so it wins next turn.';
  if (a.fourThree) return 'This makes a four and an open three at the same time: your opponent must block the four, then you extend the three.';
  if (a.doubleThree) return 'This makes two open threes at once. Your opponent can only answer one of them.';
  if (d.openFour || d.doubleFour || d.fourThree) return 'Your opponent had a strong attacking point here. This takes it away.';
  if (d.doubleThree) return 'Your opponent could have made two open threes here. This takes that point.';
  if (a.fours > 0) return 'This makes a four. Your opponent has to block it right away, which gives you the initiative.';
  if (a.openThrees > 0) return 'This makes an open three, which threatens to become an open four next turn.';
  if (d.openThrees > 0) return 'This stops an open three from your opponent while building your own position.';
  if (search && search.depth >= 2) return `After looking ${search.depth} moves ahead, this keeps the most open lines for you and the fewest for your opponent.`;
  return 'This builds a connected shape with room to grow in several directions.';
}
export { Pat };
