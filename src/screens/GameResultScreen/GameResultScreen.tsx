import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { ArcadeButton } from '../../components/common/ArcadeButton';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { StickerSurface } from '../../components/common/StickerSurface';
import { GameThumbnail } from '../../components/arcade/GameThumbnail';
import { PlayerAvatar } from '../../components/players/PlayerAvatar';
import { colorValue } from '../../constants/players';
import { formatStat, GAME_STATS } from '../../games/registry/gameStats';
import { getGame } from '../../games/registry/gameSelectors';
import { arenaNoun } from '../../games/shared/characters/Roster';
import { formatClock } from '../../games/shared/utils/timeUtils';
import type { RootScreenProps } from '../../navigation/types';
import { useGameStore } from '../../stores/useGameStore';
import { useMatchHistoryStore } from '../../stores/useMatchHistoryStore';
import { colors, radius, spacing, stickerText, typography } from '../../theme';

/** Match result: winner, score, rounds, duration and the game's own statistics, with the four follow-up actions. */
export function GameResultScreen({ navigation, route }: RootScreenProps<'GameResult'>) {
  const { gameId, outcome } = route.params;
  const game = getGame(gameId);
  const pending = useGameStore(s => s.pending);
  const last = useMatchHistoryStore(s => (s.last && s.last.gameId === gameId ? s.last : null));
  const match = pending && pending.gameId === gameId ? pending : null;
  const winner = outcome === 'p1' ? match?.player1 : outcome === 'p2' ? match?.player2 : undefined;
  const winnerName = outcome === 'p1' ? last?.playerNames[0] : outcome === 'p2' ? last?.playerNames[1] : undefined;
  const summary = last?.summary;
  const defs = GAME_STATS[gameId] ?? [];
  /** Against the computer, a player-two win is the player's defeat. */
  const defeat = last?.mode === 'ai' && outcome === 'p2';
  const multiRound = (summary?.roundCount ?? 1) > 1;
  // Entrance: the badge and heading pop in, then the winner rises into place and the score card fades up.
  const pop = useSharedValue(0);
  const rise = useSharedValue(0);
  useEffect(() => {
    pop.value = withSpring(1, { damping: 11, stiffness: 160 });
    rise.value = withDelay(220, withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) }));
  }, [pop, rise]);
  const popStyle = useAnimatedStyle(() => ({ opacity: pop.value, transform: [{ scale: 0.6 + 0.4 * pop.value }] }));
  const riseStyle = useAnimatedStyle(() => ({ opacity: rise.value, transform: [{ translateY: (1 - rise.value) * 24 }] }));
  const isBoard = gameId === 'ticTacToe' || gameId === 'connectFour' || gameId === 'fiveInARow';

  /** Back to match setup with the last match's settings kept; `section` shows only the character or arena step. */
  const goSetup = (section?: 'character' | 'arena') => navigation.replace('PlayerSetup', { gameId, mode: last?.mode ?? 'ai', options: last?.options, difficulty: last?.difficulty, section });

  const playAgain = () => {
    if (!last) { navigation.replace('GameDetails', { gameId }); return; }
    navigation.replace('Gameplay', { gameId, mode: last.mode, difficulty: last.difficulty, options: last.options });
  };

  return (
    <ScreenContainer scroll testID="game-result-screen">
      <View style={styles.hero}>
        <Animated.View style={[{ alignItems: 'center' }, popStyle]}>
          <GameThumbnail game={game} size={84} rounded={radius.md} />
          <Text style={[styles.heading, stickerText]} testID="result-heading">{outcome === 'draw' ? 'Draw' : defeat ? 'Defeat' : 'Victory'}</Text>
        </Animated.View>
        {winner || winnerName ? (
          <Animated.View style={[styles.winner, riseStyle]}>
            {winner ? <PlayerAvatar avatar={winner.avatar} color={winner.color} size={76} /> : null}
            <Text style={[styles.name, winner ? { color: colorValue(winner.color) } : null]} testID="result-winner">{winner?.name ?? winnerName}</Text>
          </Animated.View>
        ) : (
          <Text style={styles.sub}>{outcome === 'draw' ? 'Nobody takes this one.' : 'Well played.'}</Text>
        )}
      </View>

      {summary ? (
        <StickerSurface radius={radius.md} faceStyle={styles.card} style={styles.cardWrap}>
          <View style={styles.scoreRow} testID="result-score">
            <View style={styles.scoreSide}><Text style={styles.sideName} numberOfLines={1}>{last?.playerNames[0]}</Text><Text style={styles.big}>{summary.scores[0]}</Text></View>
            <Text style={styles.dash}>:</Text>
            <View style={styles.scoreSide}><Text style={styles.sideName} numberOfLines={1}>{last?.playerNames[1]}</Text><Text style={styles.big}>{summary.scores[1]}</Text></View>
          </View>
          <Row label="Match time" value={formatClock(summary.durationSec)} testID="result-duration" />
          {multiRound ? <Row label="Rounds won" value={`${summary.roundsWon[0]} – ${summary.roundsWon[1]}`} testID="result-rounds" /> : null}
          {summary.reason === 'time' ? <Row label="Ended by" value="Time limit" /> : null}
          {defs.length > 0 ? <Text style={styles.statsTitle}>Match stats</Text> : null}
          {defs.map(d => <Row key={d.key} label={d.label} value={formatStat(summary.stats[d.key] ?? 0, d.format)} testID={`stat-${d.key}`} />)}
        </StickerSurface>
      ) : null}

      <View style={styles.actions}>
        <ArcadeButton testID="result-again" label="Play again" icon="play" onPress={playAgain} />
        {isBoard ? <ArcadeButton testID="result-review" label="Review match" variant="secondary" onPress={() => navigation.navigate('MatchReplay', { gameId })} /> : null}
        {game.roster ? <ArcadeButton testID="result-character" label={`Change ${game.roster.noun.toLowerCase()}`} variant="secondary" onPress={() => goSetup('character')} /> : null}
        {game.roster ? <ArcadeButton testID="result-arena" label={`Change ${arenaNoun(game.roster.kind)}`} variant="secondary" onPress={() => goSetup('arena')} /> : null}
        {isBoard ? <ArcadeButton testID="result-board" label="Change board" variant="secondary" onPress={() => goSetup(undefined)} /> : null}
        <ArcadeButton testID="result-settings" label="Change settings" variant="secondary" onPress={() => goSetup(undefined)} />
        <ArcadeButton testID="result-another" label="Choose another game" variant="secondary" onPress={() => navigation.popTo('Main', { screen: 'GameCollection' })} />
        <ArcadeButton testID="result-home" label="Return home" variant="ghost" onPress={() => navigation.popToTop()} />
      </View>
    </ScreenContainer>
  );
}

