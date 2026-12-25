import { analyzeCell, Pat } from '../GomokuPatterns';

const W = 15;
/** Put stones on the middle row from a picture like "..XXX.." starting at column `from`. */
function row(pic: string, from = 4, r = 7): Int8Array {
  const b = new Int8Array(W * W);
  [...pic].forEach((ch, i) => { if (ch === 'X') b[r * W + from + i] = 1; else if (ch === 'O') b[r * W + from + i] = 2; });
  return b;
}
const horiz = (b: Int8Array, col: number, exact = false, r = 7) => analyzeCell(b, W, W, r * W + col, 1, exact).axes[0];

describe('Gomoku patterns', () => {
  it('recognises five, overline in freestyle, and rejects an overline in exact mode', () => {
    expect(horiz(row('XXXX.'), 8)).toBe(Pat.Five);            // fills the gap to make five
    expect(horiz(row('XXXXX.'), 9)).toBe(Pat.Five);           // six in a row still wins in freestyle
    expect(horiz(row('XXXXX.'), 9, true)).not.toBe(Pat.Five); // exact: an overline does not win
    expect(horiz(row('XXXX.'), 8, true)).toBe(Pat.Five);      // exactly five still wins
  });
  it('recognises an open four, a closed four and a broken four', () => {
    expect(horiz(row('.XXX..'), 8)).toBe(Pat.OpenFour);        // .XXXX. with both ends open
    expect(horiz(row('OXXX..'), 8)).toBe(Pat.ClosedFour);      // blocked on the left
    expect(horiz(row('OXX.X.'), 7)).toBe(Pat.ClosedFour);      // blocked on the left: only one way to finish
    expect(horiz(row('.XX.X.'), 7)).toBe(Pat.OpenFour);        // XXXX with both ends open
  });
  it('recognises open and closed threes, including broken threes', () => {
    expect(horiz(row('..XX...'), 8)).toBe(Pat.OpenThree);
    expect(horiz(row('OXX....'), 7)).toBe(Pat.ClosedThree);
    expect(horiz(row('..X.X...'), 7)).toBe(Pat.OpenThree);     // X_X with a stone between: open broken three
  });
  it('recognises an open two', () => {
    expect(horiz(row('...X....'), 8)).toBe(Pat.OpenTwo);
  });
  it('treats the board edge as a block', () => {
    const b = row('XXX', 0);
    expect(horiz(b, 3)).toBe(Pat.ClosedFour);
  });
  it('detects double threats', () => {
    const b = new Int8Array(W * W);
    // Two open twos crossing at (7,7): stones at (7,5),(7,6) and (5,7),(6,7)
    for (const [r, c] of [[7, 5], [7, 6], [5, 7], [6, 7]]) b[r * W + c] = 1;
    const a = analyzeCell(b, W, W, 7 * W + 7, 1, false);
    expect(a.doubleThree).toBe(true);
    const c = new Int8Array(W * W);
    for (const [r, cc] of [[7, 5], [7, 6], [7, 4], [5, 7], [6, 7], [4, 7]]) c[r * W + cc] = 1; // four+... cross
    const d = analyzeCell(c, W, W, 7 * W + 7, 1, false);
    expect(d.doubleFour || d.openFour).toBe(true);
  });
  it('ranks a four-three above a lone open three', () => {
    const b = new Int8Array(W * W);
    for (const [r, c] of [[7, 4], [7, 5], [7, 6], [5, 7], [6, 7]]) b[r * W + c] = 1;
    // (7,7) makes a four on the row (4,5,6,7) and an open three in the column (5,6,7)
    const a = analyzeCell(b, W, W, 7 * W + 7, 1, false);
    expect(a.fours).toBeGreaterThanOrEqual(1);
    expect(a.fourThree || a.openFour).toBe(true);
  });
});
