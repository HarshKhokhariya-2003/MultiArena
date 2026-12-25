import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CATEGORY_LABELS } from '../../games/registry/gameCategories';
import type { GameDefinition, GameId } from '../../games/registry/gameTypes';
import { colors, sticker, stickerText, typography } from '../../theme';
import { AnimatedPressable } from '../common/AnimatedPressable';
import { Icon } from '../common/Icon';
import { AvailabilityBadge } from './AvailabilityBadge';
import { FavoriteButton } from './FavoriteButton';
import { GameThumbnail } from './GameThumbnail';

type Props = { game: GameDefinition; width: number; onPress: (id: GameId) => void };

/** Poster tile: the artwork is the card. Title sits on the canvas below it, so there is no card-in-card. */
export const GameCard = React.memo(function GameCard({ game, width, onPress }: Props) {
  // The favorite button is a sibling (not a child) of the card pressable so it stays independently focusable for screen readers.
  return (
    <View style={{ width }}>
      <AnimatedPressable
        testID={`game-card-${game.id}`}
        onPress={() => onPress(game.id)}
        accessibilityLabel={`${game.title}, ${CATEGORY_LABELS[game.category]}, ${game.availability === 'available' ? 'playable' : 'in development'}`}>
        <GameThumbnail game={game} width={width} height={Math.round(width * 0.86)} />
        <View style={styles.meta}>
          <Text style={[styles.title, stickerText]} numberOfLines={1}>{game.title}</Text>
          <View style={styles.row}>
            <Text style={styles.category} numberOfLines={1}>{CATEGORY_LABELS[game.category]}</Text>
            <View style={styles.modes}>
              {game.modes.includes('ai') ? <Icon name="robot" size={15} color={colors.textMuted} /> : null}
              {game.modes.includes('local') ? <Icon name="users" size={15} color={colors.textMuted} /> : null}
            </View>
          </View>
        </View>
      </AnimatedPressable>
      <View style={styles.badge} pointerEvents="none"><AvailabilityBadge availability={game.availability} /></View>
      <View style={styles.fav}><FavoriteButton gameId={game.id} title={game.title} size={34} /></View>
    </View>
  );
});

const styles = StyleSheet.create({
  badge: { position: 'absolute', left: 10, top: 10 },
  fav: { position: 'absolute', right: sticker.dx + 8, top: 8 },
  meta: { paddingTop: 10, paddingHorizontal: 2 },
  title: { ...typography.heading, fontSize: 18 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2, paddingRight: sticker.dx },
  category: { ...typography.caption, fontSize: 12, color: colors.textMuted, textTransform: 'uppercase', flexShrink: 1 },
  modes: { flexDirection: 'row', gap: 6 },
});
