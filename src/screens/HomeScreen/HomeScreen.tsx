import React, { useCallback } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { AnimatedPressable } from '../../components/common/AnimatedPressable';
import { CoinBadge } from '../../components/common/CoinBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { Icon } from '../../components/common/Icon';
import { Logo } from '../../components/common/Logo';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { SectionHeader } from '../../components/common/SectionHeader';
import { TAB_BAR_HEIGHT } from '../../components/common/CustomTabBar';
import { CategoryChip } from '../../components/arcade/CategoryChip';
import { FeaturedGameCard } from '../../components/arcade/FeaturedGameCard';
import { GameCard } from '../../components/arcade/GameCard';
import { PlayCardArt, type PlayCardKind } from '../../components/arcade/PlayCardArt';
import { PlayerAvatar } from '../../components/players/PlayerAvatar';
import { CATEGORY_FILTERS } from '../../games/registry/gameCategories';
import { FEATURED_GAME_IDS, gamesFromIds } from '../../games/registry/gameSelectors';
import type { CategoryFilter, GameId } from '../../games/registry/gameTypes';
import { useLayout } from '../../hooks/useLayout';
import type { TabScreenProps } from '../../navigation/types';
import { useFavoritesStore } from '../../stores/useFavoritesStore';
import { usePlayerStore } from '../../stores/usePlayerStore';
import { StickerSurface } from '../../components/common/StickerSurface';
import { colors, radius, spacing, stickerOnColor, tiles, typography } from '../../theme';

const FEATURED = gamesFromIds(FEATURED_GAME_IDS);

type PlayCard = { key: string; kind: PlayCardKind; title: string; sub: string; bg: string; bg2?: string; subColor: string };
const PLAY_CARDS: readonly PlayCard[] = [
  { key: 'quick', kind: 'quick', title: 'Quick Play', sub: 'Random game, instant start', bg: tiles.sun, subColor: colors.ink },
  { key: 'two', kind: 'two', title: 'Two Players', sub: 'Same device, head to head', bg: colors.playerOne, bg2: colors.playerTwo, subColor: colors.text },
  { key: 'single', kind: 'single', title: 'Single Player', sub: 'Take on the AI', bg: tiles.sky, subColor: colors.ink },
  { key: 'tournament', kind: 'tournament', title: 'Tournament', sub: 'Best of 3, 5 or 7', bg: tiles.grape, subColor: colors.text },
];

const keyOf = (g: { id: string }) => g.id;

