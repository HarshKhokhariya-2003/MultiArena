import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppHeader } from '../../components/common/AppHeader';
import { ArcadeButton } from '../../components/common/ArcadeButton';
import { Icon } from '../../components/common/Icon';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { AvailabilityBadge } from '../../components/arcade/AvailabilityBadge';
import { FavoriteButton } from '../../components/arcade/FavoriteButton';
import { GameRulesCard } from '../../components/arcade/GameRulesCard';
import { GameThumbnail } from '../../components/arcade/GameThumbnail';
import { CATEGORY_LABELS } from '../../games/registry/gameCategories';
import { getGame, isGamePlayable, sanitizeMatchOptions } from '../../games/registry/gameSelectors';
import type { GameMode } from '../../games/registry/gameTypes';
import { useLayout } from '../../hooks/useLayout';
import type { RootScreenProps } from '../../navigation/types';
import { useGameStore } from '../../stores/useGameStore';
import { usePlayerStore } from '../../stores/usePlayerStore';
import { colors, radius, spacing, typography } from '../../theme';


export function GameDetailsScreen({ navigation, route }: RootScreenProps<'GameDetails'>) {
  const { gameId, mode: preferred } = route.params;
  const game = getGame(gameId);
  const { contentWidth, isTablet } = useLayout();
  const playable = isGamePlayable(game);
  const p1 = usePlayerStore(st => st.player1);
  const p2 = usePlayerStore(st => st.player2);
  const savedDifficulty = usePlayerStore(st => st.difficulty);
  const setPending = useGameStore(st => st.setPending);
  /** Quick start: the saved players, difficulty and default options, straight into the match (customise via Match setup). */
  const quickStart = (m: GameMode) => {
    const difficulty = game.difficulties.includes(savedDifficulty) ? savedDifficulty : game.difficulties[0];
    const options = sanitizeMatchOptions(game, undefined);
    const ai = { name: 'CPU', avatar: 'robot' as const, color: p1.color === 'blue' ? ('coral' as const) : ('blue' as const) };
    setPending({ gameId: game.id, mode: m, difficulty, options, player1: p1, player2: m === 'ai' ? ai : p2 });
    navigation.navigate('Gameplay', { gameId: game.id, mode: m, difficulty, options });
  };
  const heroW = contentWidth - (isTablet ? spacing.xl : spacing.lg) * 2;
  const modes = [...game.modes].sort((a, b) => (a === preferred ? -1 : b === preferred ? 1 : 0));
  const duration = `${game.durationMinutes.min}–${game.durationMinutes.max} min`;

  return (
    <ScreenContainer scroll testID="game-details-screen">
      <AppHeader title={game.title} onBack={navigation.goBack} right={<FavoriteButton gameId={game.id} title={game.title} size={40} />} />

      <View style={styles.hero}>
        <GameThumbnail game={game} width={heroW} height={Math.min(300, Math.round(heroW * 0.7))} rounded={radius.lg} />
      </View>

      <View style={styles.chips}>
        <Pill text={CATEGORY_LABELS[game.category]} fill={game.accent} />
        <Pill text={game.timing === 'real-time' ? 'Real-time' : 'Turn-based'} />
        <Pill text={duration} icon="clock" />
        <AvailabilityBadge availability={game.availability} />
      </View>

      <Text style={styles.desc}>{game.shortDescription}</Text>

      <View style={styles.modes}>
        {modes.map((m, i) => (
          <ArcadeButton
            key={m}
            testID={`play-${m}`}
            label={m === 'ai' ? '1 Player vs AI' : '2 Players'}
            icon={m === 'ai' ? 'robot' : 'users'}
            variant={i === 0 ? 'primary' : 'secondary'}
            onPress={() => (playable ? quickStart(m) : navigation.navigate('PlayerSetup', { gameId: game.id, mode: m }))}
          />
        ))}
      </View>

      {!playable ? (
        <View style={styles.banner} testID="dev-banner" accessibilityRole="alert">
          <Icon name="lock" size={20} color={colors.accent} />
          <Text style={styles.bannerText}>Gameplay for {game.title} is still in development. You can set up players now; the match will be playable in an upcoming update.</Text>
        </View>
      ) : null}

      <GameRulesCard title="How to play" items={game.instructions} numbered accent={game.accent} />
      <GameRulesCard title="Rules" items={game.rules} accent={game.accent} />
      <GameRulesCard title="Winning condition" items={[game.winCondition]} accent={colors.success} />

      <ArcadeButton testID="customize-match" label="Customize match" variant="ghost" onPress={() => navigation.navigate('PlayerSetup', { gameId: game.id, mode: modes[0] })} />
    </ScreenContainer>
  );
}

function Pill({ text, fill, icon }: { text: string; fill?: string; icon?: 'clock' }) {
  return (
    <View style={[styles.pill, fill ? { backgroundColor: fill } : null]}>
      {icon ? <Icon name={icon} size={13} color={colors.textMuted} /> : null}
      <Text style={[styles.pillText, fill ? { color: colors.ink } : null]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.lg, alignItems: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 26, paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 3, borderColor: colors.ink },
  pillText: { ...typography.caption, fontSize: 12, color: colors.textMuted, textTransform: 'uppercase' },
  desc: { ...typography.body, fontSize: 16, color: colors.text, marginTop: spacing.lg, lineHeight: 24 },
  banner: { flexDirection: 'row', gap: spacing.md, padding: spacing.lg, marginTop: spacing.lg, borderRadius: radius.md, backgroundColor: 'rgba(232,184,92,0.1)', borderWidth: 1, borderColor: colors.accentDark },
  bannerText: { ...typography.body, flex: 1, fontSize: 13, color: colors.text, lineHeight: 19 },
  section: { ...typography.title, fontSize: 24, color: colors.text, marginTop: spacing.xl, marginBottom: spacing.md },
  modes: { gap: spacing.md, marginTop: spacing.lg, marginBottom: spacing.md },
});
