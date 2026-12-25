import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActionButton } from '../../shared/controls/ActionButton';
import { VirtualJoystick } from '../../shared/controls/VirtualJoystick';
import type { ControlsProps, PlayerId } from '../../shared/core/GameTypes';
import { resolveRacingSettings } from '../RacingCarsConfig';

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

type BandProps = { player: PlayerId; top: boolean; band: number; color: string; wheel: boolean; scale: number; auto: boolean } & Pick<ControlsProps, 'input'>;

const Band = React.memo(function Band({ player, top, band, color, wheel, scale, auto, input }: BandProps) {
  const btn = Math.round(clamp(band * 0.4, 50, 58) * scale);
  const big = Math.round(btn * 1.14);
  return (
    <View style={[styles.band, top ? styles.top : styles.bottom, { height: band }, top && styles.rotated]} pointerEvents="box-none" testID={`controls-${player}`}>
      {wheel ? (
        <VirtualJoystick player={player} input={input} size={Math.round(band * 0.86 * scale)} color={color} sensitivity={1} deadZone={0.08} label="Steering wheel" />
      ) : (
        <View style={styles.row} pointerEvents="box-none">
          <ActionButton player={player} input={input} id="left" label="◀" size={big} color={color} />
          <ActionButton player={player} input={input} id="right" label="▶" size={big} color={color} />
        </View>
      )}
      <View style={styles.row} pointerEvents="box-none">
        <ActionButton player={player} input={input} id="nitro" label="Nitro" size={btn} color="#3DD6FF" />
        <ActionButton player={player} input={input} id="brake" label="Brake" size={btn} color="#FF5A5A" />
        {auto ? null : <ActionButton player={player} input={input} id="gas" label="Gas" size={big} color="#4CD964" />}
      </View>
    </View>
  );
});

/** Controls for Racing Cars: steer (buttons or wheel) on the left, nitro / brake / gas on the right. Player 2 sits at the top, turned to face them. */
export function RacingControls({ session, input }: ControlsProps) {
  const [height, setHeight] = useState(0);
  const cfg = session.config;
  const s = resolveRacingSettings(cfg);
  const band = clamp(height * 0.22, 96, 170);
  const trial = s.effectiveMode === 'trial';
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" onLayout={e => setHeight(e.nativeEvent.layout.height)} testID="racing-controls">
      {height > 0 && s.local && !trial ? <Band player="p2" top band={band} color={cfg.players[1].color} wheel={s.control === 'wheel'} scale={s.controlSize} auto={s.auto} input={input} /> : null}
      {height > 0 ? <Band player="p1" top={false} band={band} color={cfg.players[0].color} wheel={s.control === 'wheel'} scale={s.controlSize} auto={s.auto} input={input} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  band: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 },
  bottom: { bottom: 4 },
  top: { top: 4 },
  rotated: { transform: [{ rotate: '180deg' }] },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