function Row({ label, value, testID }: { label: string; value: string; testID?: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue} testID={testID}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingTop: spacing.lg },
  heading: { ...typography.display, fontSize: 38, color: colors.accent, marginTop: spacing.lg, textTransform: 'uppercase' },
  winner: { alignItems: 'center', marginTop: spacing.md },
  name: { ...typography.title, marginTop: spacing.sm, color: colors.text },
  sub: { ...typography.body, color: colors.textMuted, marginTop: spacing.sm },
  cardWrap: { marginTop: spacing.xl },
  card: { padding: spacing.lg },
  scoreRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  scoreSide: { flex: 1, alignItems: 'center' },
  sideName: { ...typography.caption, color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 1 },
  big: { ...typography.display, fontSize: 52, color: colors.text, lineHeight: 60 },
  dash: { ...typography.display, fontSize: 40, color: colors.textMuted, marginHorizontal: spacing.sm },
  statsTitle: { ...typography.caption, color: colors.accent, textTransform: 'uppercase', letterSpacing: 1.5, marginTop: spacing.lg, marginBottom: spacing.xs },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)' },
  rowLabel: { ...typography.body, fontSize: 14, color: colors.textMuted },
  rowValue: { ...typography.title, fontSize: 16, color: colors.text },
  actions: { marginTop: spacing.xl, gap: spacing.md, paddingBottom: spacing.xl },
});
