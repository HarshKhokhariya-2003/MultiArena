import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import RPSScreen from '../RockPaperScissorsGame';
import type { GameScreenProps } from '../../registry/gameTypes';
import { useCasualStore } from '../../../stores/useCasualStore';
import { makeRPSSave, parseRPSOptions, configSignature } from '../RPSSupport';

const base = (over: Partial<GameScreenProps> = {}): GameScreenProps => ({
  gameId: 'rockPaperScissors', mode: 'ai', difficulty: 'medium', options: { motion: 'quick' }, player1: { name: 'Ann', avatar: 'a', color: '#3BA3FF' }, player2: { name: 'Bo', avatar: 'b', color: '#FF6B5E' }, onExit: jest.fn(), onFinish: jest.fn(), ...over,
} as GameScreenProps);
const mount = async (ui: React.ReactElement) => render(<SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 700 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>{ui}</SafeAreaProvider>);
const press = async (id: string) => { await act(async () => { fireEvent.press(screen.getByTestId(id)); }); };

beforeEach(() => { useCasualStore.getState().resetAll(); });

describe('Rock Paper Scissors screen: single player', () => {
  it('opens with both players, three hand buttons and a lock button that needs a selection', async () => {
    await mount(<RPSScreen {...base()} />);
    expect(screen.getByTestId('rps-screen')).toBeTruthy();
    expect(screen.getByTestId('rps-player-1')).toBeTruthy();
    expect(screen.getByTestId('rps-player-2')).toBeTruthy();
    for (const c of ['rock', 'paper', 'scissors']) expect(screen.getByTestId(`rps-p1-choice-${c}`)).toBeTruthy();
    expect(screen.queryByTestId('rps-p1-choice-lizard')).toBeNull();
    expect(screen.queryByTestId('rps-p2-strip')).toBeNull();
    await press('rps-p1-lock');                                        // nothing selected: ignored
    expect(screen.getByTestId('rps-status-1').props.children).toBe('Choosing');
  });
  it('shows five hands for Lizard Spock', async () => {
    await mount(<RPSScreen {...base({ options: { variant: 'advanced', motion: 'quick' } })} />);
    for (const c of ['rock', 'paper', 'scissors', 'lizard', 'spock']) expect(screen.getByTestId(`rps-p1-choice-${c}`)).toBeTruthy();
  });
  it('locks a choice, runs the countdown and reveal, shows the outcome and offers the next round', async () => {
    await mount(<RPSScreen {...base()} />);
    await press('rps-p1-choice-paper');
    await press('rps-p1-lock');
    expect(screen.getByTestId('rps-status-1').props.children).toBe('Locked');
    expect(screen.getByTestId('rps-p1-lock').props.accessibilityLabel).toBe('Locked');
    await press('rps-p1-choice-rock');                                  // a locked choice cannot be changed
    expect(screen.getByTestId('rps-p1-choice-rock').props.accessibilityState.selected).toBe(false);
    await waitFor(() => expect(screen.getByTestId('rps-banner')).toBeTruthy(), { timeout: 6000 });
    await waitFor(() => expect(screen.getByTestId('rps-next')).toBeTruthy(), { timeout: 4000 });
    await press('rps-next');
    expect(screen.queryByTestId('rps-banner')).toBeNull();
    expect(screen.getByTestId('rps-status-1').props.children).toBe('Choosing');
  }, 20000);
  it('pauses from the menu, shows rules with the chart, and quits', async () => {
    const props = base({ options: { variant: 'advanced', motion: 'quick' } });
    await mount(<RPSScreen {...props} />);
    await press('rps-menu');
    expect(screen.getByTestId('rps-menu-sheet')).toBeTruthy();
    await press('rps-rules');
    expect(screen.getByTestId('rps-rules-sheet')).toBeTruthy();
    expect(screen.getByTestId('rps-chart')).toBeTruthy();
    expect(screen.getByTestId('rps-verbs').props.children).toHaveLength(10);
    await press('rps-rules-back');
    await press('rps-resume');
    expect(screen.queryByTestId('rps-menu-sheet')).toBeNull();
    await press('rps-menu');
    await press('rps-quit');
    expect(props.onExit).toHaveBeenCalled();
  });
  it('Endless can be ended from the menu, reports the result exactly once, and clears the save', async () => {
    const props = base({ options: { bestOf: 0, motion: 'quick' } });
    await mount(<RPSScreen {...props} />);
    await press('rps-menu');
    await press('rps-end');
    expect(screen.getByTestId('rps-results')).toBeTruthy();
    await press('rps-result-finish');
    await press('rps-result-finish');
    expect(props.onFinish).toHaveBeenCalledTimes(1);
    expect(useCasualStore.getState().saves.rps).toBeUndefined();
    const [, summary] = (props.onFinish as jest.Mock).mock.calls[0];
    expect(Object.keys(summary.stats).sort()).toEqual(['draws', 'lizard', 'longestStreak', 'paper', 'rock', 'roundLosses', 'roundWins', 'scissors', 'spock']);
  });
  it('offers to continue a saved match and discards a stale or invalid one', async () => {
    const s = parseRPSOptions({ motion: 'quick' }, 'medium');
    useCasualStore.getState().setSave('rps', makeRPSSave(configSignature('ai', s), [{ p1: 'rock', p2: 'paper' }, { p1: 'rock', p2: 'rock' }]));
    const view = await mount(<RPSScreen {...base()} />);
    expect(screen.getByTestId('rps-restore-sheet')).toBeTruthy();
    await press('rps-restore-yes');
    expect(screen.getByTestId('rps-score-2').props.children).toBe(1);
    expect(screen.getByText('Best of 3')).toBeTruthy();
    expect(screen.getByText('Round 2')).toBeTruthy();
    await view.unmount();
    useCasualStore.getState().setSave('rps', { v: 1, sig: 'junk', history: [['rock', 'paper']], savedAt: 1 });
    await mount(<RPSScreen {...base()} />);
    expect(screen.queryByTestId('rps-restore-sheet')).toBeNull();
  });
});

