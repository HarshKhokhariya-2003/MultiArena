import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ChessScreen from '../../../chess/ChessGame';
import CheckersScreen from '../../../checkers/CheckersGame';
import { GAMES } from '../../../registry/gameRegistry';
import { getGame, isGamePlayable } from '../../../registry/gameSelectors';
import { GAME_STATS } from '../../../registry/gameStats';
import type { GameScreenProps } from '../../../registry/gameTypes';
import { useStrategyStore } from '../../../../stores/useStrategyStore';
import { useTutorialStore } from '../../../../stores/useTutorialStore';
import { createProjection, fromDisplay, toDisplay } from '../BoardProjection';

const wait = (ms: number) => new Promise<void>(r => setTimeout(() => r(), ms));
/** Lets timers and React updates interleave the way they do on a device (updates flush between short acts). */
const settle = async (ms: number) => { for (let t = 0; t < ms; t += 100) await act(async () => { await wait(100); }); };
const W = 360; const H = 480;
const base = (id: 'chess' | 'checkers', over: Partial<GameScreenProps> = {}): GameScreenProps => ({
  gameId: id, mode: 'ai', difficulty: 'easy', options: { level: 'beginner' },
  player1: { name: 'Ana', avatar: 'fox', color: 'coral' } as never, player2: { name: 'Ben', avatar: 'owl', color: 'sky' } as never,
  onExit: jest.fn(), onFinish: jest.fn(), ...over,
});
const mount = async (ui: React.ReactElement) => render(<SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: W, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>{ui}</SafeAreaProvider>);

async function layoutBoard(testID: string) {
  const el = screen.getByTestId(testID);
  await fireEvent(el, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: W, height: H } } });
  return el;
}
/** A real tap: touch down and up on the centre of a logical square, through the same projection the screen uses. */
async function tapSquare(el: ReturnType<typeof screen.getByTestId>, n: number, sq: number, flipped = false, mode: 'top' | 'perspective' = 'top') {
  const pj = createProjection({ width: W, height: H, n, mode });
  const d = toDisplay(sq, n, flipped); const pt = pj.point(d.col + 0.5, d.row + 0.5);
  const ev = { nativeEvent: { locationX: pt.x, locationY: pt.y } };
  await fireEvent(el, 'responderGrant', ev);
  await fireEvent(el, 'responderRelease', ev);
}
const sqName = (n: string) => (n.charCodeAt(0) - 97) + (8 - Number(n[1])) * 8;

beforeEach(() => {
  useStrategyStore.getState().resetAll();
  useTutorialStore.setState({ completed: { chess: true, checkers: true } });
});

describe('registry integration (Phase 9)', () => {
  it('Chess and Checkers are playable, lazy, and have complete definitions and stats', () => {
    for (const id of ['chess', 'checkers'] as const) {
      const g = getGame(id);
      expect(isGamePlayable(g)).toBe(true);
      expect(g.matchOptions.map(o => o.key)).toEqual(expect.arrayContaining(['level', 'theme', 'pieces', 'camera', 'practice']));
      expect(g.instructions.length).toBeGreaterThanOrEqual(3);
      expect(GAME_STATS[id]!.length).toBeGreaterThan(4);
      expect(typeof g.loadGameComponent).toBe('function'); // lazy: loaded by the host only when the game starts
    }
    expect(GAMES.filter(isGamePlayable)).toHaveLength(16);
    expect(getGame('chess').matchOptions.find(o => o.key === 'theme')!.choices).toHaveLength(6);
    expect(getGame('chess').matchOptions.find(o => o.key === 'pieces')!.choices).toHaveLength(6);
    expect(getGame('checkers').matchOptions.find(o => o.key === 'theme')!.choices).toHaveLength(6);
    expect(getGame('checkers').matchOptions.find(o => o.key === 'pieces')!.choices).toHaveLength(6);
    expect(getGame('checkers').matchOptions.find(o => o.key === 'variant')!.choices.map(c => c.value)).toEqual(['american', 'international']);
  });
});

describe('perspective projection round trip (touch accuracy)', () => {
  it('every square of both boards, flipped and not, maps pixel → logical square exactly', () => {
    for (const n of [8, 10]) for (const mode of ['top', 'perspective'] as const) for (const flipped of [false, true]) {
      const pj = createProjection({ width: W, height: H, n, mode });
      for (let sq = 0; sq < n * n; sq++) {
        const d = toDisplay(sq, n, flipped); const pt = pj.point(d.col + 0.5, d.row + 0.5);
        const hit = pj.squareAt(pt.x, pt.y)!;
        expect(fromDisplay(hit.col, hit.row, n, flipped)).toBe(sq);
      }
    }
  });
});

