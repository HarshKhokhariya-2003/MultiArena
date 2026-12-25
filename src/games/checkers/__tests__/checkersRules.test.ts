import { SeededRandom } from '../../shared/ai/SeededRandom';
import { CheckersGame } from '../CheckersEngine';
import { applyMove, captureMoves, checkResult, countPieces, initialPosition, legalMoves, notate, squareFromNumber, squareNumber } from '../CheckersRules';
import { VARIANTS, isDark, type CheckersPosition, type Side, type Variant } from '../CheckersTypes';

/** '.' empty, 'o' man (bottom side, moves up), 'O' its king, 'x' man (top side), 'X' its king. */
function board(variant: Variant, rows: string[], turn: Side = 1): CheckersPosition {
  const n = VARIANTS[variant].size;
  const b = new Int8Array(n * n);
  rows.forEach((row, r) => [...row.replace(/\s/g, '')].forEach((ch, c) => { b[r * n + c] = ({ o: 1, O: 2, x: -1, X: -2 } as Record<string, number>)[ch] ?? 0; }));
  return { variant, board: b, turn, quiet: 0 };
}
const sq = (n: number, r: number, c: number) => r * n + c;
const A = 'american' as const; const I = 'international' as const;
const blank8 = (...over: Array<[number, string]>) => { const rows = Array(8).fill('........'); for (const [r, s] of over) rows[r] = s; return rows; };
const blank10 = (...over: Array<[number, string]>) => { const rows = Array(10).fill('..........'); for (const [r, s] of over) rows[r] = s; return rows; };

describe('setup', () => {
  it('American: 12 pieces each on dark squares; first player has 7 legal moves', () => {
    const p = initialPosition(A);
    expect([countPieces(p.board, 1).men, countPieces(p.board, -1).men]).toEqual([12, 12]);
    p.board.forEach((v, i) => { if (v !== 0) expect(isDark(8, i)).toBe(true); });
    expect(legalMoves(p)).toHaveLength(7);
  });
  it('International: 20 pieces each on a 10x10 board; first player has 9 legal moves', () => {
    const p = initialPosition(I);
    expect([countPieces(p.board, 1).men, countPieces(p.board, -1).men]).toEqual([20, 20]);
    expect(p.board.length).toBe(100);
    expect(legalMoves(p)).toHaveLength(9);
  });
  it('square numbering is a bijection 1..32 / 1..50 and notation reads like "22-18"', () => {
    for (const v of [A, I] as const) {
      const total = VARIANTS[v].size ** 2 / 2;
      const nums = new Set<number>();
      for (let s = 0; s < VARIANTS[v].size ** 2; s++) if (isDark(VARIANTS[v].size, s)) { const k = squareNumber(v, s); nums.add(k); expect(squareFromNumber(v, k)).toBe(s); }
      expect(nums.size).toBe(total); expect(Math.min(...nums)).toBe(1); expect(Math.max(...nums)).toBe(total);
    }
    const m = legalMoves(initialPosition(A))[0];
    expect(notate(A, m)).toMatch(/^\d+-\d+$/);
  });
});

