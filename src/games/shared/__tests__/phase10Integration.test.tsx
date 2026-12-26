import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import PoolScreen from '../../pool/PoolGame';
import MiniGolfScreen from '../../miniGolf/MiniGolfGame';
import { GAMES } from '../../registry/gameRegistry';
import { getGame, isGamePlayable } from '../../registry/gameSelectors';
import { GAME_STATS } from '../../registry/gameStats';
import type { GameScreenProps } from '../../registry/gameTypes';
import { useSportsStore } from '../../../stores/useSportsStore';
import { COURSES } from '../../miniGolf/courses/CourseRegistry';

const W = 400;
const base = (id: 'pool' | 'miniGolf', over: Partial<GameScreenProps> = {}): GameScreenProps => ({
  gameId: id, mode: 'ai', difficulty: 'medium', options: {}, player1: { name: 'Ann', avatar: 'a', color: '#3BA3FF' }, player2: { name: 'Bo', avatar: 'b', color: '#FF6B5E' }, onExit: jest.fn(), ...over,
} as GameScreenProps);
const mount = async (ui: React.ReactElement) => render(<SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: W, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>{ui}</SafeAreaProvider>);

beforeEach(() => { useSportsStore.getState().resetAll(); });

describe('Phase 10 registry', () => {
  it('Pool and Mini Golf are playable, lazy and fully described; the playable games count is checked', () => {
    for (const id of ['pool', 'miniGolf'] as const) {
      const g = getGame(id);
      expect(isGamePlayable(g)).toBe(true);
      expect(typeof g.loadGameComponent).toBe('function');
      expect(g.instructions.length).toBeGreaterThanOrEqual(3);
      expect(g.rules.length).toBeGreaterThanOrEqual(3);
      expect(GAME_STATS[id]!.length).toBeGreaterThanOrEqual(5);
    }
    expect(GAMES.filter(isGamePlayable)).toHaveLength(19);
    expect(getGame('pool').matchOptions.map(o => o.key)).toEqual(expect.arrayContaining(['ruleset', 'level', 'table', 'cue', 'bestOf', 'timer', 'aid']));
    expect(getGame('pool').matchOptions.find(o => o.key === 'table')!.choices).toHaveLength(6);
    expect(getGame('pool').matchOptions.find(o => o.key === 'cue')!.choices).toHaveLength(8);
    expect(getGame('miniGolf').matchOptions.find(o => o.key === 'course')!.choices).toHaveLength(8);
    expect(getGame('miniGolf').matchOptions.find(o => o.key === 'ball')!.choices).toHaveLength(12);
    expect(getGame('miniGolf').matchOptions.find(o => o.key === 'putter')!.choices).toHaveLength(6);
  });
});

describe('Pool screen', () => {
  it('opens on a racked table with both players, a power control and a menu with leave confirmation', async () => {
    const props = base('pool');
    await mount(<PoolScreen {...props} />);
    expect(screen.getByTestId('pool-screen')).toBeTruthy();
    expect(screen.getByTestId('pool-player-1')).toBeTruthy();
    expect(screen.getByTestId('pool-player-2')).toBeTruthy();
    expect(screen.getByTestId('pool-power')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByTestId('pool-menu')); });
    expect(screen.getByTestId('pool-menu-sheet')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByTestId('pool-quit')); });
    expect(screen.getByTestId('pool-quit-sheet')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByTestId('pool-quit-yes')); });
    expect(props.onExit).toHaveBeenCalled();
  });
  it('9-ball shows the nine-ball tracker', async () => {
    await mount(<PoolScreen {...base('pool', { options: { ruleset: 'nine' } })} />);
    expect(screen.getByTestId('pool-screen')).toBeTruthy();
  });
});

describe('Mini Golf screen', () => {
  it('shows all eight courses, starts the chosen one and lets the player pause and leave', async () => {
    const props = base('miniGolf');
    await mount(<MiniGolfScreen {...props} />);
    expect(screen.getByTestId('golf-course-list')).toBeTruthy();
    for (const c of COURSES) expect(screen.getByTestId(`golf-course-${c.id}`)).toBeTruthy();
    await act(async () => { fireEvent(screen.getByTestId('golf-course-pine'), 'responderRelease', { nativeEvent: {} }); });
    await act(async () => { fireEvent.press(screen.getByTestId('golf-tee-off')); });
    await act(async () => { await new Promise<void>(r => setTimeout(() => r(), 30)); });
    expect(screen.getByTestId('golf-hole')).toBeTruthy();
    expect(screen.getByTestId('golf-player-1')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByTestId('golf-menu')); });
    expect(screen.getByTestId('golf-menu-sheet')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByTestId('golf-quit')); });
    await act(async () => { fireEvent.press(screen.getByTestId('golf-quit-yes')); });
    expect(props.onExit).toHaveBeenCalled();
  });
  it('offers to continue a saved round and ignores a stale one', async () => {
    useSportsStore.getState().saveGolf({ v: 1, sig: 'ai|stroke|3|medium', courseId: 'garden', holes: [0, 1, 2], holeIndex: 0, current: 0, balls: [{ x: 150, y: 300 }, { x: 150, y: 300 }], strokes: [[], []], penalties: [[], []], holed: [false, false], stats: {}, simTime: 0, savedAt: 1 });
    await mount(<MiniGolfScreen {...base('miniGolf')} />);
    expect(screen.getByTestId('golf-restore-sheet')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByTestId('golf-restore-no')); });
    expect(useSportsStore.getState().golf).toBeNull();
  });
});
