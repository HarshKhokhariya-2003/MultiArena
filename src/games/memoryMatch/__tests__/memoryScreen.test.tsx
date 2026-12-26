import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import MemoryMatchGame from '../MemoryMatchGame';
import { MemoryEngine, generateLayout } from '../MemoryEngine';
import { computeBoardLayout, cardRect } from '../components/boardLayout';
import { BOARDS } from '../MemoryConfig';
import { getGame, isGamePlayable } from '../../registry/gameSelectors';
import type { GameScreenProps } from '../../registry/gameTypes';
import { useCasualStore } from '../../../stores/useCasualStore';
import { useSettingsStore } from '../../../stores/useSettingsStore';

jest.setTimeout(40000);
const W = 400; const H = 800; const SEED_RANDOM = 0.5;
const SEED = Math.floor(SEED_RANDOM * 2147483000) + 1;

const base = (over: Partial<GameScreenProps> = {}): GameScreenProps => ({
  gameId: 'memoryMatch', mode: 'ai', difficulty: 'medium', options: { mode: 'versus', board: 'beginner', level: 'beginner' },
  player1: { name: 'Ann', avatar: 'fox', color: 'coral' }, player2: { name: 'Bo', avatar: 'owl', color: 'blue' }, onExit: jest.fn(), onFinish: jest.fn(), ...over,
} as GameScreenProps);

const mount = async (props: GameScreenProps) => {
  const r = await render(<SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: W, height: H }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}><MemoryMatchGame {...props} /></SafeAreaProvider>);
  await act(async () => { fireEvent(screen.getByTestId('mm-board', { includeHiddenElements: true }), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: W, height: H } } }); });
  return r;
};
const advance = async (ms: number) => { await act(async () => { await new Promise<void>(r => setTimeout(() => r(), ms)); }); };
const layoutOf = (board: keyof typeof BOARDS) => { const b = BOARDS[board]; return computeBoardLayout(8, 4, W - 16, H - 0 - 12 - 8, b.rows, b.cols); };
const tap = async (board: keyof typeof BOARDS, i: number) => {
  const r = cardRect(layoutOf(board), i);
  await act(async () => { fireEvent(screen.getByTestId('mm-board', { includeHiddenElements: true }), 'responderGrant', { nativeEvent: { locationX: r.cx, locationY: r.cy } }); });
};
const text = (id: string) => { const n = screen.getByTestId(id, { includeHiddenElements: true }); if (n.props.accessibilityLabel) return String(n.props.accessibilityLabel).replace(/^\D+/, '').split('/')[0].trim(); const c = n.props.children; return Array.isArray(c) ? c.join('') : String(c); };
const layout = (board: keyof typeof BOARDS) => generateLayout(BOARDS[board].pairs * 2, SEED);
const pairOf = (ids: number[], i: number) => ids.findIndex((v, j) => j !== i && v === ids[i]);
const otherOf = (ids: number[], i: number) => ids.findIndex((v, j) => j !== i && v !== ids[i]);

beforeEach(() => { jest.spyOn(Math, 'random').mockReturnValue(SEED_RANDOM); useCasualStore.getState().resetAll(); useSettingsStore.setState({ reduceMotion: true, sound: false, haptics: false }); });
afterEach(() => { jest.restoreAllMocks(); });

describe('registry', () => {
  it('Memory Match is playable and described', () => {
    const g = getGame('memoryMatch');
    expect(isGamePlayable(g)).toBe(true);
    expect(g.matchOptions.map(o => o.key)).toEqual(expect.arrayContaining(['mode', 'board', 'level', 'collection', 'env', 'turnRule', 'timeLimit', 'moveLimit']));
  });
});

