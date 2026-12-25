import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PlayerAvatar } from '../../../components/players/PlayerAvatar';
import { gameColors as colors, stickerText, typography } from '../../../theme';
import type { GamePlayer } from '../core/GameTypes';

/** Name, avatar and score for one player. Aligns toward the screen edge on its side. */
export const PlayerScoreCard = React.memo(function PlayerScoreCard({ player, score, roundsWon, align = 'left' }: { player: GamePlayer; score: number; roundsWon?: number; align?: 'left' | 'right' }) {
  const right = align === 'right';
  return (
    <View style={[styles.card, right && styles.right]} accessible accessibilityLabel={`${player.name}${player.isAI ? ', computer' : ''}, score ${score}`}>
      <PlayerAvatar avatar={player.avatar} color={player.colorId} size={34} />
      <View style={[styles.text, right && styles.textRight]}>
        <Text style={styles.name} numberOfLines={1}>{player.name}</Text>
        {roundsWon !== undefined ? (
          <View style={styles.pips}>
            {[0, 1, 2].map(i => <View key={i} style={[styles.pip, i < roundsWon && { backgroundColor: player.color }]} />)}
          </View>
        ) : null}
      </View>
      <Text style={[styles.score, stickerText, { color: colors.text }]}>{score}</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  card: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  right: { flexDirection: 'row-reverse' },
  text: { flex: 1 },
  textRight: { alignItems: 'flex-end' },
  name: { ...typography.caption, fontSize: 13, color: colors.text, letterSpacing: 0.4 },
  pips: { flexDirection: 'row', gap: 4, marginTop: 3 },
  pip: { width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: colors.ink, backgroundColor: 'rgba(255,255,255,0.15)' },
  score: { ...typography.title, fontSize: 30, minWidth: 28, textAlign: 'center' },
});
