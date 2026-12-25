import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { PlayerId } from '../core/GameTypes';
import type { InputManager } from '../input/InputManager';
import { ActionButton } from './ActionButton';
import { DirectionalPad } from './DirectionalPad';

/** Left/right steering plus an optional accelerator: a layout of ActionButtons for racing-style games. */
export const SteeringControls = React.memo(function SteeringControls({ player, input, rotated, color, withGas = true }: { player: PlayerId; input: InputManager; rotated?: boolean; color?: string; withGas?: boolean }) {
  return (
    <View style={[styles.row, rotated && styles.rotated]}>
      <View style={styles.steer}>
        <SteerButton dir="left" player={player} input={input} color={color} />
        <SteerButton dir="right" player={player} input={input} color={color} />
      </View>
      {withGas ? <ActionButton player={player} input={input} id="gas" label="Gas" size={84} color={color} /> : null}
    </View>
  );
});

const SteerButton = ({ dir, player, input, color }: { dir: 'left' | 'right'; player: PlayerId; input: InputManager; color?: string }) => {
  return <ActionButton player={player} input={input} id={`steer-${dir}`} label={dir === 'left' ? 'Left' : 'Right'} size={76} color={color} />;
};

export { DirectionalPad };
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  steer: { flexDirection: 'row', gap: 12 },
  rotated: { transform: [{ rotate: '180deg' }] },
});