describe('Memory Match screen', () => {
  it('counts down, accepts taps, scores a match and keeps the turn', async () => {
    await mount(base());
    expect(screen.getByTestId('mm-screen')).toBeTruthy();
    expect(screen.getByTestId('mm-player-1')).toBeTruthy(); expect(screen.getByTestId('mm-player-2')).toBeTruthy();
    await advance(400); expect(screen.getByTestId('mm-countdown')).toBeTruthy();
    const ids = layout('beginner');
    await tap('beginner', 0); // taps during the countdown are ignored
    expect(text('mm-attempts')).toBe('0');
    await advance(1900);
    expect(screen.queryByTestId('mm-countdown')).toBeNull();
    await tap('beginner', 0); await tap('beginner', pairOf(ids, 0));
    await tap('beginner', otherOf(ids, 0)); // locked while resolving
    expect(text('mm-attempts')).toBe('1');
    await advance(1000);
    expect(text('mm-score-1')).toBe('1'); expect(text('mm-left')).toBe('2');
  });

  it('a mismatch passes the turn to the computer, which then plays by itself', async () => {
    await mount(base());
    await advance(2000);
    const ids = layout('beginner');
    await tap('beginner', 0); await tap('beginner', otherOf(ids, 0));
    await advance(1200);
    expect(text('mm-attempts')).toBe('1');
    await advance(6000);
    expect(Number(text('mm-attempts'))).toBeGreaterThanOrEqual(2);
  });

  it('pauses, shows the rules, restarts and leaves', async () => {
    const props = base();
    await mount(props);
    await advance(2000);
    await act(async () => { fireEvent.press(screen.getByTestId('mm-pause')); });
    expect(screen.getByTestId('mm-menu-sheet')).toBeTruthy();
    const ids = layout('beginner');
    await tap('beginner', 0); // ignored while paused
    await advance(500); expect(text('mm-attempts')).toBe('0');
    await act(async () => { fireEvent.press(screen.getByTestId('mm-rules')); });
    expect(screen.getByTestId('mm-rules-sheet')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByTestId('mm-rules-back')); });
    await act(async () => { fireEvent.press(screen.getByTestId('mm-resume')); });
    expect(screen.queryByTestId('mm-menu-sheet')).toBeNull();
    await tap('beginner', 0); await tap('beginner', otherOf(ids, 0)); await advance(500);
    await act(async () => { fireEvent.press(screen.getByTestId('mm-pause')); });
    await act(async () => { fireEvent.press(screen.getByTestId('mm-restart')); });
    await advance(2000);
    expect(text('mm-attempts')).toBe('0');
    await act(async () => { fireEvent.press(screen.getByTestId('mm-pause')); });
    await act(async () => { fireEvent.press(screen.getByTestId('mm-quit')); });
    await act(async () => { fireEvent.press(screen.getByTestId('mm-quit-yes')); });
    expect(props.onExit).toHaveBeenCalledTimes(1);
  });

  it('solo: clearing the board shows the result, records, and reports once through onFinish', async () => {
    const props = base({ options: { mode: 'solo', board: 'beginner' } });
    await mount(props);
    expect(screen.queryByTestId('mm-player-2')).toBeNull();
    await advance(2000);
    const ids = layout('beginner');
    const done = new Set<number>();
    for (let i = 0; i < ids.length; i++) { if (done.has(i)) continue; const p = pairOf(ids, i); await tap('beginner', i); await tap('beginner', p); done.add(i); done.add(p); await advance(900); }
    await advance(2500);
    expect(screen.getByTestId('mm-result')).toBeTruthy();
    expect(screen.getByTestId('mm-result-pairs').props.accessibilityLabel).toBe('Pairs 3');
    expect(screen.getByTestId('mm-record')).toBeTruthy();
    expect(useCasualStore.getState().records['memory.solo.beginner.attempts']).toBe(3);
    expect(useCasualStore.getState().saves.memory).toBeUndefined();
    await act(async () => { fireEvent.press(screen.getByTestId('mm-result-done')); });
    await act(async () => { fireEvent.press(screen.getByTestId('mm-result-done')); });
    expect(props.onFinish).toHaveBeenCalledTimes(1);
    const [outcome, summary] = (props.onFinish as jest.Mock).mock.calls[0];
    expect(outcome).toBe('p1');
    expect(summary.stats).toMatchObject({ pairs: 3, attempts: 3, accuracy: 1, longestStreak: 3 });
    expect(typeof summary.stats.timeSec).toBe('number');
  });

  it('offers to continue a saved game, restores the score, and ignores a stale save', async () => {
    const e = new MemoryEngine({ rows: 2, cols: 3, players: 2, turnRule: 'again', previewMs: 0, timeLimitMs: null, moveLimit: null, seed: 77 });
    const a = e.cards.findIndex(c => c.state === 'down'); e.select(a); e.select(e.cards.findIndex((c, j) => j !== a && c.identity === e.cards[a].identity)); e.resolve();
    useCasualStore.getState().setSave('memory', e.save('versus|ai|beginner|animals|again|beginner|90|normal', { ai: null, challenge: 0, now: 1 }));
    const props = base();
    await mount(props);
    expect(screen.getByTestId('mm-restore-sheet')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByTestId('mm-restore-yes')); });
    await advance(2000);
    expect(text('mm-score-1')).toBe('1'); expect(text('mm-left')).toBe('2');
  });

  it('a stale or corrupt save is discarded without a prompt', async () => {
    useCasualStore.getState().setSave('memory', { v: 1, sig: 'other', junk: true });
    await mount(base());
    expect(screen.queryByTestId('mm-restore-sheet')).toBeNull();
    expect(useCasualStore.getState().saves.memory).toBeUndefined();
  });

  it('the challenge ladder starts at the first unplayed level and shows its badge', async () => {
    useCasualStore.getState().raiseProgress('memory.level', 4);
    await mount(base({ options: { mode: 'progressive' } }));
    await advance(300);
    expect(screen.getByTestId('mm-challenge')).toBeTruthy();
    expect(screen.getByTestId('mm-player-1').props.accessibilityLabel).toContain('Ann');
    expect(screen.queryByTestId('mm-player-2')).toBeNull();
  });

  it('Time Attack shows a clock and Preview offers to hide the cards early', async () => {
    await mount(base({ options: { mode: 'timeAttack', board: 'beginner', timeLimit: 60 } }));
    await advance(2000);
    expect(screen.getByTestId('mm-time')).toBeTruthy();
  });
  it('Preview shows the memorise note and the ready button', async () => {
    await mount(base({ options: { mode: 'preview', board: 'beginner' } }));
    await advance(2000);
    expect(screen.getByTestId('mm-skip-preview')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByTestId('mm-skip-preview')); });
    expect(screen.queryByTestId('mm-skip-preview')).toBeNull();
  });
});
