import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInRight } from 'react-native-reanimated';
import type { GameDefinition, GameId } from '../../games/registry/gameTypes';
import { useMotionEnabled } from '../../hooks/useMotion';
import { colors, stickerText, typography } from '../../theme';
import { AnimatedPressable } from '../common/AnimatedPressable';
import { AvailabilityBadge } from './AvailabilityBadge';
import { GameThumbnail } from './GameThumbnail';

type Props = { game: GameDefinition; width: number; index: number; onPress: (id: GameId) => void };

/** Wide poster for the horizontal shelf. Entrance is staggered only for the first few items to keep it cheap. */
export const FeaturedGameCard = React.memo(function FeaturedGameCard({ game, width, index, onPress }: Props) {
  const motion = useMotionEnabled();
  return (
    <Animated.View entering={motion && index < 4 ? FadeInRight.delay(index * 70).duration(320) : undefined} style={{ width }}>
      <AnimatedPressable
        testID={`featured-${game.id}`}
        onPress={() => onPress(game.id)}
        accessibilityLabel={`${game.title}, featured game`}>
        <GameThumbnail game={game} width={width} height={Math.round(width * 0.8)} />
        <View style={styles.badge}><AvailabilityBadge availability={game.availability} /></View>
        <Text style={[styles.title, stickerText]} numberOfLines={1}>{game.title}</Text>
        <Text style={styles.desc} numberOfLines={2}>{game.shortDescription}</Text>
      </AnimatedPressable>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  badge: { position: 'absolute', left: 10, top: 10 },
  title: { ...typography.title, fontSize: 22, marginTop: 10 },
  desc: { ...typography.body, fontSize: 13, color: colors.textMuted, marginTop: 2, minHeight: 36 },
});
