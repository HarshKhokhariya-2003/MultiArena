import { boardConfig, boot } from '../../shared/turnBased/testkit/boardHarness';
import { ticTacToeModule } from '../TicTacToeGame';
import { tttCenter } from '../TicTacToeScene';
import { useBoardGameStore } from '../../../stores/useBoardGameStore';

const centre = (cell: number, n = 3) => tttCenter(n, cell);
function tapCell(r: ReturnType<typeof boot>, cell: number, n = 3): void { const { x, y } = centre(cell, n); r.tap(x, y); r.advance(0.3); }

beforeEach(() => { useBoardGameStore.getState().resetAll(); });

describe('Tic Tac Toe engine (real session)', () => {
  it('places marks, alternates players and rejects an occupied square', () => {
    const r = boot(ticTacToeModule, boardConfig('ticTacToe'));
    r.start();
    expect(r.session.status).toBe('playing');
    tapCell(r, 4);
    expect(r.s.board[4]).toBe(1);
    expect(r.s.turn).toBe(2);
    tapCell(r, 4); // occupied
    expect(r.s.board[4]).toBe(1);
    expect(r.s.history.length).toBe(1);
    expect(r.events.some(e => e.type === 'invalid')).toBe(true);
    tapCell(r, 0);
    expect(r.s.board[0]).toBe(2);
    expect(r.s.turn).toBe(1);
    r.session.dispose();
  });

  it('ignores a second tap that arrives immediately after a move (local double tap)', () => {
    const r = boot(ticTacToeModule, boardConfig('ticTacToe'));
    r.start();
    const a = centre(4); const b = centre(0);
    r.tap(a.x, a.y); r.tap(b.x, b.y); // same frame, two taps
    r.advance(0.3);
    expect(r.s.history.length).toBe(1);
    r.session.dispose();
  });

  it('a line wins the round exactly once and no move is accepted afterwards', () => {
    const r = boot(ticTacToeModule, boardConfig('ticTacToe'));
    r.start();
    for (const c of [0, 3, 1, 4, 2]) tapCell(r, c);
    expect(r.s.result?.winner).toBe(1);
    expect(r.s.result?.combos[0].cells).toEqual([0, 1, 2]);
    expect(r.session.status).toBe('roundOver');
    const before = r.s.history.length;
    tapCell(r, 8);
    expect(r.s.history.length).toBe(before);
    expect(r.events.filter(e => e.type === 'roundEnd')).toHaveLength(1);
    r.advance(3);
    expect(r.finished).toHaveLength(1);
    r.session.dispose();
  });

  it('a full board with no line is a draw', () => {
    const r = boot(ticTacToeModule, boardConfig('ticTacToe'));
    r.start();
    for (const c of [0, 1, 2, 4, 3, 5, 7, 6, 8]) tapCell(r, c);
    expect(r.s.result?.winner).toBe(0);
    expect(r.s.stats.draws).toBe(1);
    r.session.dispose();
  });

  it('the AI answers on its own turn and never on the human turn', () => {
    const r = boot(ticTacToeModule, boardConfig('ticTacToe', {}, 'ai', 'hard'));
    r.start();
    r.advance(1.5);
    expect(r.s.history.length).toBe(0); // human to move: the AI stays quiet
    tapCell(r, 0);
    expect(r.s.turn).toBe(2);
    r.advance(2);
    expect(r.s.history.length).toBe(2);
    expect(r.s.history.moves[1].player).toBe(2);
    expect(r.s.turn).toBe(1);
    r.session.dispose();
  });

  it('rejects an AI move computed for an older position', () => {
    const r = boot(ticTacToeModule, boardConfig('ticTacToe', { practice: 'on' }, 'ai', 'hard'));
    r.start();
    tapCell(r, 0);
    r.advance(2);
    expect(r.s.history.length).toBe(2);
    const staleRev = r.s.revision;
    r.button('ui:undo');
    expect(r.s.history.length).toBe(0);
    r.button(`ai:${staleRev}:5`);
    expect(r.s.history.length).toBe(0);
    r.session.dispose();
  });

  it('pausing cancels the AI search and resuming starts it again', () => {
    const r = boot(ticTacToeModule, boardConfig('ticTacToe', {}, 'ai', 'hard'));
    r.start();
    tapCell(r, 4);
    r.advance(0.2);
    r.session.pause();
    const len = r.s.history.length;
    r.advance(3);
    expect(r.s.history.length).toBe(len); // nothing happens while paused
    r.session.resume();
    r.advance(4);
    expect(r.s.history.length).toBe(2);
    r.session.dispose();
  });

  it('the turn timer loses the round in competitive play and only reminds in practice', () => {
    const r = boot(ticTacToeModule, boardConfig('ticTacToe', { turnTimer: 10 }));
    r.start();
    r.advance(10.5);
    expect(r.s.result?.reason).toBe('timeout');
    expect(r.s.result?.winner).toBe(2);
    r.session.dispose();
    const q = boot(ticTacToeModule, boardConfig('ticTacToe', { turnTimer: 10, practice: 'on' }));
    q.start();
    q.advance(12);
    expect(q.s.result).toBeNull();
  });

  it('pausing stops the turn clock', () => {
    const r = boot(ticTacToeModule, boardConfig('ticTacToe', { turnTimer: 10 }));
    r.start();
    r.advance(6);
    r.session.pause();
    r.advance(20);
    r.session.resume();
    r.advance(2.3); // the resume countdown, then a moment of play
    expect(r.s.result).toBeNull();
    r.advance(4.2); // 6 s before the pause + about 4.4 s after: now over ten
    expect(r.s.result?.reason).toBe('timeout');
    r.session.dispose();
  });

  it('competitive play has no undo or hints unless enabled', () => {
    const r = boot(ticTacToeModule, boardConfig('ticTacToe', {}, 'ai', 'easy'));
    r.start();
    tapCell(r, 0);
    r.advance(2);
    const n = r.s.history.length;
    r.button('ui:undo'); r.button('ui:hint');
    expect(r.s.history.length).toBe(n);
    expect(r.s.hint).toBeNull();
    r.session.dispose();
  });

  it('practice undo removes the AI reply and the player move; redo brings both back; a new move clears redo', () => {
    const r = boot(ticTacToeModule, boardConfig('ticTacToe', { practice: 'on' }, 'ai', 'hard'));
    r.start();
    tapCell(r, 4);
    r.advance(2);
    expect(r.s.history.length).toBe(2);
    const second = r.s.history.moves[1].move;
    r.button('ui:undo');
    expect(r.s.history.length).toBe(0);
    expect(r.s.board.every(v => v === 0)).toBe(true);
    expect(r.s.turn).toBe(1);
    r.button('ui:redo');
    expect(r.s.history.length).toBe(2);
    expect(r.s.board[second]).toBe(2);
    r.button('ui:undo');
    tapCell(r, 8);
    expect(r.s.history.canRedo).toBe(false);
    r.session.dispose();
  });

  it('local undo needs the other player to agree', () => {
    const r = boot(ticTacToeModule, boardConfig('ticTacToe', { undo: 'on' }));
    r.start();
    tapCell(r, 4);
    r.button('ui:undo');
    expect(r.s.undoRequest).toBe(1);
    expect(r.s.history.length).toBe(1);
    r.button('ui:declineUndo');
    expect(r.s.undoRequest).toBeNull();
    expect(r.s.history.length).toBe(1);
    r.button('ui:undo'); r.button('ui:confirmUndo');
    expect(r.s.history.length).toBe(0);
    expect(r.s.stats.undos).toBe(1);
    r.session.dispose();
  });

  it('a hint comes from a real search and explains itself; it vanishes when the position changes', () => {
    const r = boot(ticTacToeModule, boardConfig('ticTacToe', { hints: 'on' }));
    r.start();
    for (const c of [0, 3, 1]) tapCell(r, c); // X threatens 2
    r.button('ui:hint');
    r.advance(0.5);
    expect(r.s.hint?.task).toBeNull();
    expect(r.s.hint?.move).toBe(5 - 3 + 0 === 2 ? 2 : r.s.hint?.move);
    expect(r.s.hint?.text.length).toBeGreaterThan(10);
    expect(r.s.stats.hints).toBe(1);
    tapCell(r, 8);
    expect(r.s.hint).toBeNull();
    r.session.dispose();
  });

  it('a best-of-three match runs rounds, alternates the starter, and records a replay', () => {
    const r = boot(ticTacToeModule, boardConfig('ticTacToe', {}, 'local', 'medium', 3));
    r.start();
    for (const c of [0, 3, 1, 4, 2]) tapCell(r, c);
    expect(r.s.matchOver).toBe(false);
    r.advance(2.5);
    r.advance(1.3);
    expect(r.s.round).toBe(2);
    expect(r.s.starter).toBe(2);
    expect(r.s.turn).toBe(2);
    for (const c of [3, 0, 4, 1, 8, 2]) tapCell(r, c); // the second player starts this round; the first player wins again
    expect(r.s.matchOver).toBe(true);
    r.advance(3);
    expect(r.finished).toHaveLength(1);
    const replay = useBoardGameStore.getState().getReplay('ticTacToe');
    expect(replay?.rounds).toHaveLength(2);
    expect(useBoardGameStore.getState().getSave('ticTacToe')).toBeNull();
    r.session.dispose();
  });

  it('dispose clears the state and stops all work', () => {
    const r = boot(ticTacToeModule, boardConfig('ticTacToe', {}, 'ai', 'hard'));
    r.start();
    tapCell(r, 4);
    r.session.dispose();
    expect(r.session.state).toBeNull();
    expect(r.fake.pending).toBe(false);
  });
});
