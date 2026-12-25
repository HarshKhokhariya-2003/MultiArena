import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';
import { useMotionEnabled } from '../../hooks/useMotion';
import { colors } from '../../theme';
import { useFavoritesStore } from '../../stores/useFavoritesStore';
import type { GameId } from '../../games/registry/gameTypes';
import { AnimatedPressable } from '../common/AnimatedPressable';
import { Icon } from '../common/Icon';

type Props = { gameId: GameId; title: string; size?: number; testID?: string };

/** Subscribes only to its own game's favorite flag, so toggling one card re-renders one button. */
export const FavoriteButton = React.memo(function FavoriteButton({ gameId, title, size = 36, testID }: Props) {
  const isFav = useFavoritesStore(s => s.favorites.includes(gameId));
  const toggle = useFavoritesStore(s => s.toggleFavorite);
  const motion = useMotionEnabled();
  const pop = useSharedValue(1);
  const first = React.useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (motion && isFav) pop.value = withSequence(withSpring(1.35, { damping: 6, stiffness: 400 }), withSpring(1, { damping: 8 }));
  }, [isFav, motion, pop]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <AnimatedPressable
      testID={testID ?? `fav-${gameId}`}
      onPress={() => toggle(gameId)}
      accessibilityLabel={isFav ? `Remove ${title} from favorites` : `Add ${title} to favorites`}
      accessibilityState={{ selected: isFav }}
      hitSlop={8}
      style={[styles.btn, { width: size, height: size, borderRadius: size / 2 }]}>
      <Animated.View style={style}>
        <Icon name={isFav ? 'heartFilled' : 'heart'} size={size * 0.55} color={isFav ? colors.playerOne : colors.text} />
      </Animated.View>
    </AnimatedPressable>
  );
});

const styles = StyleSheet.create({ btn: { backgroundColor: colors.ink, borderWidth: 2, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' } });
