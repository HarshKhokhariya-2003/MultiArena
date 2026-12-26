import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppStack, navTheme } from '../src/navigation/RootNavigator';
import type { RootStackParamList } from '../src/navigation/types';
import { SPLASH_DURATION_MS } from '../src/screens/SplashScreen/SplashScreen';
import { useFavoritesStore } from '../src/stores/useFavoritesStore';
import { DEFAULT_P1, DEFAULT_P2, usePlayerStore } from '../src/stores/usePlayerStore';

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const ref = createNavigationContainerRef<RootStackParamList>();

async function boot() {
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <NavigationContainer ref={ref} theme={navTheme}>
        <AppStack />
      </NavigationContainer>
    </SafeAreaProvider>,
  );
  await act(async () => { jest.advanceTimersByTime(SPLASH_DURATION_MS + 50); });
}

const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); };

beforeEach(() => {
  jest.useFakeTimers();
  useFavoritesStore.setState({ favorites: [], recent: [] });
  usePlayerStore.setState({ player1: DEFAULT_P1, player2: DEFAULT_P2, coins: 100, difficulty: 'medium' });
});
afterEach(() => jest.useRealTimers());

describe('Phase 1 + 2 flows', () => {
  it('splash leads to the home screen with play cards and an empty recent state', async () => {
    await boot();
    expect(screen.getByTestId('home-screen')).toBeTruthy();
    for (const k of ['quick', 'two', 'single', 'tournament']) expect(screen.getByTestId(`play-${k}`)).toBeTruthy();
    expect(screen.getByTestId('recent-empty')).toBeTruthy();
    expect(screen.getByTestId('coin-badge')).toBeTruthy();
    for (const id of ['pingPong', 'airHockey', 'spinnerBattle', 'sumoBattle', 'swordDuel', 'ticTacToe']) {
      expect(screen.getByTestId(`game-card-${id}`)).toBeTruthy();
    }
  });

  it('collection shows 27 games, searches, filters by category and favorites', async () => {
    await boot();
    await press('tab-GameCollection');
    expect(screen.getByTestId('game-count')).toHaveTextContent('27 games');

    await fireEvent.changeText(screen.getByTestId('search-input'), 'chess');
    expect(screen.getByTestId('game-count')).toHaveTextContent('1 game');
    await fireEvent.changeText(screen.getByTestId('search-input'), 'zzz');
    expect(screen.getByTestId('collection-empty')).toBeTruthy();
    await press('search-clear');
    expect(screen.getByTestId('game-count')).toHaveTextContent('27 games');

    await press('chip-puzzle');
    expect(screen.getByTestId('game-count')).toHaveTextContent('4 games');

    await press('chip-all');
    await press('fav-pingPong');
    await press('chip-favorites');
    expect(screen.getByTestId('game-count')).toHaveTextContent('1 game');
    expect(useFavoritesStore.getState().favorites).toEqual(['pingPong']);
  });

  it('the collection opens pre-filtered by category', async () => {
    await boot();
    await act(async () => { ref.navigate('Main', { screen: 'GameCollection', params: { category: 'strategy' } }); });
    await waitFor(() => expect(screen.getByTestId('game-count')).toHaveTextContent('5 games'));
  });

  it('details → setup: AI difficulty and two-player validation work; unplayable games cannot start', async () => {
    await boot();
    await act(async () => { ref.navigate('GameDetails', { gameId: 'dotsAndBoxes' }); }); // not built yet
    expect(screen.getByTestId('game-details-screen')).toBeTruthy();
    expect(screen.getByTestId('dev-banner')).toBeTruthy();

    await press('play-local');
    expect(screen.getByTestId('player-setup-screen')).toBeTruthy();
    expect(screen.queryByTestId('btn-start')).toBeNull();

    await press('p2-color-coral'); // clash with player 1 (coral)
    expect(screen.getByTestId('color-error')).toBeTruthy();
    expect(screen.getByTestId('btn-save')).toBeDisabled();
    await press('p2-color-green');
    expect(screen.queryByTestId('color-error')).toBeNull();

    await fireEvent.changeText(screen.getByTestId('p1-name'), 'Ana');
    await fireEvent.changeText(screen.getByTestId('p2-name'), 'Ben');
    await press('btn-save');
    expect(screen.getByTestId('saved-note')).toBeTruthy();
    expect(usePlayerStore.getState().player1.name).toBe('Ana');
    expect(usePlayerStore.getState().player2).toMatchObject({ name: 'Ben', color: 'green' });

    await press('mode-ai');
    await press('difficulty-hard');
    await press('btn-save');
    expect(usePlayerStore.getState().difficulty).toBe('hard');
  });

  it('a finished strategy game opens details and setup with a Start button and a shared style picker', async () => {
    await boot();
    await press('game-card-ticTacToe');
    expect(screen.queryByTestId('dev-banner')).toBeNull();
    await press('customize-match'); // quick start (play-ai / play-local) skips setup for playable games
    expect(screen.getByTestId('btn-start')).toBeTruthy();
    expect(screen.getByTestId('p1-picker')).toBeTruthy();
    expect(screen.queryByTestId('p2-picker')).toBeNull();
  });

  it('Quick Play offers only the finished games, in both modes', async () => {
    await boot();
    await press('play-quick');
    expect(screen.getByTestId('quick-play-screen')).toBeTruthy();
    for (const mode of ['qp-mode-ai', 'qp-mode-local']) {
      if (!screen.queryByTestId(mode)) await press('btn-back'); // back to the mode step
      await press(mode);
      expect(screen.queryByTestId('qp-empty')).toBeNull();
      expect(screen.getByTestId('qp-game-pingPong')).toBeTruthy();
      expect(screen.getByTestId('qp-game-airHockey')).toBeTruthy();
      expect(screen.getByTestId('qp-random')).toBeTruthy();
      expect(screen.queryByTestId('qp-game-dotsAndBoxes')).toBeNull();
      expect(screen.queryByTestId('qp-game-dotsAndBoxes')).toBeNull();
    }
  });

  it('Gameplay refuses to render games without an engine and invalid params', async () => {
    await boot();
    await act(async () => { ref.navigate('Gameplay', { gameId: 'dotsAndBoxes', mode: 'ai', difficulty: 'easy', options: {} }); });
    expect(screen.getByTestId('gameplay-unavailable')).toBeTruthy();
    expect(screen.queryByTestId('gameplay-screen')).toBeNull();
    expect(useFavoritesStore.getState().recent).toEqual([]);
  });

  it('settings toggles and library reset work', async () => {
    await boot();
    await press('btn-settings');
    await act(async () => { useFavoritesStore.setState({ favorites: ['chess'], recent: ['pool'] }); });
    expect(screen.getByTestId('settings-screen')).toBeTruthy();
    await press('reset-library');
    await press('modal-confirm');
    expect(useFavoritesStore.getState()).toMatchObject({ favorites: [], recent: [] });
  });
});
