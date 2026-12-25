import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CATEGORY_LABELS } from '../../games/registry/gameCategories';
import type { GameDefinition, GameId } from '../../games/registry/gameTypes';
import { sticker } from '../../theme';
import { AnimatedPressable } from '../common/AnimatedPressable';
import { AvailabilityBadge } from './AvailabilityBadge';
import { FavoriteButton } from './FavoriteButton';
import { GameThumbnail } from './GameThumbnail';

type Props = { game: GameDefinition; width: number; onPress: (id: GameId) => void };

/** Poster tile in the reference style: the artwork is the whole card and the title is printed on it. */
export const GameCard = React.memo(function GameCard({ game, width, onPress }: Props) {
  // The favorite button is a sibling (not a child) of the card pressable so it stays independently focusable for screen readers.
  return (
    <View style={{ width }}>
      <AnimatedPressable
        testID={`game-card-${game.id}`}
        onPress={() => onPress(game.id)}
        accessibilityLabel={`${game.title}, ${CATEGORY_LABELS[game.category]}, ${game.availability === 'available' ? 'playable' : 'in development'}`}>
        <GameThumbnail game={game} width={width} height={Math.round(width * 0.72)} label />
      </AnimatedPressable>
      <View style={styles.badge} pointerEvents="none"><AvailabilityBadge availability={game.availability} /></View>
      <View style={styles.fav}><FavoriteButton gameId={game.id} title={game.title} size={30} /></View>
    </View>
  );
});

const styles = StyleSheet.create({
  badge: { position: 'absolute', left: 8, top: 8 },
  fav: { position: 'absolute', right: sticker.dx + 6, top: 6 },
});