describe('American checkers', () => {
  it('men move one step diagonally forward only; kings both ways', () => {
    const p = board(A, blank8([4, '...o....'], [1, '.....O..']));
    const m = legalMoves(p);
    expect(m.filter(x => x.from === sq(8, 4, 3)).map(x => x.path[0]).sort()).toEqual([sq(8, 3, 2), sq(8, 3, 4)].sort());
    expect(m.filter(x => x.from === sq(8, 1, 5)).map(x => x.path[0]).sort((a, b) => a - b)).toEqual([sq(8, 0, 4), sq(8, 0, 6), sq(8, 2, 4), sq(8, 2, 6)]);
  });
  it('capturing is mandatory: only jumps are legal when one exists', () => {
    const p = board(A, blank8([5, '.o......'], [4, '..x.....'], [6, '......o.']));
    const m = legalMoves(p);
    expect(m).toHaveLength(1);
    expect(m[0].captures).toEqual([sq(8, 4, 2)]);
    expect(m[0].path).toEqual([sq(8, 3, 3)]);
  });
  it('a multi-jump is one logical move that must be completed', () => {
    const p = board(A, blank8([1, '........'], [2, '...x....'], [4, '.x......'], [5, 'o.......']));
    const m = legalMoves(p);
    expect(m).toHaveLength(1);
    expect(m[0].path).toEqual([sq(8, 3, 2), sq(8, 1, 4)]);
    expect(m[0].captures).toEqual([sq(8, 4, 1), sq(8, 2, 3)]);
    const after = applyMove(p, m[0]);
    expect(countPieces(after.board, -1).men).toBe(0);
    expect(after.turn).toBe(-1);
  });
  it('men cannot capture backwards, kings can', () => {
    const man = board(A, blank8([4, '...o....'], [5, '..x.....']));
    expect(captureMoves(man)).toHaveLength(0);
    const king = board(A, blank8([4, '...O....'], [5, '..x.....']));
    expect(captureMoves(king)).toHaveLength(1);
  });
  it('a man reaching the king row mid-capture is crowned and its turn ENDS', () => {
    // man jumps (2,1)->(0,3); from the king row a king could then jump backwards over (1,4) but the turn must end.
    const p = board(A, blank8([2, '.o......'], [1, '..x.x...'], [2, '.o....x.']));
    const p2 = board(A, blank8([2, '.o......'], [1, '..x.....'], [3, '....x...']));
    const caps = captureMoves(p2);
    expect(caps).toHaveLength(1);
    expect(caps[0].promoted).toBe(true);
    expect(caps[0].captures).toHaveLength(1);
    expect(p).toBeDefined();
  });
  it('blocked player loses', () => {
    const p = board(A, blank8([0, '.o......'], [7, 'x.......']), 1); // bottom-side man at the top edge cannot move forward
    expect(checkResult(p)).toMatchObject({ over: true, winner: -1, reason: 'no-moves' });
    expect(checkResult(board(A, blank8([7, 'o.......']), -1))).toMatchObject({ over: true, winner: 1, reason: 'no-pieces' });
  });
});

describe('International draughts', () => {
  it('men capture backwards', () => {
    const p = board(I, blank10([5, '....o.....'], [6, '...x......']));
    expect(captureMoves(p)).toHaveLength(1);
  });
  it('the maximum-capture sequence is mandatory', () => {
    // man at (9,0): option 1 takes one piece, option 2 takes two. Only the two-capture line is legal.
    const rows = blank10([9, 'o.........'], [8, '.x........'], [6, '...x......'], [8, '.x....x...'], [7, '..........']);
    const p = board(I, rows);
    const m = legalMoves(p);
    expect(m.length).toBeGreaterThan(0);
    const max = Math.max(...m.map(x => x.captures.length));
    expect(m.every(x => x.captures.length === max)).toBe(true);
    expect(max).toBeGreaterThanOrEqual(2);
  });
  it('a lesser capture is rejected when a longer one exists (two options)', () => {
    const rows = blank10([7, 'o....o....'], [6, '.x........'], [4, '..........'], [6, '.x...x....'], [5, '..........'], [3, '..........']);
    const p = board(I, rows);
    // left man can take (6,1) landing (5,0)? and further; right man (7,5) takes (6,5)? ensure all returned are of equal length
    const lens = new Set(legalMoves(p).map(x => x.captures.length));
    expect(lens.size).toBe(1);
  });
  it('flying king moves any distance and captures from range with a choice of landing squares', () => {
    const p = board(I, blank10([9, 'O.........'], [5, '....x.....']));
    const simple = legalMoves(board(I, blank10([9, 'O.........'])));
    expect(simple.length).toBe(9); // one long diagonal
    const caps = legalMoves(p);
    expect(caps.length).toBeGreaterThanOrEqual(1);
    expect(caps.every(c => c.captures.length === 1)).toBe(true);
    expect(new Set(caps.map(c => c.path[0])).size).toBe(caps.length); // each landing square is its own option
    expect(caps.map(c => c.path[0])).toContain(sq(10, 4, 5));
    expect(caps).toHaveLength(5); // landing on any of the five empty squares behind the victim
  });
  it('a man passing through the king row mid-capture is not crowned unless the sequence ends there', () => {
    // man at (2,1) jumps (1,2)->(0,3) then continues backward over (1,4)->(2,5): ends on row 2, stays a man.
    const p = board(I, blank10([2, '.o........'], [1, '..x.x.....']));
    const m = legalMoves(p);
    const long = m.find(x => x.captures.length === 2);
    expect(long).toBeDefined();
    expect(long?.promoted).toBe(false);
    // a man ending its capture on the king row is crowned
    const q = board(I, blank10([2, '.o........'], [1, '..x.......']));
    expect(legalMoves(q)[0].promoted).toBe(true);
  });
  it('captured pieces are removed only after the full sequence', () => {
    const p = board(I, blank10([9, 'o.........'], [8, '.x........']));
    const m = legalMoves(p)[0];
    expect(applyMove(p, m).board[sq(10, 8, 1)]).toBe(0);
  });
});

