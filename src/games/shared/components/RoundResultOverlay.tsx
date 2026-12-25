import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { hudType } from '../../../theme';
import type { GamePlayer, RoundOutcome } from '../core/GameTypes';

/** A slim banner that slides in over the upper play area. It never covers the action in the middle of the arena. */
export const RoundResultOverlay = React.memo(function RoundResultOverlay({ outcome, players, round }: { outcome: RoundOutcome | null; players: readonly [GamePlayer, GamePlayer]; round: number }) {
  const k = useSharedValue(0);
  useEffect(() => {
    k.value = 0;
    if (outcome) k.value = withDelay(60, withSpring(1, { damping: 13, stiffness: 190 }));
    else k.value = withTiming(0, { duration: 120, easing: Easing.out(Easing.quad) });
  }, [outcome, k]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, k.value * 1.4), transform: [{ translateY: (1 - k.value) * -26 }, { scale: 0.92 + 0.08 * k.value }] }));
  if (!outcome) return null;
  const winner = outcome.winner === 'draw' ? null : outcome.winner === 'p1' ? players[0] : players[1];
  const accent = winner ? winner.color : '#94A3B8';
  return (
    <View style={styles.wrap} pointerEvents="none" accessible accessibilityLiveRegion="polite" accessibilityLabel={winner ? `${winner.name} wins the round` : 'Round drawn'}>
      <Animated.View style={[styles.banner, { borderColor: accent }, style]}>
        <View style={[styles.bar, { backgroundColor: accent }]} />
        <View style={styles.body}>
          <Text style={styles.round}>Round {round}</Text>
          <Text style={styles.text} numberOfLines={1}>{winner ? `${winner.name} scores!` : 'Draw'}</Text>
          {outcome.reason === 'time' ? <Text style={styles.sub}>Time is up</Text> : null}
        </View>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'flex-start', paddingTop: '9%' },
  banner: { flexDirection: 'row', alignItems: 'stretch', minWidth: 220, maxWidth: '88%', borderRadius: 14, borderWidth: 1.5, backgroundColor: 'rgba(8,12,24,0.92)', overflow: 'hidden' },
  bar: { width: 8 },
  body: { paddingVertical: 10, paddingHorizontal: 18, alignItems: 'flex-start' },
  round: { ...hudType.label, fontSize: 11, color: 'rgba(255,255,255,0.62)', textTransform: 'uppercase' },
  text: { ...hudType.score, fontSize: 26, color: '#FFFFFF', letterSpacing: 0.4, textTransform: 'uppercase' },
  sub: { ...hudType.label, fontSize: 11, color: 'rgba(255,255,255,0.7)', marginTop: 1 },
});
