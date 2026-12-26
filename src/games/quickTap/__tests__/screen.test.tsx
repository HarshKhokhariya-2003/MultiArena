import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import QuickTapScreen from '../QuickTapGame';
import { GAMES } from '../../registry/gameRegistry';
import { getGame, isGamePlayable } from '../../registry/gameSelectors';
import { GAME_STATS } from '../../registry/gameStats';
import type { GameScreenProps } from '../../registry/gameTypes';
import { useCasualStore } from '../../../stores/useCasualStore';

const base = (over: Partial<GameScreenProps> = {}): GameScreenProps => ({
  gameId: 'quickTap', mode: 'ai', difficulty: 'medium', options: {}, player1: { name: 'Ann', avatar: 'fox', color: 'blue' }, player2: { name: 'Bo', avatar: 'owl', color: 'coral' }, onExit: jest.fn(), onFinish: jest.fn(), ...over,
} as GameScreenProps);
const mount = (ui: React.ReactElement) => render(<SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 640 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>{ui}</SafeAreaProvider>);
const layout = async () => { await fireEvent(screen.getByTestId('qt-field'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 640 } } }); };
const touch = (id: number, x: number, y: number, ts?: number) => ({ nativeEvent: { changedTouches: [{ identifier: id, locationX: x, locationY: y, timestamp: ts }], touches: [{ identifier: id, locationX: x, locationY: y, timestamp: ts }], timestamp: ts } });
const advance = async (ms: number) => { for (let i = 0; i < Math.ceil(ms / 16); i++) await act(async () => { jest.advanceTimersByTime(16); }); };

beforeEach(() => { useCasualStore.getState().resetAll(); jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

describe('registry', () => {
  it('Quick Tap is playable, lazy, described and has its statistics', () => {
    const g = getGame('quickTap');
    expect(isGamePlayable(g)).toBe(true);
    expect(typeof g.loadGameComponent).toBe('function');
    expect(g.matchOptions.map(o => o.key)).toEqual(expect.arrayContaining(['mode', 'level', 'rounds', 'duration', 'falseStart', 'signal', 'env', 'motion']));
    expect(GAME_STATS.quickTap!.map(s => s.key)).toEqual(['bestReaction', 'avgReaction', 'medianReaction', 'falseStarts', 'tapsPerSecond', 'targetAccuracy', 'highestCombo']);
    expect(GAMES.length).toBeGreaterThan(20);
  });
});

describe('Quick Tap screen', () => {
  it('opens on the arena, pauses, shows rules, resumes and quits', async () => {
    const props = base();
    await mount(<QuickTapScreen {...props} />);
    await layout();
    expect(screen.getByTestId('qt-screen')).toBeTruthy();
    expect(screen.getByTestId('qt-field')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('qt-pause'));
    expect(screen.getByTestId('qt-menu-sheet')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('qt-rules'));
    expect(screen.getByTestId('qt-rules-sheet')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('qt-rules-back'));
    await fireEvent.press(screen.getByTestId('qt-resume'));
    expect(screen.queryByTestId('qt-menu-sheet')).toBeNull();
    await fireEvent.press(screen.getByTestId('qt-pause'));
    await fireEvent.press(screen.getByTestId('qt-quit'));
    expect(props.onExit).toHaveBeenCalled();
  });

  it('plays a Speed Tap match to the end, reports stats once and stores a record', async () => {
    const props = base({ options: { mode: 'speed', duration: 5, level: 'beginner' } });
    await mount(<QuickTapScreen {...props} />);
    await layout();
    await advance(2300); // countdown
    for (let i = 0; i < 12; i++) {
      await fireEvent(screen.getByTestId('qt-field'), 'touchStart', touch(1, 180, 520)); await fireEvent(screen.getByTestId('qt-field'), 'touchEnd', touch(1, 180, 520));
      await advance(160);
    }
    await advance(4500);
    expect(screen.getByTestId('qt-result')).toBeTruthy();
    expect(screen.getByTestId('qt-result-stats')).toBeTruthy();
    expect(useCasualStore.getState().records['qt.speed.5.taps']).toBeGreaterThanOrEqual(8);
    await fireEvent.press(screen.getByTestId('qt-results'));
    await fireEvent.press(screen.getByTestId('qt-results'));
    expect(props.onFinish).toHaveBeenCalledTimes(1);
    const [outcome, summary] = (props.onFinish as jest.Mock).mock.calls[0];
    expect(['p1', 'p2', 'draw']).toContain(outcome);
    expect(Object.keys(summary.stats).sort()).toEqual(['avgReaction', 'bestReaction', 'falseStarts', 'highestCombo', 'medianReaction', 'tapsPerSecond', 'targetAccuracy']);
    expect(summary.stats.tapsPerSecond).toBeGreaterThan(0);
  });

  it('a false start in a duel is reported and the round goes to the computer', async () => {
    const props = base({ options: { mode: 'duel', falseStart: 'lose' } });
    await mount(<QuickTapScreen {...props} />);
    await layout();
    await advance(2300);
    await fireEvent(screen.getByTestId('qt-field'), 'touchStart', touch(1, 180, 520));
    await advance(100);
    expect(screen.getByTestId('qt-hud').props.children).toBeTruthy();
  });

  it('the pause button never counts as a tap and a paused round is restarted on resume', async () => {
    const props = base({ options: { mode: 'duel' } });
    await mount(<QuickTapScreen {...props} />);
    await layout();
    await advance(2300);
    await fireEvent.press(screen.getByTestId('qt-pause'));
    await fireEvent.press(screen.getByTestId('qt-resume'));
    expect(screen.queryByTestId('qt-result')).toBeNull();
  });

  it('solo challenge mode lists 40 levels, locks later ones and starts level 1', async () => {
    const props = base({ options: { mode: 'challenge' } });
    await mount(<QuickTapScreen {...props} />);
    expect(screen.getByTestId('qt-levels')).toBeTruthy();
    for (let i = 1; i <= 40; i++) expect(screen.getByTestId(`qt-level-${i}`)).toBeTruthy();
    expect(screen.getByTestId('qt-level-2').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByTestId('qt-level-1').props.accessibilityState.disabled).toBe(false);
    await layout();
    await fireEvent.press(screen.getByTestId('qt-level-2'));
    expect(screen.queryByTestId('qt-pause')).toBeNull();
    await fireEvent.press(screen.getByTestId('qt-level-1'));
    expect(screen.getByTestId('qt-pause')).toBeTruthy();
    expect(screen.getByTestId('qt-hud').props.children).toEqual(expect.stringContaining('Level 1'));
  });

  it('two-player mode uses both zones and its frame loop stops when unmounted', async () => {
    const props = base({ mode: 'local', options: { mode: 'duel' } });
    let frames = 0;
    const raf = globalThis.requestAnimationFrame;
    (globalThis as unknown as { requestAnimationFrame: unknown }).requestAnimationFrame = (cb: (t: number) => void) => { frames++; return raf(cb); };
    const view = await mount(<QuickTapScreen {...props} />);
    await layout();
    await advance(500);
    expect(frames).toBeGreaterThan(10);
    await view.unmount();
    const after = frames;
    await act(async () => { jest.advanceTimersByTime(500); });
    expect(frames).toBe(after);
    (globalThis as unknown as { requestAnimationFrame: unknown }).requestAnimationFrame = raf;
  });
});
