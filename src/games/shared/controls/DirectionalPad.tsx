import React, { useCallback, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import type { PlayerId } from '../core/GameTypes';
import type { InputManager } from '../input/InputManager';
import { colors, useWidgetTouches, PLAYER_COLOR_FALLBACK } from './widgetKit';

type Dir = 'up' | 'down' | 'left' | 'right';
const VEC: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const ANGLE: Record<Dir, string> = { up: '0deg', right: '90deg', down: '180deg', left: '270deg' };

export type DirectionalPadProps = {
  player: PlayerId;
  input: InputManager;
  size?: number;
  color?: string;
  rotated?: boolean;
  /** Also report each direction as a named button (`up`, `down`, `left`, `right`). */
  asButtons?: boolean;
};

const Arrow = React.memo(function Arrow({ dir, player, input, cell, tint, asButtons, held }: { dir: Dir; player: PlayerId; input: InputManager; cell: number; tint: string; asButtons?: boolean; held: React.MutableRefObject<Set<Dir>> }) {
  const push = useCallback(() => {
    let x = 0;
    let y = 0;
    held.current.forEach(d => { x += VEC[d][0]; y += VEC[d][1]; });
    input.setVirtualAxis(player, 'dpad', Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)));
  }, [held, input, player]);
  const down = useCallback(() => { held.current.add(dir); push(); if (asButtons) input.setVirtualButton(player, dir, true); }, [held, dir, push, asButtons, input, player]);
  const up = useCallback(() => { held.current.delete(dir); push(); if (asButtons) input.setVirtualButton(player, dir, false); }, [held, dir, push, asButtons, input, player]);
  const { handlers } = useWidgetTouches({ onDown: down, onUp: up, onCancel: up }, true);
  const pos = { up: { left: cell, top: 0 }, down: { left: cell, top: cell * 2 }, left: { left: 0, top: cell }, right: { left: cell * 2, top: cell } }[dir];
  return (
    <View accessible accessibilityRole="button" accessibilityLabel={`Move ${dir}`} style={[styles.cell, pos, { width: cell, height: cell }]} {...handlers}>
      <View style={[styles.face, { backgroundColor: tint }]} pointerEvents="none"><View style={[styles.arrow, { transform: [{ rotate: ANGLE[dir] }] }]} /></View>
    </View>
  );
});

/** Four-way pad. Each arrow tracks its own finger, so diagonals work with two thumbs. */
export const DirectionalPad = React.memo(function DirectionalPad({ player, input, size = 150, color, rotated, asButtons }: DirectionalPadProps) {
  const held = useRef(new Set<Dir>());
  const tint = color ?? PLAYER_COLOR_FALLBACK[player];
  const cell = size / 3;
  return (
    <View style={[{ width: size, height: size }, rotated && styles.rotated]}>
      {(['up', 'down', 'left', 'right'] as const).map(d => (
        <Arrow key={d} dir={d} player={player} input={input} cell={cell} tint={tint} asButtons={asButtons} held={held} />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  cell: { position: 'absolute', padding: 3 },
  face: { flex: 1, borderRadius: 14, borderWidth: 3, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  arrow: { width: 0, height: 0, borderLeftWidth: 9, borderRightWidth: 9, borderBottomWidth: 15, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: colors.ink },
  rotated: { transform: [{ rotate: '180deg' }] },
});