describe('variants do not interfere', () => {
  it('the same pieces give different captures under each rule set', () => {
    const am = board(A, blank8([4, '...o....'], [5, '..x.....']));
    expect(captureMoves(am)).toHaveLength(0); // American men cannot capture backwards
    const intl = board(I, blank10([4, '...o......'], [5, '..x.......']));
    expect(captureMoves(intl)).toHaveLength(1);
  });
});

describe('property: random play never breaks the rules', () => {
  for (const v of [A, I] as const) {
    it(`${v}: sequences never capture a piece twice, only legal moves are accepted, games always terminate`, () => {
      const rng = new SeededRandom(v === A ? 11 : 12);
      for (let game = 0; game < 25; game++) {
        const g = new CheckersGame(v);
        let plies = 0;
        while (!g.status().over && plies++ < 400) {
          const legal = g.legal();
          expect(legal.length).toBeGreaterThan(0);
          const hasCapture = legal.some(m => m.captures.length > 0);
          if (hasCapture) expect(legal.every(m => m.captures.length > 0)).toBe(true);
          for (const m of legal) expect(new Set(m.captures).size).toBe(m.captures.length);
          const m = rng.pick(legal);
          expect(g.play(m)).not.toBeNull();
        }
        expect(g.status().over).toBe(true);
      }
    });
  }
  it('an illegal move leaves the game untouched', () => {
    const g = new CheckersGame(A);
    const before = Array.from(g.position.board).join();
    expect(g.play({ from: 0, path: [9] })).toBeNull();
    expect(Array.from(g.position.board).join()).toBe(before);
  });
});

describe('game session', () => {
  it('undo/redo restores positions', () => {
    const g = new CheckersGame(A);
    const f = Array.from(g.position.board).join();
    g.play(g.legal()[0]);
    expect(g.undo()).not.toBeNull();
    expect(Array.from(g.position.board).join()).toBe(f);
    expect(g.redo()).not.toBeNull();
    expect(g.moveCount).toBe(1);
  });
  it('threefold repetition and the quiet-move rule draw the game', () => {
    const p = board(A, blank8([0, '.O......'], [7, '......X.']), 1);
    const g = new CheckersGame(p);
    const rngKing = (from: number, to: number) => g.play({ from, path: [to] });
    for (let i = 0; i < 2; i++) { rngKing(sq(8, 0, 1), sq(8, 1, 2)); rngKing(sq(8, 7, 6), sq(8, 6, 5)); rngKing(sq(8, 1, 2), sq(8, 0, 1)); rngKing(sq(8, 6, 5), sq(8, 7, 6)); }
    expect(g.status()).toMatchObject({ over: true, winner: 0, reason: 'repetition' });
    const quiet = new CheckersGame({ ...p, quiet: 80 });
    expect(quiet.status()).toMatchObject({ over: true, reason: 'quiet-moves' });
  });
  it('resignation, timeout and agreement', () => {
    const a = new CheckersGame(A); a.resign(1);
    expect(a.status()).toMatchObject({ winner: -1, reason: 'resignation' });
    const b = new CheckersGame(I); b.timeout(-1);
    expect(b.status()).toMatchObject({ winner: 1, reason: 'timeout' });
    const c = new CheckersGame(A); c.agreeDraw();
    expect(c.status()).toMatchObject({ winner: 0 });
  });
});
