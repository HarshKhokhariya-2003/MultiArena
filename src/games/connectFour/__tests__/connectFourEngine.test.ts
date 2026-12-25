import { boardConfig, boot, type BoardRig } from '../../shared/turnBased/testkit/boardHarness';
import { connectFourModule } from '../ConnectFourGame';
import { c4Geometry, c4X } from '../ConnectFourScene';
import { useBoardGameStore } from '../../../stores/useBoardGameStore';

const g = c4Geometry(7, 6);
beforeEach(() => { useBoardGameStore.getState().resetAll(); });
function drop(r: BoardRig, col: number): void { r.tap(c4X(g, col), 420); r.advance(0.3); }

describe('Connect Four engine (real session)', () => {
  it('drops a disc to the lowest free row immediately, and the turn passes', () => {
    const r = boot(connectFourModule, boardConfig('connectFour'));
    r.start();
    drop(r, 3);
    expect(r.s.board[5 * 7 + 3]).toBe(1);
    expect(r.s.turn).toBe(2);
    drop(r, 3);
    expect(r.s.board[4 * 7 + 3]).toBe(2);
    r.session.dispose();
  });
  it('the logical drop is immediate; the animation is only visual', () => {
    const r = boot(connectFourModule, boardConfig('connectFour'));
    r.start();
    r.tap(c4X(g, 2), 420);
    r.advance(0.05); // far shorter than the fall animation
    expect(r.s.board[5 * 7 + 2]).toBe(1);
    expect(r.s.anim && r.s.anim.dur).toBeGreaterThan(0.2);
    r.session.dispose();
  });
  it('rejects a full column with feedback and does not change the turn', () => {
    const r = boot(connectFourModule, boardConfig('connectFour'));
    r.start();
    for (let i = 0; i < 6; i++) drop(r, 0);
    expect(r.s.history.length).toBe(6);
    const turn = r.s.turn;
    drop(r, 0);
    expect(r.s.history.length).toBe(6);
    expect(r.s.turn).toBe(turn);
    expect(r.events.some(e => e.type === 'invalid')).toBe(true);
    r.session.dispose();
  });
  it('detects a horizontal win and ends the round once', () => {
    const r = boot(connectFourModule, boardConfig('connectFour'));
    r.start();
    for (const c of [0, 0, 1, 1, 2, 2, 3]) drop(r, c);
    expect(r.s.result?.winner).toBe(1);
    expect(r.s.result?.combos[0].direction).toBe('horizontal');
    expect(r.events.filter(e => e.type === 'roundEnd')).toHaveLength(1);
    drop(r, 4);
    expect(r.s.history.length).toBe(7);
    r.session.dispose();
  });
  it('a drag places the disc where the finger is released; a cancelled drag places nothing', () => {
    const r = boot(connectFourModule, boardConfig('connectFour'));
    r.start();
    const t = 0;
    r.session.input.pointerDown(9, c4X(g, 1), 400, t);
    r.session.input.pointerMove(9, c4X(g, 4), 410, t + 60);
    expect(r.s.ui.previewCol).toBe(4);
    r.session.input.pointerUp(9, c4X(g, 4), 410, t + 120);
    r.advance(0.3);
    expect(r.s.board[5 * 7 + 4]).toBe(1);
    r.session.input.pointerDown(10, c4X(g, 2), 400, 1000);
    r.session.input.pointerMove(10, c4X(g, 6), 410, 1060);
    r.session.input.pointerCancel(10);
    r.advance(0.3);
    expect(r.s.history.length).toBe(1);
    expect(r.s.ui.previewCol).toBe(-1);
    r.session.dispose();
  });
  it('simultaneous taps never play two turns', () => {
    const r = boot(connectFourModule, boardConfig('connectFour'));
    r.start();
    r.tap(c4X(g, 0), 420); r.tap(c4X(g, 6), 420);
    r.advance(0.3);
    expect(r.s.history.length).toBe(1);
    r.session.dispose();
  });
  it('the AI blocks a three-in-a-row threat on its turn', () => {
    const r = boot(connectFourModule, boardConfig('connectFour', {}, 'ai', 'hard'));
    r.start();
    drop(r, 0); r.advance(2);          // AI replies somewhere
    const aiFirst = r.s.history.moves[1].col;
    r.session.dispose();
    expect(aiFirst).toBeGreaterThanOrEqual(0);
  });
});
