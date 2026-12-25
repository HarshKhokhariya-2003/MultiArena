import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ControlsProps, PlayerId } from '../core/GameTypes';
import { ActionButton } from './ActionButton';
import { VirtualJoystick } from './VirtualJoystick';

export type ArenaButton = { id: string; label: string; color?: string; size?: number };

const SENSITIVITY: Record<string, number> = { low: 0.8, normal: 1, high: 1.3 };
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

type BandProps = { player: PlayerId; top: boolean; band: number; buttons: readonly ArenaButton[]; color: string; sensitivity: number } & Pick<ControlsProps, 'input'>;

const Band = React.memo(function Band({ player, top, band, buttons, color, sensitivity, input }: BandProps) {
  const stick = Math.round(band * 0.86);
  const btn = Math.round(clamp(band * 0.46, 50, 70));
  return (
    <View style={[styles.band, top ? styles.top : styles.bottom, { height: band }, top && styles.rotated]} pointerEvents="box-none" testID={`controls-${player}`}>
      <VirtualJoystick player={player} input={input} size={stick} color={color} sensitivity={sensitivity} deadZone={0.14} />
      <View style={styles.buttons} pointerEvents="box-none">
        {buttons.map(b => (
          <ActionButton key={b.id} player={player} input={input} id={b.id} label={b.label} size={Math.round((b.size ?? 1) * btn)} color={b.color ?? color} />
        ))}
      </View>
    </View>
  );
});

/**
 * Builds the on-screen controls for a two-player arena game: one joystick plus the given hold buttons per player.
 * Player 2 sits at the top, rotated 180 degrees for the person on the opposite side of the device. In single-player
 * mode only player 1's controls are shown.
 */
export function createArenaControls(buttons: readonly ArenaButton[]): React.ComponentType<ControlsProps> {
  function ArenaControls({ session, input }: ControlsProps) {
    const [height, setHeight] = useState(0);
    const cfg = session.config;
    const band = clamp(height * 0.22, 96, 170);
    const sensitivity = SENSITIVITY[String(cfg.options.sensitivity ?? 'normal')] ?? 1;
    const local = cfg.mode === 'local';
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none" onLayout={e => setHeight(e.nativeEvent.layout.height)} testID="arena-controls">
        {height > 0 && local ? <Band player="p2" top band={band} buttons={buttons} color={cfg.players[1].color} sensitivity={sensitivity} input={input} /> : null}
        {height > 0 ? <Band player="p1" top={false} band={band} buttons={buttons} color={cfg.players[0].color} sensitivity={sensitivity} input={input} /> : null}
      </View>
    );
  }
  return ArenaControls;
}

const styles = StyleSheet.create({
  band: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 },
  bottom: { bottom: 4 },
  top: { top: 4 },
  rotated: { transform: [{ rotate: '180deg' }] },
  buttons: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
