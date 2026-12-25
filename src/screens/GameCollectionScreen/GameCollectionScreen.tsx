import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import { AnimatedPressable } from '../../components/common/AnimatedPressable';
import { EmptyState } from '../../components/common/EmptyState';
import { Icon } from '../../components/common/Icon';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { TAB_BAR_HEIGHT } from '../../components/common/CustomTabBar';
import { CategoryChip } from '../../components/arcade/CategoryChip';
import { GameCard } from '../../components/arcade/GameCard';
import { CATEGORY_FILTERS } from '../../games/registry/gameCategories';
import { GAMES } from '../../games/registry/gameRegistry';
import { filterGames, gamesFromIds } from '../../games/registry/gameSelectors';
import type { CategoryFilter, GameDefinition, GameId } from '../../games/registry/gameTypes';
import { useLayout } from '../../hooks/useLayout';
import type { LibraryFilter, TabScreenProps } from '../../navigation/types';
import { useFavoritesStore } from '../../stores/useFavoritesStore';
import { colors, radius, spacing, stickerText, typography } from '../../theme';

type Chip = { key: string; label: string };
type Selection = CategoryFilter | LibraryFilter;

const CHIPS: readonly Chip[] = [
  CATEGORY_FILTERS[0],
  { key: 'favorites', label: 'Favorites' },
  { key: 'recent', label: 'Recent' },
  ...CATEGORY_FILTERS.slice(1),
];

const keyOf = (g: GameDefinition) => g.id;
const Gap = () => <View style={styles.smallGap} />;

export function GameCollectionScreen({ navigation, route }: TabScreenProps<'GameCollection'>) {
  const { columns, gutter, cardWidth } = useLayout();
  const [query, setQuery] = useState('');
  const [selection, setSelection] = useState<Selection>('all');
  const favorites = useFavoritesStore(s => s.favorites);
  const recent = useFavoritesStore(s => s.recent);
  const mode = route.params?.mode;

  useEffect(() => {
    const p = route.params;
    if (p?.category) setSelection(p.category);
    else if (p?.filter) setSelection(p.filter);
  }, [route.params]);

  const games = useMemo(() => {
    if (selection === 'favorites') return filterGames({ query, onlyIds: favorites }, gamesFromIds(favorites));
    if (selection === 'recent') return filterGames({ query, onlyIds: recent }, gamesFromIds(recent));
    return filterGames({ query, category: selection }, GAMES);
  }, [query, selection, favorites, recent]);

  const openGame = useCallback((id: GameId) => navigation.navigate('GameDetails', { gameId: id, mode }), [navigation, mode]);
  const renderItem = useCallback(
    ({ item }: { item: GameDefinition }) => <GameCard game={item} width={cardWidth} onPress={openGame} />,
    [cardWidth, openGame],
  );

  const emptyFor = () => {
    if (query.trim()) return { icon: 'search' as const, title: 'No games found', message: `Nothing matches “${query.trim()}”. Try another name or clear the search.` };
    if (selection === 'favorites') return { icon: 'heart' as const, title: 'No favorites yet', message: 'Tap the heart on any game to keep it here.' };
    if (selection === 'recent') return { icon: 'clock' as const, title: 'No recent games', message: 'Games you play will appear here.' };
    return { icon: 'grid' as const, title: 'No games here', message: 'Try a different category.' };
  };
  const empty = emptyFor();

  const header = (
    <View>
      <Text style={[styles.title, stickerText]} accessibilityRole="header">Game Collection</Text>
      <Text style={styles.count} testID="game-count">{games.length} {games.length === 1 ? 'game' : 'games'}{mode ? ` · ${mode === 'local' ? 'Two players' : 'Single player'}` : ''}</Text>
      <View style={styles.search}>
        <Icon name="search" size={20} color={colors.textMuted} />
        <TextInput
          testID="search-input"
          value={query}
          onChangeText={setQuery}
          placeholder="Search games"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Search games"
          style={styles.input}
          autoCorrect={false}
          returnKeyType="search"
        />
        {query.length > 0 ? (
          <AnimatedPressable testID="search-clear" onPress={() => setQuery('')} accessibilityLabel="Clear search" hitSlop={10}>
            <Icon name="close" size={18} color={colors.textMuted} />
          </AnimatedPressable>
        ) : null}
      </View>
      <FlatList
        horizontal
        data={CHIPS}
        keyExtractor={c => c.key}
        showsHorizontalScrollIndicator={false}
        style={styles.chips}
        ItemSeparatorComponent={Gap}
        extraData={selection}
        renderItem={({ item }) => (
          <CategoryChip label={item.label} selected={selection === item.key} testID={`chip-${item.key}`} onPress={() => setSelection(item.key as Selection)} />
        )}
      />
    </View>
  );

  return (
    <ScreenContainer edges={['top']}>
      <FlatList
        key={columns}
        testID="game-list"
        data={games}
        keyExtractor={keyOf}
        numColumns={columns}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListEmptyComponent={<EmptyState testID="collection-empty" {...empty} actionLabel={query ? 'Clear search' : undefined} onAction={query ? () => setQuery('') : undefined} />}
        columnWrapperStyle={columns > 1 ? { gap: gutter } : undefined}
        contentContainerStyle={[styles.list, { paddingBottom: TAB_BAR_HEIGHT + spacing.xl }]}
        ItemSeparatorComponent={RowGap}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        initialNumToRender={8}
        windowSize={7}
        removeClippedSubviews
      />
    </ScreenContainer>
  );
}

const RowGap = () => <View style={styles.rowGap} />;

const styles = StyleSheet.create({
  title: { ...typography.display, fontSize: 34, letterSpacing: 1 },
  count: { ...typography.caption, fontSize: 14, color: colors.accent, marginTop: 2, textTransform: 'uppercase' },
  search: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.lg, paddingHorizontal: spacing.md, height: 48, borderRadius: radius.pill, backgroundColor: colors.cardRaised, borderWidth: 3, borderColor: colors.ink },
  input: { flex: 1, marginHorizontal: spacing.sm, color: colors.text, ...typography.body, paddingVertical: 0 },
  chips: { marginVertical: spacing.md, flexGrow: 0 },
  smallGap: { width: spacing.sm },
  list: { paddingTop: spacing.xs },
  rowGap: { height: 12 },
});