describe('Rock Paper Scissors screen: two players', () => {
  const local = (options: Record<string, string | number> = {}) => base({ mode: 'local', options: { motion: 'quick', ...options } });

  it('private turns: the screen is hidden between choices and no hand is revealed early', async () => {
    await mount(<RPSScreen {...local()} />);
    expect(screen.getByTestId('rps-p1-strip')).toBeTruthy();      // a single shared strip, player one's first
    expect(screen.queryByTestId('rps-p2-strip')).toBeNull();
    await press('rps-p1-choice-scissors');
    await press('rps-p1-lock');
    expect(screen.getByTestId('rps-pass')).toBeTruthy();
    expect(screen.getByText('Pass the device to Bo')).toBeTruthy();
    // nothing about the pick is visible anywhere
    expect(screen.queryByTestId('rps-banner')).toBeNull();
    expect(screen.queryByTestId('rps-word')).toBeNull();
    expect(screen.getByTestId('rps-p1-choice-scissors', { hidden: true }).props.accessibilityState.selected).toBe(false);   // selection cleared behind the overlay
    expect(screen.queryByTestId('rps-p1-choice-scissors')).toBeNull();                                                       // and the modal overlay hides the controls from assistive tech
    await press('rps-pass-ready');
    expect(screen.queryByTestId('rps-pass')).toBeNull();
    expect(screen.getByTestId('rps-p2-strip')).toBeTruthy();
    for (const c of ['rock', 'paper', 'scissors']) expect(screen.getByTestId(`rps-p2-choice-${c}`).props.accessibilityState.selected).toBe(false);
    await press('rps-p2-choice-rock');
    await press('rps-p2-lock');
    await waitFor(() => expect(screen.getByTestId('rps-banner')).toBeTruthy(), { timeout: 6000 });
    expect(screen.getByText('Bo wins the round!')).toBeTruthy();         // Ann's scissors lose to Bo's rock
  }, 20000);

  it('opposing sides: both strips are present, one rotated, and each side locks independently', async () => {
    await mount(<RPSScreen {...local({ select: 'opposing' })} />);
    const top = screen.getByTestId('rps-p2-strip');
    expect(JSON.stringify(top.props.style)).toContain('180deg');
    expect(screen.getByTestId('rps-p1-strip')).toBeTruthy();
    await press('rps-p2-choice-paper'); await press('rps-p2-lock');
    expect(screen.getByTestId('rps-status-2').props.children).toBe('Locked');
    expect(screen.getByTestId('rps-status-1').props.children).toBe('Choosing');
    expect(screen.queryByTestId('rps-banner')).toBeNull();
  });
});
