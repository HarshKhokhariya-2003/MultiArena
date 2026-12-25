import React, { Suspense, useEffect, useMemo } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { GameErrorBoundary } from '../../games/shared/components/GameErrorBoundary';
import { EmptyState } from '../../components/common/EmptyState';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { isGamePlayable } from '../../games/registry/gameSelectors';
import type { RootScreenProps } from '../../navigation/types';
import { useFavoritesStore } from '../../stores/useFavoritesStore';
import { DEFAULT_P1, DEFAULT_P2, usePlayerStore } from '../../stores/usePlayerStore';
import { useGameStore } from '../../stores/useGameStore';
import { useMatchHistoryStore } from '../../stores/useMatchHistoryStore';
import { gameColors as colors } from '../../theme';
import { parseGameplayParams } from '../../utils/navigationParams';

/**
 * Host for registered gameplay components. It validates route params and refuses to render anything for games
 * without a registered engine, so a fake gameplay screen can never be launched.
 */
export function GameplayScreen({ navigation, route }: RootScreenProps<'Gameplay'>) {
  const parsed = useMemo(() => parseGameplayParams(route.params), [route.params]);
  const markPlayed = useFavoritesStore(s => s.markPlayed);
  const recordMatch = useMatchHistoryStore(s => s.record);
  const pending = useGameStore(s => s.pending);
  const fallback1 = usePlayerStore(s => s.player1);
  const fallback2 = usePlayerStore(s => s.player2);
  const game = parsed?.game ?? null;
  const loader = game && isGamePlayable(game) ? game.loadGameComponent : null;
  const Game = useMemo(() => (loader ? React.lazy(loader) : null), [loader]);

  useEffect(() => {
    if (game && Game) markPlayed(game.id);
  }, [game, Game, markPlayed]);

  if (!parsed || !game || !Game) {
    return (
      <ScreenContainer testID="gameplay-unavailable">
        <EmptyState
          icon="lock"
          title={game ? `${game.title} isn’t playable yet` : 'Invalid match'}
          message={game ? 'Gameplay for this game is still in development.' : 'The match settings were not valid.'}
          actionLabel="Go back"
          onAction={navigation.goBack}
        />
      </ScreenContainer>
    );
  }

  const mine = pending && pending.gameId === game.id ? pending : null;
  return (
    <View style={styles.root} testID="gameplay-screen">
      <GameErrorBoundary onExit={navigation.goBack}>
      <Suspense fallback={<ActivityIndicator style={styles.loader} color={colors.accent} />}>
        <Game
          gameId={game.id}
          mode={parsed.mode}
          difficulty={parsed.difficulty}
          options={parsed.options}
          player1={mine?.player1 ?? fallback1 ?? DEFAULT_P1}
          player2={mine?.player2 ?? fallback2 ?? DEFAULT_P2}
          onExit={navigation.goBack}
          onFinish={(outcome, summary) => {
            const p1 = mine?.player1 ?? fallback1 ?? DEFAULT_P1;
            const p2 = mine?.player2 ?? fallback2 ?? DEFAULT_P2;
            recordMatch({
              gameId: game.id, mode: parsed.mode, difficulty: parsed.difficulty, options: parsed.options,
              playerNames: [p1.name, parsed.mode === 'ai' ? 'Computer' : p2.name], summary,
            });
            navigation.replace('GameResult', { gameId: game.id, outcome });
          }}
        />
      </Suspense>
      </GameErrorBoundary>
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.background }, loader: { flex: 1 } });
