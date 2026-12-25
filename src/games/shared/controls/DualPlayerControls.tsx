import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { GamePlayer, PlayerId } from '../core/GameTypes';
import { colors } from './widgetKit';
import { PlayerControlZone } from './PlayerControlZone';

export type DualPlayerControlsProps = {
  players: readonly [GamePlayer, GamePlayer];
  /** `facing`: player 2 is upside down at the top (portrait head-to-head). `side`: left/right in landscape. */
  layout?: 'facing' | 'side';
  renderControls: (player: PlayerId) => React.ReactNode;
  height?: number;
};

/** Two independent control areas laid out for two people sharing one device. */
export const DualPlayerControls = React.memo(function DualPlayerControls({ players, layout = 'facing', renderControls, height }: DualPlayerControlsProps) {
  const [p1, p2] = players;
  const facing = layout === 'facing';
  return (
    <View style={[styles.row, facing && styles.col, height ? { height } : null]}>
      {facing ? (
        <>
          <PlayerControlZone player="p2" name={p2.name} color={p2.color} rotated>{renderControls('p2')}</PlayerControlZone>
          <View style={styles.divider} />
          <PlayerControlZone player="p1" name={p1.name} color={p1.color}>{renderControls('p1')}</PlayerControlZone>
        </>
      ) : (
        <>
          <PlayerControlZone player="p1" name={p1.name} color={p1.color}>{renderControls('p1')}</PlayerControlZone>
          <View style={styles.vdivider} />
          <PlayerControlZone player="p2" name={p2.name} color={p2.color}>{renderControls('p2')}</PlayerControlZone>
        </>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  col: { flexDirection: 'column' },
  divider: { height: 3, backgroundColor: colors.ink },
  vdivider: { width: 3, backgroundColor: colors.ink },
});