export function HomeScreen({ navigation }: TabScreenProps<'Home'>) {
  const { isTablet, contentWidth, gutter } = useLayout();
  const coins = usePlayerStore(s => s.coins);
  const profile = usePlayerStore(s => s.player1);
  const recent = useFavoritesStore(s => s.recent);

  const openGame = useCallback((id: GameId) => navigation.navigate('GameDetails', { gameId: id }), [navigation]);
  const openCategory = useCallback((c: CategoryFilter) => navigation.navigate('GameCollection', { category: c }), [navigation]);

  const onPlayCard = (kind: PlayCardKind) => {
    if (kind === 'quick') navigation.navigate('QuickPlay');
    else if (kind === 'tournament') navigation.navigate('Tournament');
    else navigation.navigate('GameCollection', { mode: kind === 'two' ? 'local' : 'ai' });
  };

  const pad = isTablet ? spacing.xl : spacing.lg;
  const playW = isTablet ? Math.floor((contentWidth - pad * 2 - gutter * 3) / 4) : Math.floor((contentWidth - pad * 2 - gutter) / 2);
  const featuredW = isTablet ? 300 : Math.min(260, Math.round(contentWidth * 0.72));
  const recentW = isTablet ? 190 : 150;
  const recentGames = gamesFromIds(recent);

  return (
    <ScreenContainer scroll testID="home-screen" edges={['top']} bottomInset={TAB_BAR_HEIGHT}>
      <View style={styles.header}>
        <Logo size={44} />
        <View style={styles.brandWrap}>
          <Text style={styles.brand} numberOfLines={1} adjustsFontSizeToFit>MULTIARENA</Text>
          <Text style={styles.tag} numberOfLines={1}>Two-player arcade</Text>
        </View>
        <CoinBadge amount={coins} />
        <AnimatedPressable testID="btn-profile" onPress={() => navigation.navigate('Profile')} accessibilityLabel="Open profile" style={styles.avatarBtn}>
          <PlayerAvatar avatar={profile.avatar} color={profile.color} size={40} />
        </AnimatedPressable>
        <AnimatedPressable testID="btn-settings" onPress={() => navigation.navigate('Settings')} accessibilityLabel="Open settings" style={styles.iconBtn}>
          <Icon name="settings" size={20} color={colors.text} />
        </AnimatedPressable>
      </View>

      <SectionHeader title="Play now" />
      <View style={[styles.playGrid, { gap: gutter }]}>
        {PLAY_CARDS.map(c => (
          <View key={c.key}>
            <AnimatedPressable
              testID={`play-${c.key}`}
              onPress={() => onPlayCard(c.kind)}
              accessibilityLabel={`${c.title}. ${c.sub}`}>
              <StickerSurface color={c.bg} radius={radius.lg} style={{ width: playW }} faceStyle={styles.playFace}>
                {c.bg2 ? <View style={[styles.split, { backgroundColor: c.bg2 }]} /> : null}
                <Text style={[styles.playTitle, stickerOnColor]}>{c.title}</Text>
                <Text style={[styles.playSub, { color: c.subColor }]}>{c.sub}</Text>
                <View style={styles.art}><PlayCardArt kind={c.kind} size={isTablet ? 96 : 78} /></View>
              </StickerSurface>
            </AnimatedPressable>
          </View>
        ))}
      </View>

      <SectionHeader title="Featured games" actionLabel="See all" onAction={() => openCategory('all')} />
      <FlatList
        horizontal
        data={FEATURED}
        keyExtractor={keyOf}
        showsHorizontalScrollIndicator={false}
        ItemSeparatorComponent={Gap}
        renderItem={({ item, index }) => <FeaturedGameCard game={item} width={featuredW} index={index} onPress={openGame} />}
      />

      <SectionHeader title="Recently played" />
      {recentGames.length === 0 ? (
        <EmptyState testID="recent-empty" icon="clock" title="Nothing played yet" message="Games you play will show up here so you can jump back in." />
      ) : (
        <FlatList
          horizontal
          data={recentGames}
          keyExtractor={keyOf}
          showsHorizontalScrollIndicator={false}
          ItemSeparatorComponent={Gap}
          renderItem={({ item }) => <GameCard game={item} width={recentW} onPress={openGame} />}
        />
      )}

      <SectionHeader title="Categories" />
      <FlatList
        horizontal
        data={CATEGORY_FILTERS}
        keyExtractor={c => c.key}
        showsHorizontalScrollIndicator={false}
        ItemSeparatorComponent={SmallGap}
        renderItem={({ item }) => <CategoryChip label={item.label} selected={false} testID={`home-cat-${item.key}`} onPress={() => openCategory(item.key)} />}
      />
    </ScreenContainer>
  );
}

const Gap = () => <View style={styles.gap} />;
const SmallGap = () => <View style={styles.smallGap} />;

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  brandWrap: { flex: 1, marginLeft: spacing.xs },
  brand: { ...typography.title, fontSize: 24, color: colors.text, letterSpacing: 1.2, textShadowColor: colors.ink, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 },
  tag: { ...typography.body, fontSize: 12, color: colors.textMuted },
  avatarBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  iconBtn: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 3, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  playGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  playFace: { height: 132, padding: spacing.lg },
  split: { position: 'absolute', top: 0, right: 0, bottom: 0, width: '50%' },
  playTitle: { ...typography.title, fontSize: 24 },
  playSub: { ...typography.body, fontSize: 13, fontWeight: '700', marginTop: 2, maxWidth: '62%' },
  art: { position: 'absolute', right: 2, bottom: 0 },
  gap: { width: spacing.md },
  smallGap: { width: spacing.sm },
});
