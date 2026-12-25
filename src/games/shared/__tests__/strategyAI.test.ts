import { SeededRandom } from '../ai/SeededRandom';
import { MATE, iterativeDeepening, type SearchGame } from '../strategyAI/Negamax';
import { SearchBudget } from '../strategyAI/SearchBudget';
import { runToCompletion, SearchTask } from '../strategyAI/SearchTask';
import { TranspositionTable } from '../strategyAI/TranspositionTable';
import { WindowSearchGame } from '../strategyAI/WindowSearchGame';
import { Zobrist } from '../strategyAI/Zobrist';
import { createFreePlacementRules } from '../turnBased/BoardRulesImpl';
import { tttEval } from '../../ticTacToe/TicTacToeAI';

const rules = createFreePlacementRules({ width: 3, height: 3, winLength: 3, gravity: false, exact: false });
const game = (board = new Int8Array(9)) => new WindowSearchGame(rules, board, 1, tttEval(rules));
const cfg = (over: Partial<{ maxMs: number; maxNodes: number; maxDepth: number; yieldEvery: number }> = {}) => ({ maxMs: 5000, maxNodes: 1e7, maxDepth: 9, yieldEvery: 64, ...over });

describe('shared strategy search', () => {
  it('finds the forced win and scores it above any heuristic value', () => {
    // X: 0,1 and O: 3,4, X to move: 2 wins at once
    const b = new Int8Array([1, 1, 0, 2, 2, 0, 0, 0, 0]);
    const budget = new SearchBudget(cfg());
    const r = runToCompletion(iterativeDeepening(game(b), budget, { maxDepth: 9, tt: new TranspositionTable(1000) }), budget);
    expect(r.move).toBe(2);
    expect(r.score).toBeGreaterThan(MATE - 20);
  });

  it('a node budget stops the search and still returns a legal, completed best move', () => {
    const budget = new SearchBudget(cfg({ maxNodes: 40 }));
    const r = runToCompletion(iterativeDeepening(game(), budget, { maxDepth: 9 }), budget);
    expect(r.interrupted).toBe(true);
    expect(rules.isLegal(new Int8Array(9), r.move)).toBe(true);
    expect(budget.nodes).toBeLessThan(400);
  });

  it('a compute-time budget is measured against an injectable clock', () => {
    let t = 0;
    const clock = () => t;
    const budget = new SearchBudget(cfg({ maxMs: 5 }), clock);
    const gen = iterativeDeepening(game(), budget, { maxDepth: 9 });
    budget.beginSlice();
    const first = gen.next(); // run a little, then let "time" pass
    t = 100;
    let r = first;
    while (!r.done) r = gen.next();
    budget.endSlice();
    expect(r.value.interrupted).toBe(true);
    expect(budget.spentMs).toBeGreaterThanOrEqual(5);
  });

  it('a deeper budget reaches a deeper completed depth', () => {
    const shallow = new SearchBudget(cfg({ maxDepth: 2 }));
    const deep = new SearchBudget(cfg({ maxDepth: 5 }));
    const a = runToCompletion(iterativeDeepening(game(), shallow, { maxDepth: 9 }), shallow);
    const b = runToCompletion(iterativeDeepening(game(), deep, { maxDepth: 9 }), deep);
    expect(a.depth).toBe(2);
    expect(b.depth).toBe(5);
  });

  it('is cooperative: it works in small slices and can be finished across many steps', () => {
    const budget = new SearchBudget(cfg({ yieldEvery: 16 }));
    const task = new SearchTask(iterativeDeepening(game(), budget, { maxDepth: 9, tt: new TranspositionTable(50000) }), budget);
    let steps = 0;
    while (!task.step(0)) steps++; // a zero-length slice still advances one chunk at a time
    expect(steps).toBeGreaterThan(5);
    expect(task.result?.depth).toBe(9);
  });

  it('cancelling stops work immediately and produces no result', () => {
    const budget = new SearchBudget(cfg({ yieldEvery: 16 }));
    const task = new SearchTask(iterativeDeepening(game(), budget, { maxDepth: 9 }), budget);
    task.step(0);
    task.cancel();
    expect(task.done).toBe(true);
    expect(task.cancelled).toBe(true);
    expect(task.result).toBeNull();
    const nodes = budget.nodes;
    task.step(50);
    expect(budget.nodes).toBe(nodes);
  });

  it('a cancelled generator that is still resumed gives up at its next check', () => {
    const budget = new SearchBudget(cfg({ yieldEvery: 16 }));
    const gen = iterativeDeepening(game(), budget, { maxDepth: 9 });
    gen.next();
    budget.cancel();
    let r = gen.next();
    let n = 0;
    while (!r.done && n++ < 10000) r = gen.next();
    expect(r.done).toBe(true);
    expect((r.value as { cancelled: boolean }).cancelled).toBe(true);
  });

  it('the transposition table is bounded and verifies entries', () => {
    const tt = new TranspositionTable(10);
    for (let i = 0; i < 50; i++) tt.store(i, i + 1, 3, 7, 0, 1);
    expect(tt.size).toBeLessThanOrEqual(10);
    tt.store(1000, 5, 3, 9, 0, 2);
    expect(tt.probe(1000, 5)?.score).toBe(9);
    expect(tt.probe(1000, 6)).toBeUndefined(); // same slot, different position
    tt.clear();
    expect(tt.size).toBe(0);
  });

  it('Zobrist keys are deterministic for a seed and differ between cells', () => {
    const a = new Zobrist(25, 7); const b = new Zobrist(25, 7);
    expect(Array.from(a.a)).toEqual(Array.from(b.a));
    expect(new Set(Array.from(a.a)).size).toBeGreaterThan(45);
  });

  it('seeded randomness: the same seed picks the same tied move, a different seed may differ', () => {
    const pick = (seed: number) => {
      const budget = new SearchBudget(cfg({ maxDepth: 1 }));
      const centreTaken = new Int8Array(9); centreTaken[4] = 1; // O to move: the four corners are equally good
      const g = new WindowSearchGame(rules, centreTaken, 2, tttEval(rules));
      return runToCompletion(iterativeDeepening(g, budget, { maxDepth: 1, random: new SeededRandom(seed) }), budget).move;
    };
    expect(pick(3)).toBe(pick(3));
    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map(pick)).size).toBeGreaterThan(1);
  });

  it('make/unmake restores the evaluation, hash and side to move exactly', () => {
    const g = game();
    const before = [g.evaluate(), g.hashLo(), g.hashHi(), g.toMove];
    for (const m of [4, 0, 8]) g.make(m);
    for (let i = 0; i < 3; i++) g.unmake();
    expect([g.evaluate(), g.hashLo(), g.hashHi(), g.toMove]).toEqual(before);
  });

  it('SearchGame is satisfied by the window game (interface check)', () => {
    const g: SearchGame = game();
    expect(g.moves(0, 1).length).toBe(9);
  });
});
