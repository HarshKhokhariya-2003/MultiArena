import React, { useCallback, useState } from 'react';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { AppHeader } from '../../components/common/AppHeader';
import { ArcadeButton } from '../../components/common/ArcadeButton';
import { AnimatedPressable } from '../../components/common/AnimatedPressable';
import { EmptyState } from '../../components/common/EmptyState';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { GameModeCard } from '../../components/arcade/GameModeCard';
import { GameThumbnail } from '../../components/arcade/GameThumbnail';
import { CATEGORY_LABELS } from '../../games/registry/gameCategories';
import { getQuickPlayGames } from '../../games/registry/gameSelectors';
import type { GameDefinition, GameMode } from '../../games/registry/gameTypes';
import type { RootScreenProps } from '../../navigation/types';
import { colors, radius, spacing, typography } from '../../theme';

/** Home → Quick Play → Game mode → Available game → Player setup. Only playable games are ever offered. */
export function QuickPlayScreen({ navigation }: RootScreenProps<'QuickPlay'>) {
  const [mode, setMode] = useState<GameMode | null>(null);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (mode) {
          setMode(null);
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, [mode]),
  );

  const onBack = () => (mode ? setMode(null) : navigation.goBack());
  const choose = (game: GameDefinition) => mode && navigation.navigate('PlayerSetup', { gameId: game.id, mode });
  const games = mode ? getQuickPlayGames(mode) : [];

  const random = () => {
    if (games.length === 0) return;
    choose(games[Math.floor(Math.random() * games.length)]);
  };

  return (
    <ScreenContainer scroll testID="quick-play-screen">
      <AppHeader title="Quick Play" onBack={onBack} />
      {!mode ? (
        <View style={styles.stack}>
          <Text style={styles.step}>Step 1 · Choose a mode</Text>
          <GameModeCard testID="qp-mode-local" title="Two Players" subtitle="Share this device with a friend" icon="users" tint={colors.playerOne} onPress={() => setMode('local')} />
          <GameModeCard testID="qp-mode-ai" title="Single Player" subtitle="Play against the AI" icon="robot" tint={colors.playerTwo} onPress={() => setMode('ai')} />
        </View>
      ) : games.length === 0 ? (
        <EmptyState
          testID="qp-empty"
          icon="lock"
          title="No playable games yet"
          message="Quick Play only offers games that are ready to play, and none are available in this build. Browse the collection to see what’s coming."
          actionLabel="Browse collection"
          onAction={() => navigation.navigate('Main', { screen: 'GameCollection' })}
        />
      ) : (
        <View style={styles.stack}>
          <Text style={styles.step}>Step 2 · Pick a game</Text>
          <ArcadeButton testID="qp-random" label="Surprise me" icon="bolt" onPress={random} />
          {games.map(g => (
            <AnimatedPressable key={g.id} testID={`qp-game-${g.id}`} onPress={() => choose(g)} accessibilityLabel={g.title} style={styles.row}>
              <View style={styles.rowInner}>
                <GameThumbnail game={g} size={64} rounded={radius.sm} />
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{g.title}</Text>
                  <Text style={styles.rowSub}>{CATEGORY_LABELS[g.category]}</Text>
                </View>
              </View>
            </AnimatedPressable>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.md },
  step: { ...typography.caption, color: colors.accent, textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: spacing.xs },
  row: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 3, borderColor: colors.ink, padding: spacing.md },
  rowInner: { flexDirection: 'row', alignItems: 'center' },
  rowText: { marginLeft: spacing.md },
  rowTitle: { ...typography.heading, color: colors.text },
  rowSub: { ...typography.caption, color: colors.textMuted, textTransform: 'uppercase', marginTop: 2 },
});