describe('Chess screen', () => {
  it('plays a tapped move, shows the computer reply, pauses, resigns and reports the result', async () => {
    const props = base('chess');
    const r = await mount(<ChessScreen {...props} />);
    const board = await layoutBoard('chess-board');
    expect(screen.getByTestId('chess-status').props.children).toBe('White to move');
    await act(async () => { await tapSquare(board, 8, sqName('e2')); });
    await act(async () => { await tapSquare(board, 8, sqName('e4')); });
    expect(String(screen.getByTestId('chess-status').props.children)).toMatch(/Black to move|White to move/);
    await settle(1800);
    expect(screen.getByTestId('chess-status').props.children).toBe('White to move'); // computer replied
    // pause
    await act(async () => { await fireEvent.press(screen.getByTestId('chess-menu')); });
    expect(screen.getByTestId('chess-pause-sheet')).toBeTruthy();
    await act(async () => { await fireEvent.press(screen.getByTestId('chess-resume')); });
    expect(screen.queryByTestId('chess-pause-sheet')).toBeNull();
    // the unfinished match is saved
    expect(useStrategyStore.getState().get('chess')!.moves.length).toBe(2);
    // resign → result sheet → results
    await act(async () => { await fireEvent.press(screen.getByTestId('chess-resign')); });
    await act(async () => { await fireEvent.press(screen.getByTestId('chess-resign-yes')); });
    await settle(900);
    expect(screen.getByTestId('chess-result')).toBeTruthy();
    expect(useStrategyStore.getState().get('chess')).toBeNull();
    await act(async () => { await fireEvent.press(screen.getByTestId('chess-result-done')); });
    expect(props.onFinish).toHaveBeenCalledTimes(1);
    const [outcome, summary] = (props.onFinish as jest.Mock).mock.calls[0];
    expect(outcome).toBe('p2');
    expect(summary.reason).toBe('forfeit');
    expect(summary.stats.totalMoves).toBe(2);
    r.unmount();
  });

  it('rejects an illegal tap, rapid duplicate taps and drag cancel without changing the position', async () => {
    const r = await mount(<ChessScreen {...base('chess', { mode: 'local' })} />);
    const board = await layoutBoard('chess-board');
    await act(async () => { await tapSquare(board, 8, sqName('e2')); });
    await act(async () => { await tapSquare(board, 8, sqName('e5')); }); // not a legal target
    expect(screen.getByTestId('chess-status').props.children).toBe('White to move');
    await act(async () => { for (let i = 0; i < 6; i++) await tapSquare(board, 8, sqName('d2')); }); // toggles selection, never moves
    expect(screen.getByTestId('chess-status').props.children).toBe('White to move');
    // drag e2 outside the board and release: cancelled
    const pj = createProjection({ width: W, height: H, n: 8, mode: 'top' });
    const a = pj.point(4.5, 6.5);
    await act(async () => {
      await fireEvent(board, 'responderGrant', { nativeEvent: { locationX: a.x, locationY: a.y } });
      await fireEvent(board, 'responderMove', { nativeEvent: { locationX: a.x + 40, locationY: a.y - 40 } });
      await fireEvent(board, 'responderRelease', { nativeEvent: { locationX: -50, locationY: -50 } });
    });
    expect(screen.getByTestId('chess-status').props.children).toBe('White to move');
    // a real drag e2 → e4 works in local play
    const b = pj.point(4.5, 4.5);
    await act(async () => {
      await fireEvent(board, 'responderGrant', { nativeEvent: { locationX: a.x, locationY: a.y } });
      await fireEvent(board, 'responderMove', { nativeEvent: { locationX: b.x, locationY: b.y + 30 } });
      await fireEvent(board, 'responderRelease', { nativeEvent: { locationX: b.x, locationY: b.y } });
    });
    expect(screen.getByTestId('chess-status').props.children).toBe('Black to move');
    r.unmount();
  });

  it('asks for a promotion piece and restores a saved match after remount', async () => {
    useStrategyStore.getState().save({ v: 1, gameId: 'chess', sig: 'local|medium|none', start: '8/P6k/8/8/8/8/6K1/8 w - - 0 1', moves: [], clocks: [], side: 'w', stats: {}, savedAt: 1 });
    // a save with no moves is ignored by restore only if invalid: add a real move so it is offered
    useStrategyStore.getState().save({ v: 1, gameId: 'chess', sig: 'local|medium|none', start: '8/P6k/8/8/8/8/6K1/8 w - - 0 1', moves: ['g2g3'], clocks: [], side: 'w', stats: {}, savedAt: 1 });
    const props = base('chess', { mode: 'local', options: { level: 'medium', clock: 'none' } });
    const r = await mount(<ChessScreen {...props} />);
    expect(screen.getByTestId('chess-restore-sheet')).toBeTruthy();
    await act(async () => { await fireEvent.press(screen.getByTestId('chess-restore-yes')); });
    const board = await layoutBoard('chess-board');
    expect(screen.getByTestId('chess-status').props.children).toBe('Black to move');
    await act(async () => { await tapSquare(board, 8, sqName('h7')); });
    await act(async () => { await tapSquare(board, 8, sqName('h6')); }); // black king moves
    expect(screen.getByTestId('chess-status').props.children).toBe('White to move');
    await settle(400);
    await act(async () => { await tapSquare(board, 8, sqName('a7')); });
    await act(async () => { await tapSquare(board, 8, sqName('a8')); });
    expect(screen.getByTestId('chess-promotion')).toBeTruthy();
    await act(async () => { await fireEvent.press(screen.getByTestId('chess-promo-2')); }); // underpromote to a knight
    // a knight against a bare king can never mate: the game ends as a draw by insufficient material
    expect(screen.getByTestId('chess-status').props.children).toBe('Insufficient material');
    r.unmount();
  });

  it('a corrupted save is ignored and discarded', async () => {
    useStrategyStore.getState().save({ v: 1, gameId: 'chess', sig: 'ai|beginner|none', start: 'not a fen', moves: ['e2e4'], clocks: [], side: 'w', stats: {}, savedAt: 1 });
    const r = await mount(<ChessScreen {...base('chess')} />);
    expect(screen.queryByTestId('chess-restore-sheet')).toBeNull();
    expect(useStrategyStore.getState().get('chess')).toBeNull();
    r.unmount();
  });

  it('first launch shows the interactive lesson, which can be completed move by move', async () => {
    useTutorialStore.setState({ completed: {} });
    const r = await mount(<ChessScreen {...base('chess')} />);
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByTestId('chess-lesson')).toBeTruthy();
    await act(async () => { await fireEvent.press(screen.getByTestId('chess-lesson-next')); });
    const board = await layoutBoard('chess-board');
    await act(async () => { await tapSquare(board, 8, sqName('e2')); });
    await act(async () => { await tapSquare(board, 8, sqName('e3')); }); // legal but not the requested move
    expect(screen.getByTestId('chess-lesson')).toBeTruthy();
    expect(screen.queryByTestId('chess-lesson-next')).toBeNull();
    await act(async () => { await tapSquare(board, 8, sqName('e2')); });
    await act(async () => { await tapSquare(board, 8, sqName('e4')); });
    expect(screen.getByTestId('chess-lesson-next')).toBeTruthy();
    await act(async () => { await fireEvent.press(screen.getByTestId('chess-lesson-skip')); });
    expect(useTutorialStore.getState().completed.chess).toBe(true);
    expect(screen.queryByTestId('chess-lesson')).toBeNull();
    r.unmount();
  });
});

