import { SeededRandom } from '../ai/SeededRandom';
import { connectFourDef } from '../../connectFour/ConnectFourDef';
import { gomokuDef } from '../../fiveInARow/GomokuDef';
import { ticTacToeDef } from '../../ticTacToe/TicTacToeDef';
import type { DifficultyProfile } from '../strategyAI/AIPlan';
import { runToCompletion } from '../strategyAI/SearchTask';
import { TranspositionTable } from '../strategyAI/TranspositionTable';
import type { BoardGameDef } from '../turnBased/BoardGameTypes';
import { otherNo, type PlayerNo } from '../turnBased/BoardTypes';
import { boardConfig } from '../turnBased/testkit/boardHarness';

type Level = 'easy' | 'medium' | 'hard';
type Game = { def: BoardGameDef; id: 'ticTacToe' | 'connectFour' | 'fiveInARow'; options: Record<string, string | number>; cap?: (p: DifficultyProfile) => DifficultyProfile };

/** Two AIs play one round using only the public rules and each game's own planner. Every move is checked for legality. */
function play(g: Game, first: Level, second: Level, seed: number): { winner: number; moves: number; maxMs: number } {
  const settings = g.def.resolve(boardConfig(g.id, g.options, 'local', 'medium', 1, seed));
  const rules = g.def.createRules(settings);
  const board = rules.emptyBoard();
  const rng = new SeededRandom(seed);
  let toMove: PlayerNo = 1; let moves = 0; let maxMs = 0;
  for (; moves < rules.config.width * rules.config.height; moves++) {
    const level = toMove === 1 ? first : second;
    let profile = g.def.profile(settings, level);
    if (g.cap) profile = g.cap(profile);
    const plan = g.def.plan({ rules, board, toMove, profile, rng, tt: new TranspositionTable(30000), settings });
    const t0 = Date.now();
    const r = runToCompletion(plan.gen, plan.budget);
    maxMs = Math.max(maxMs, Date.now() - t0);
    expect(rules.isLegal(board, r.move)).toBe(true);
    const cell = rules.place(board, r.move, toMove);
    const res = rules.result(board, cell, toMove);
    if (res) return { winner: res.winner, moves: moves + 1, maxMs };
    toMove = otherNo(toMove);
  }
  return { winner: -1, moves, maxMs };
}

const ttt: Game = { def: ticTacToeDef, id: 'ticTacToe', options: { board: 'classic' } };
const c4: Game = { def: connectFourDef, id: 'connectFour', options: { board: 'classic' }, cap: p => ({ ...p, budget: { ...p.budget, maxMs: 250, maxDepth: Math.min(p.budget.maxDepth, 7) } }) };
const gomoku: Game = { def: gomokuDef, id: 'fiveInARow', options: { board: 'compact' }, cap: p => ({ ...p, budget: { ...p.budget, maxMs: 120, maxDepth: Math.min(p.budget.maxDepth, 4) } }) };

describe('AI vs AI self-play (a sanity check, not a proof of strength)', () => {
  it('Tic Tac Toe: Hard against Hard always draws; Hard never loses to Easy or Medium', () => {
    for (let s = 1; s <= 4; s++) expect(play(ttt, 'hard', 'hard', s).winner).toBe(0);
    for (let s = 1; s <= 12; s++) {
      expect(play(ttt, 'hard', 'easy', s).winner).not.toBe(2);
      expect(play(ttt, 'easy', 'hard', s).winner).not.toBe(1);
      expect(play(ttt, 'medium', 'hard', s).winner).not.toBe(1);
    }
  });
  it('Tic Tac Toe: Easy against Easy finishes, and sometimes someone wins', () => {
    const r = Array.from({ length: 12 }, (_, i) => play(ttt, 'easy', 'easy', i + 1));
    expect(r.every(x => x.winner >= 0)).toBe(true);
    expect(r.some(x => x.winner > 0)).toBe(true);
  });
  it('Tic Tac Toe 4×4 and 5×5: every level completes legal games', () => {
    for (const board of ['advanced', 'expert']) for (const lv of ['easy', 'medium', 'hard'] as Level[]) {
      const g: Game = { ...ttt, options: { board }, cap: p => ({ ...p, budget: { ...p.budget, maxMs: 120, maxDepth: Math.min(p.budget.maxDepth, 4) } }) };
      expect(play(g, lv, lv, 3).winner).toBeGreaterThanOrEqual(0);
    }
  });
  it('Connect Four: Hard beats Easy far more often than not', () => {
    let hardWins = 0;
    for (let s = 1; s <= 6; s++) { const r = play(c4, 'hard', 'easy', s); expect(r.winner).toBeGreaterThanOrEqual(0); if (r.winner === 1) hardWins++; }
    for (let s = 1; s <= 4; s++) { const r = play(c4, 'easy', 'hard', s); expect(r.winner).toBeGreaterThanOrEqual(0); if (r.winner === 2) hardWins++; }
    expect(hardWins).toBeGreaterThanOrEqual(8);
  });
  it('Connect Four: Medium against Medium finishes on all boards', () => {
    for (const board of ['classic', 'compact', 'advanced']) expect(play({ ...c4, options: { board } }, 'medium', 'medium', 2).winner).toBeGreaterThanOrEqual(0);
  });
  it('Five in a Row: Hard (limited here for speed) beats Easy', () => {
    let wins = 0;
    for (let s = 1; s <= 3; s++) { const r = play(gomoku, 'hard', 'easy', s); expect(r.winner).toBeGreaterThanOrEqual(0); if (r.winner === 1) wins++; }
    for (let s = 1; s <= 2; s++) { const r = play(gomoku, 'easy', 'hard', s); if (r.winner === 2) wins++; }
    expect(wins).toBeGreaterThanOrEqual(4);
  });
  it('Five in a Row exact five: games finish with legal moves', () => {
    const g: Game = { ...gomoku, options: { board: 'compact', rules: 'exact' } };
    expect(play(g, 'medium', 'medium', 5).winner).toBeGreaterThanOrEqual(0);
  });
});
