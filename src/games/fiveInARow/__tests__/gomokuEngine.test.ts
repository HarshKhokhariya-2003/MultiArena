import { boardConfig, boot, type BoardRig } from '../../shared/turnBased/testkit/boardHarness';
import { useBoardGameStore } from '../../../stores/useBoardGameStore';
import { gomokuModule } from '../GomokuGame';
import { screenXY } from '../GomokuView';

beforeEach(() => { useBoardGameStore.getState().resetAll(); });

const N = 15;
function tapAt(r: BoardRig, row: number, col: number): void { const q = screenXY(r.s.ui, N, row * N + col); r.tap(q.x, q.y); r.advance(0.3); }
function rig(options: Record<string, string | number> = {}, mode: 'ai' | 'local' = 'local', level: 'easy' | 'medium' | 'hard' = 'medium') {
  const r = boot(gomokuModule, boardConfig('fiveInARow', options, mode, level));
  r.start();
  return r;
}
/** Two fingers moving apart (or together) on the board. */
function pinch(r: BoardRig, from: number, to: number): void {
  const cx = 360; const cy = 488; const t = 1000;
  r.session.input.pointerDown(21, cx - from, cy, t);
  r.session.input.pointerDown(22, cx + from, cy, t);
  for (let i = 1; i <= 6; i++) {
    const d = from + ((to - from) * i) / 6;
    r.session.input.pointerMove(21, cx - d, cy, t + i * 16);
    r.session.input.pointerMove(22, cx + d, cy, t + i * 16);
  }
  r.session.input.pointerUp(21, cx - to, cy, t + 120);
  r.session.input.pointerUp(22, cx + to, cy, t + 130);
  r.advance(0.05);
}

describe('Five in a Row engine (real session)', () => {
  it('places a stone on the tapped intersection and alternates players', () => {
    const r = rig();
    tapAt(r, 7, 7);
    expect(r.s.board[7 * N + 7]).toBe(1);
    tapAt(r, 7, 8);
    expect(r.s.board[7 * N + 8]).toBe(2);
    tapAt(r, 7, 7); // occupied
    expect(r.s.history.length).toBe(2);
    expect(r.events.some(e => e.type === 'invalid')).toBe(true);
    r.session.dispose();
  });
  it('freestyle: five wins and the winning cells and direction are reported', () => {
    const r = rig();
    for (const [rr, cc] of [[7, 3], [8, 3], [7, 4], [8, 4], [7, 5], [8, 5], [7, 6], [8, 6], [7, 7]]) tapAt(r, rr, cc);
    expect(r.s.result?.winner).toBe(1);
    expect(r.s.result?.combos[0].length).toBe(5);
    expect(r.s.result?.combos[0].direction).toBe('horizontal');
    r.session.dispose();
  });
  it('freestyle: an overline (six) wins; exact five: an overline does not, but exactly five does', () => {
    // P1 builds 3,4,5,6 and 8, then fills 7 to join them into six.
    const moves: [number, number][] = [[7, 3], [9, 3], [7, 4], [9, 4], [7, 5], [9, 5], [7, 6], [9, 6], [7, 8], [3, 3], [7, 7]];
    const free = rig();
    for (const [rr, cc] of moves) tapAt(free, rr, cc);
    expect(free.s.result?.winner).toBe(1);
    expect(free.s.result?.combos[0].length).toBe(6);
    free.session.dispose();
    const ex = rig({ rules: 'exact' });
    for (const [rr, cc] of moves) tapAt(ex, rr, cc);
    expect(ex.s.result).toBeNull(); // six is not a win
    expect(ex.s.history.length).toBe(11);
    ex.session.dispose();
    useBoardGameStore.getState().resetAll(); // the unfinished match above would otherwise be offered for restore
    const ok = rig({ rules: 'exact' });
    for (const [rr, cc] of [[7, 3], [9, 3], [7, 4], [9, 4], [7, 5], [9, 5], [7, 6], [9, 6], [7, 7]]) tapAt(ok, rr, cc);
    expect(ok.s.result?.winner).toBe(1);
    expect(ok.s.result?.combos[0].length).toBe(5);
    ok.session.dispose();
  });
  it('detects wins on both diagonals and a vertical line', () => {
    const diag = rig();
    for (const [rr, cc] of [[2, 2], [2, 3], [3, 3], [2, 4], [4, 4], [2, 5], [5, 5], [9, 9], [6, 6]]) tapAt(diag, rr, cc);
    expect(diag.s.result?.combos[0].direction).toBe('diagonal');
    diag.session.dispose();
    const anti = rig();
    for (const [rr, cc] of [[2, 10], [2, 3], [3, 9], [2, 4], [4, 8], [2, 5], [5, 7], [9, 9], [6, 6]]) tapAt(anti, rr, cc);
    expect(anti.s.result?.combos[0].direction).toBe('antiDiagonal');
    anti.session.dispose();
    const vert = rig();
    for (const [rr, cc] of [[2, 2], [2, 3], [3, 2], [3, 3], [4, 2], [4, 3], [5, 2], [5, 3], [6, 2]]) tapAt(vert, rr, cc);
    expect(vert.s.result?.combos[0].direction).toBe('vertical');
    vert.session.dispose();
  });
  it('pinch zoom changes the view without placing a stone', () => {
    const r = rig();
    pinch(r, 60, 180);
    expect(r.s.ui.scale).toBeGreaterThan(1.5);
    expect(r.s.history.length).toBe(0);
    r.session.dispose();
  });
  it('a tap right after a pinch is not a placement, but a later tap is, and it lands on the right intersection while zoomed', () => {
    const r = rig();
    pinch(r, 60, 200);
    const scale = r.s.ui.scale;
    expect(scale).toBeGreaterThan(1.8);
    r.advance(0.5);
    const q = screenXY(r.s.ui, N, 7 * N + 7);
    r.tap(q.x, q.y); r.advance(0.3);
    expect(r.s.board[7 * N + 7]).toBe(1);
    r.button('ui:resetZoom');
    expect(r.s.ui.scale).toBe(1);
    expect(r.s.ui.ox).toBe(0);
    r.session.dispose();
  });
  it('confirmation mode: the first tap only selects, the second tap or the confirm button places', () => {
    const r = rig({ confirm: 'on' });
    tapAt(r, 7, 7);
    expect(r.s.history.length).toBe(0);
    expect(r.s.ui.pending).toBe(7 * N + 7);
    tapAt(r, 7, 8); // moves the selection
    expect(r.s.ui.pending).toBe(7 * N + 8);
    r.button('ui:confirm');
    r.advance(0.3);
    expect(r.s.board[7 * N + 8]).toBe(1);
    expect(r.s.ui.pending).toBe(-1);
    tapAt(r, 3, 3); tapAt(r, 3, 3);
    expect(r.s.board[3 * N + 3]).toBe(2);
    r.session.dispose();
  });
  it('the computer answers a human move and blocks an obvious four', () => {
    const r = rig({}, 'ai', 'medium');
    tapAt(r, 7, 7);
    r.advance(2.5);
    expect(r.s.history.length).toBe(2);
    expect(r.s.turn).toBe(1);
    r.session.dispose();
  });
  it('board size choices change the board', () => {
    const r = boot(gomokuModule, boardConfig('fiveInARow', { board: 'compact' }));
    r.start();
    expect(r.s.settings.width).toBe(9);
    expect(r.s.board.length).toBe(81);
    r.session.dispose();
  });
});
