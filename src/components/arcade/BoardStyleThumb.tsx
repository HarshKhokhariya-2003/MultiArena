import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { GameRoster } from '../../games/shared/characters/Roster';

type Props = { kind: 'tictactoe' | 'connect4' | 'gomoku'; id: string; primary: string; secondary: string; size: number };

/** A round piece in the look of one style (a plain stand-in for the Skia art, so the setup screen needs no canvas). */
function Piece({ id, color, dark, size, mark }: { id: string; color: string; dark: string; size: number; mark: 'ring' | 'diamond' }) {
  const neon = id === 'neon' || id === 'neonRing';
  const metal = id === 'metallic' || id === 'metallicCoin';
  const wood = id === 'wooden' || id === 'woodenToken';
  const crystal = id === 'crystal' || id === 'crystalDisc';
  const medal = id === 'championshipMedal';
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: neon ? '#05030F' : color, borderWidth: neon ? size * 0.12 : metal || medal ? size * 0.09 : 1.5, borderColor: neon ? color : metal ? '#E8ECF2' : medal ? '#FFE9A8' : dark, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', opacity: crystal ? 0.88 : 1 }}>
      {wood ? [0.25, 0.5, 0.75].map(f => <View key={f} style={{ position: 'absolute', left: size * 0.12, right: size * 0.12, top: size * f, height: 1.5, backgroundColor: dark, opacity: 0.4 }} />) : null}
      {crystal ? <View style={{ position: 'absolute', width: size * 0.5, height: size * 0.5, backgroundColor: '#FFFFFF', opacity: 0.3, transform: [{ rotate: '45deg' }], top: -size * 0.1 }} /> : null}
      {mark === 'ring' ? <View style={{ width: size * 0.34, height: size * 0.34, borderRadius: size * 0.17, borderWidth: Math.max(1.5, size * 0.05), borderColor: 'rgba(255,255,255,0.65)' }} /> : <View style={{ width: size * 0.2, height: size * 0.2, backgroundColor: 'rgba(0,0,0,0.5)', transform: [{ rotate: '45deg' }] }} />}
    </View>
  );
}

/** Setup-screen thumbnail for a piece style: the two players' pieces side by side. */
export const BoardStyleThumb = React.memo(function BoardStyleThumb({ kind, id, primary, secondary, size }: Props) {
  if (kind === 'tictactoe') {
    const glow = id === 'neon' ? { textShadowColor: primary, textShadowRadius: 8 } : null;
    const x = id === 'starMoon' ? '★' : 'X';
    const o = id === 'starMoon' ? '☾' : 'O';
    return (
      <View style={[styles.box, { width: size, height: size, borderRadius: size * 0.22, backgroundColor: id === 'chalk' ? '#2B3F37' : '#1B2338' }]}>
        <Text style={[styles.letter, { fontSize: size * 0.44, color: id === 'metallic' ? '#C9D1DB' : id === 'wooden' ? '#B9814F' : primary, fontFamily: undefined }, glow]}>{x}</Text>
        <Text style={[styles.letter, { fontSize: size * 0.44, color: id === 'metallic' ? '#D9894A' : id === 'wooden' ? '#D9A066' : secondary }, glow && { textShadowColor: secondary, textShadowRadius: 8 }]}>{o}</Text>
      </View>
    );
  }
  const d = size * 0.4;
  return (
    <View style={[styles.box, { width: size, height: size, borderRadius: size * 0.22, backgroundColor: '#1B2338' }]}>
      <Piece id={id} color={primary} dark="#00000066" size={d} mark="ring" />
      <Piece id={id} color={secondary} dark="#00000066" size={d} mark="diamond" />
    </View>
  );
});

export const isBoardKind = (k: GameRoster['kind']): k is 'tictactoe' | 'connect4' | 'gomoku' => k === 'tictactoe' || k === 'connect4' || k === 'gomoku';

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, overflow: 'hidden' },
  letter: { fontWeight: '900' },
});
