import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { AnimatedPressable } from '../../../components/common/AnimatedPressable';
import { Icon } from '../../../components/common/Icon';
import { PlayerAvatar } from '../../../components/players/PlayerAvatar';
import { gameColors as colors, hudType } from '../../../theme';
import type { GamePlayer, SessionSnapshot } from '../core/GameTypes';
import { playButtonSound } from '../audio/buttonSound';
import { formatClock } from '../utils/timeUtils';

type Props = {
  title: string;
  players: readonly [GamePlayer, GamePlayer];
  snapshot: SessionSnapshot;
  showRounds: boolean;
  canPause: boolean;
  onPause: () => void;
};

/** One score digit that pops when it changes. */
const ScoreDigit = React.memo(function ScoreDigit({ value, color }: { value: number; color: string }) {
  const k = useSharedValue(1);
  const first = React.useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    k.value = withSequence(withTiming(1.38, { duration: 90 }), withSpring(1, { damping: 8, stiffness: 220 }));
  }, [value, k]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: k.value }] }));
  return <Animated.Text style={[styles.score, { color }, style]}>{value}</Animated.Text>;
});

const Side = React.memo(function Side({ player, roundsWon, right }: { player: GamePlayer; roundsWon?: number; right?: boolean }) {
  return (
    <View style={[styles.side, right && styles.sideRight]}>
      <View style={[styles.avatarRing, { borderColor: player.color }]}>
        <PlayerAvatar avatar={player.avatar} color={player.colorId} size={34} />
      </View>
      <View style={[styles.who, right && styles.whoRight]}>
        <Text style={styles.name} numberOfLines={1}>{player.name}</Text>
        {roundsWon !== undefined ? (
          <View style={styles.pips}>
            {[0, 1, 2].map(i => <View key={i} style={[styles.pip, i < roundsWon && { backgroundColor: player.color, borderColor: player.color }]} />)}
          </View>
        ) : null}
      </View>
    </View>
  );
});

/**
 * Compact scoreboard: a slim title / clock / pause strip above a single glass panel whose two halves are tinted with
 * each player's colour and carry the avatar, name and round pips, with the live score on a centre plate.
 */
export const GameHUD = React.memo(function GameHUD({ title, players, snapshot, showRounds, canPause, onPause }: Props) {
  const t = snapshot.timeLeft;
  const urgent = t !== null && t <= 10;
  return (
    <View style={styles.wrap} testID="game-hud" accessibilityLabel={`${title} scoreboard`}>
      <View style={styles.top}>
        <View style={styles.flex} />
        {t !== null ? (
          <View style={[styles.clock, urgent && styles.clockUrgent]} accessible accessibilityRole="timer" accessibilityLabel={`${snapshot.overtime ? 'Overtime, ' : ''}${t} seconds left`}>
            <Icon name="clock" size={12} color={urgent ? '#FFFFFF' : colors.textMuted} />
            <Text style={styles.clockText}>{snapshot.overtime ? `OT ${formatClock(t)}` : formatClock(t)}</Text>
          </View>
        ) : <View style={styles.flex} />}
        <AnimatedPressable testID="btn-pause" onPress={() => { playButtonSound(); onPause(); }} disabled={!canPause} accessibilityLabel="Pause game" style={styles.pause} hitSlop={8}>
          <Icon name="pause" size={18} color={colors.text} />
        </AnimatedPressable>
      </View>
      <View style={styles.panel}>
        <View style={[styles.tint, styles.tintL, { backgroundColor: players[0].color }]} />
        <View style={[styles.tint, styles.tintR, { backgroundColor: players[1].color }]} />
        <View accessible accessibilityLabel={`${players[0].name}, score ${snapshot.scores[0]}`} style={styles.half}>
          <Side player={players[0]} roundsWon={showRounds ? snapshot.roundsWon[0] : undefined} />
        </View>
        <View style={styles.plate}>
          <ScoreDigit value={snapshot.scores[0]} color="#FFFFFF" />
          <Text style={styles.colon}>:</Text>
          <ScoreDigit value={snapshot.scores[1]} color="#FFFFFF" />
        </View>
        <View accessible accessibilityLabel={`${players[1].name}${players[1].isAI ? ', computer' : ''}, score ${snapshot.scores[1]}`} style={styles.half}>
          <Side player={players[1]} roundsWon={showRounds ? snapshot.roundsWon[1] : undefined} right />
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 12, paddingBottom: 8, gap: 6 },
  flex: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 34 },
  title: { ...hudType.label, flex: 1, fontSize: 14, color: colors.textMuted },
  clock: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, height: 26, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.07)' },
  clockUrgent: { backgroundColor: colors.danger },
  clockText: { ...hudType.score, fontSize: 15, color: '#FFFFFF' },
  pause: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  panel: { flexDirection: 'row', alignItems: 'center', height: 58, borderRadius: 16, backgroundColor: 'rgba(8,12,24,0.78)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  tint: { position: 'absolute', top: 0, bottom: 0, width: '36%', opacity: 0.22 },
  tintL: { left: 0 },
  tintR: { right: 0 },
  half: { flex: 1, paddingHorizontal: 8 },
  side: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  sideRight: { flexDirection: 'row-reverse' },
  avatarRing: { width: 40, height: 40, borderRadius: 20, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  who: { flexShrink: 1 },
  whoRight: { alignItems: 'flex-end' },
  name: { ...hudType.name, fontSize: 13, color: '#FFFFFF' },
  pips: { flexDirection: 'row', gap: 4, marginTop: 4 },
  pip: { width: 9, height: 9, borderRadius: 4.5, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.35)', backgroundColor: 'rgba(255,255,255,0.08)' },
  plate: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minWidth: 96, height: 48, paddingHorizontal: 10, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.55)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  score: { ...hudType.score, fontSize: 32, lineHeight: 36, minWidth: 26, textAlign: 'center' },
  colon: { ...hudType.score, fontSize: 24, color: 'rgba(255,255,255,0.45)', marginTop: -3 },
});
