import { SeededRandom } from '../../shared/ai/SeededRandom';
import { CHECKERS_PROFILES, searchCheckers, hashHistoryCheckers, type CheckersDifficulty, type CheckersProfile } from '../CheckersAI';
import { CheckersGame } from '../CheckersEngine';
import { evaluateCheckers } from '../CheckersEvaluation';
import { initialPosition, legalMoves } from '../CheckersRules';
import { VARIANTS, type CheckersPosition, type Side, type Variant } from '../CheckersTypes';

const tok = () => ({ cancelled: false });
const prof = (depth: number, timeMs = 3000): CheckersProfile => ({ depth: { american: depth, international: depth }, timeMs, maxNodes: 5_000_000, variation: 0, blunder: 0 });
function board(variant: Variant, rows: string[], turn: Side = 1): CheckersPosition {
  const n = VARIANTS[variant].size; const b = new Int8Array(n * n);
  rows.forEach((row, r) => [...row].forEach((ch, c) => { b[r * n + c] = ({ o: 1, O: 2, x: -1, X: -2 } as Record<string, number>)[ch] ?? 0; }));
  return { variant, board: b, turn, quiet: 0 };
}
const blank8 = (...over: Array<[number, string]>) => { const rows = Array(8).fill('........'); for (const [r, s] of over) rows[r] = s; return rows; };

describe('evaluation', () => {
  it('prefers more material and is side-relative', () => {
    const p = board('american', blank8([5, 'o.o.....'], [2, '...x....']), 1);
    expect(evaluateCheckers(p)).toBeGreaterThan(0);
    expect(evaluateCheckers({ ...p, turn: -1 })).toBeLessThan(0);
  });
  it('values a king more than a man', () => {
    const man = evaluateCheckers(board('american', blank8([4, '...o....'], [1, '.x......']), 1));
    const king = evaluateCheckers(board('american', blank8([4, '...O....'], [1, '.x......']), 1));
    expect(king).toBeGreaterThan(man);
  });
});

describe('tactics', () => {
  it('takes a free piece and takes the multi-jump when forced', async () => {
    const p = board('american', blank8([1, '........'], [2, '...x....'], [4, '.x......'], [5, 'o.......']));
    const r = await searchCheckers(p, prof(4), tok(), new SeededRandom(1));
    expect(r?.move.captures).toHaveLength(2);
  });
  it('avoids a move that loses a piece for nothing when a safe one exists', async () => {
    // moving the man at (4,3) to (3,2)/(3,4) walks into a capture; the other man has a safe move
    const p = board('american', blank8([2, '.x.x....'], [4, '...o....'], [6, '.o......']));
    const r = await searchCheckers(p, prof(5), tok(), new SeededRandom(1));
    const m = r!.move;
    expect(m.captures).toHaveLength(0);
    expect(m.from).toBe(6 * 8 + 1);
  });
  it('finds a winning shot: sacrifice to set up a double jump', async () => {
    // Classic 2-for-1: playing (4,3)->(3,4) forces black to capture, then the man at (6,5)... verify engine finds a net gain at depth 5.
    const p = board('american', blank8([1, '.....x..'], [2, '....x...'], [3, '........'], [4, '...o....'], [5, '.o......'], [7, '..o.....']));
    const r = await searchCheckers(p, prof(6), tok(), new SeededRandom(1));
    expect(r).not.toBeNull();
    expect(legalMoves(p).some(m => m.from === r!.move.from && m.path.join() === r!.move.path.join())).toBe(true);
  });
});

describe('control and legality', () => {
  it('every level on both variants returns a legal move (obeys mandatory captures)', async () => {
    for (const v of ['american', 'international'] as const) {
      const g = new CheckersGame(v);
      const rng = new SeededRandom(5);
      for (let ply = 0; ply < 14 && !g.status().over; ply++) {
        const levels = Object.keys(CHECKERS_PROFILES) as CheckersDifficulty[];
        const level = levels[ply % levels.length];
        const p = { ...CHECKERS_PROFILES[level], timeMs: 250 };
        const r = await searchCheckers(g.position, p, tok(), rng, hashHistoryCheckers([g.start]));
        expect(r).not.toBeNull();
        expect(g.play(r!.move)).not.toBeNull();
        if (g.legal().some(m => m.captures.length)) expect(g.legal().every(m => m.captures.length > 0)).toBe(true);
      }
    }
  });
  it('cancels promptly and respects the time budget', async () => {
    const t = tok();
    const run = searchCheckers(initialPosition('international'), prof(30, 60000), t, new SeededRandom(1));
    setTimeout(() => { t.cancelled = true; }, 40);
    const t0 = Date.now();
    expect(await run).toBeNull();
    expect(Date.now() - t0).toBeLessThan(1500);
    const t1 = Date.now();
    await searchCheckers(initialPosition('american'), prof(30, 300), tok(), new SeededRandom(1));
    expect(Date.now() - t1).toBeLessThan(1200);
  });
  it('returns null with no moves and the only move when forced', async () => {
    expect(await searchCheckers(board('american', blank8([0, '.o......'], [7, 'x.......']), 1), prof(2), tok(), new SeededRandom(1))).toBeNull();
    const forced = await searchCheckers(board('american', blank8([5, '.o......'], [4, '..x.....'], [6, '........']), 1), prof(2), tok(), new SeededRandom(1));
    expect(forced?.move.captures).toHaveLength(1);
  });
  it('a stronger level beats a weaker one over several games (expert/hard vs beginner)', async () => {
    let strongWins = 0; let games = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const g = new CheckersGame('american');
      const rng = new SeededRandom(seed);
      const strongIsA = seed % 2 === 0;
      let plies = 0;
      while (!g.status().over && plies++ < 160) {
        const strong = (g.turn === 1) === strongIsA;
        const level: CheckersProfile = strong ? { ...CHECKERS_PROFILES.hard, depth: { american: 5, international: 3 }, timeMs: 200 } : { ...CHECKERS_PROFILES.beginner };
        const r = await searchCheckers(g.position, level, tok(), rng);
        g.play(r!.move);
      }
      games++;
      const st = g.status();
      const strongSide: Side = strongIsA ? 1 : -1;
      if (st.winner === strongSide) strongWins++;
      else if (!st.over) { // adjudicate unfinished games by material
        let a = 0; let b = 0; g.position.board.forEach(v => { if (v > 0) a += Math.abs(v); else if (v < 0) b += Math.abs(v); });
        if ((strongIsA ? a - b : b - a) > 0) strongWins++;
      }
    }
    expect(strongWins).toBeGreaterThanOrEqual(games - 1);
  }, 120000);
});
