import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { PlayerId } from '../core/GameTypes';
import { colors, PLAYER_COLOR_FALLBACK } from './widgetKit';

export type PlayerControlZoneProps = {
  player: PlayerId;
  name?: string;
  color?: string;
  /** Rotate the whole zone 180 degrees for the player sitting on the opposite side of the device. */
  rotated?: boolean;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Tint the zone so each player's area is recognisable. */
  tinted?: boolean;
};

/** A player's half of the screen: tinted backdrop, name tag, rotated for the opposite seat. */
export const PlayerControlZone = React.memo(function PlayerControlZone({ player, name, color, rotated, children, style, tinted = true }: PlayerControlZoneProps) {
  const tint = color ?? PLAYER_COLOR_FALLBACK[player];
  return (
    <View style={[styles.zone, style, rotated && styles.rotated]} accessibilityLabel={`${name ?? (player === 'p1' ? 'Player 1' : 'Player 2')} controls`}>
      {tinted ? <View style={[styles.tint, { backgroundColor: tint }]} pointerEvents="none" /> : null}
      {name ? <Text style={[styles.name, { color: tint }]} numberOfLines={1}>{name}</Text> : null}
      {children}
    </View>
  );
});

const styles = StyleSheet.create({
  zone: { flex: 1, borderColor: colors.ink, overflow: 'hidden' },
  tint: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: 0.1 },
  name: { position: 'absolute', top: 8, left: 12, fontSize: 12, fontWeight: '900', letterSpacing: 1, textTransform: 'uppercase', maxWidth: '60%' },
  rotated: { transform: [{ rotate: '180deg' }] },
});