describe('Checkers screen', () => {
  const sq8 = (row: number, col: number) => row * 8 + col;
  it('plays a tapped move on the American board and the computer answers', async () => {
    const r = await mount(<CheckersScreen {...base('checkers')} />);
    const board = await layoutBoard('ck-board');
    expect(screen.getByTestId('ck-status').props.children).toBe('Your turn');
    await act(async () => { await tapSquare(board, 8, sq8(5, 2)); });
    await act(async () => { await tapSquare(board, 8, sq8(4, 3)); });
    await settle(1000);
    expect(useStrategyStore.getState().get('checkers')!.moves.length).toBe(2);
    r.unmount();
  });
  it('International checkers uses the 10×10 board', async () => {
    const r = await mount(<CheckersScreen {...base('checkers', { options: { variant: 'international', level: 'beginner' } })} />);
    const board = await layoutBoard('ck-board');
    expect(String(screen.getByText(/Checkers/).props.children).length).toBeGreaterThan(0);
    await act(async () => { await tapSquare(board, 10, 6 * 10 + 1); });
    await act(async () => { await tapSquare(board, 10, 5 * 10 + 2); });
    await settle(800);
    expect(useStrategyStore.getState().get('checkers')!.start).toBe('international');
    r.unmount();
  });
  it('resigning ends the game and local mode reports the winner', async () => {
    const props = base('checkers', { mode: 'local' });
    const r = await mount(<CheckersScreen {...props} />);
    await layoutBoard('ck-board');
    await act(async () => { await fireEvent.press(screen.getByTestId('ck-resign')); });
    await act(async () => { await fireEvent.press(screen.getByTestId('ck-resign-yes')); });
    await settle(500);
    await act(async () => { await fireEvent.press(screen.getByTestId('ck-result-done')); });
    expect((props.onFinish as jest.Mock).mock.calls[0][0]).toBe('p2');
    r.unmount();
  });
  it('unmounting during an AI search cancels it cleanly', async () => {
    const r = await mount(<CheckersScreen {...base('checkers', { options: { level: 'expert' } })} />);
    const board = await layoutBoard('ck-board');
    await act(async () => { await tapSquare(board, 8, sq8(5, 2)); });
    await act(async () => { await tapSquare(board, 8, sq8(4, 3)); });
    r.unmount();
    await wait(300);
    expect(useStrategyStore.getState().get('checkers')!.moves.length).toBe(1); // the computer never moved after unmount
  });
});
