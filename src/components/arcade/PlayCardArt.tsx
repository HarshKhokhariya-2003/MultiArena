import React from 'react';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { colors } from '../../theme';
import { stickerize } from './stickerize';

export type PlayCardKind = 'quick' | 'two' | 'single' | 'tournament';

const INK = colors.ink;

/** Original artwork for the four featured play cards. Static SVG, no per-frame work. */
export const PlayCardArt = React.memo(function PlayCardArt({ kind, size = 84 }: { kind: PlayCardKind; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <G transform="translate(3 4)">{stickerize(scene(kind), true)}</G>
      {stickerize(scene(kind))}
    </Svg>
  );
});

function scene(kind: PlayCardKind): React.ReactElement {
  return (
    <G>
      {kind === 'quick' && (
        <G>
                    <Path d="M58 8L22 56h24l-6 36 38-50H52z" fill={colors.text} />
          <Path d="M8 30h14M2 48h12M10 66h12" stroke={INK} strokeWidth={4} strokeLinecap="round" />
        </G>
      )}
      {kind === 'two' && (
        <G>
          <Circle cx={36} cy={50} r={26} fill={colors.playerOne} />
          <Circle cx={64} cy={50} r={26} fill={colors.playerTwo} opacity={0.95} />
          <Path d="M50 29.6a26 26 0 0 1 0 40.8a26 26 0 0 1 0-40.8z" fill={colors.accent} />
          <Circle cx={30} cy={46} r={3} fill={INK} /><Circle cx={42} cy={46} r={3} fill={INK} />
          <Circle cx={58} cy={46} r={3} fill={INK} /><Circle cx={70} cy={46} r={3} fill={INK} />
        </G>
      )}
      {kind === 'single' && (
        <G>
          <Rect x={50} y={30} width={40} height={38} rx={10} fill={colors.playerTwo} />
          <Rect x={59} y={42} width={8} height={8} rx={2} fill={INK} /><Rect x={73} y={42} width={8} height={8} rx={2} fill={INK} />
          <Rect x={60} y={57} width={20} height={4} rx={2} fill={INK} />
          <Path d="M70 30V20" stroke={colors.text} strokeWidth={4} strokeLinecap="round" /><Circle cx={70} cy={18} r={4} fill={colors.accent} />
          <Circle cx={28} cy={52} r={20} fill={colors.playerOne} />
          <Circle cx={22} cy={48} r={3} fill={INK} /><Circle cx={34} cy={48} r={3} fill={INK} />
          <Path d="M20 58q8 6 16 0" stroke={INK} strokeWidth={3} strokeLinecap="round" fill="none" />
        </G>
      )}
      {kind === 'tournament' && (
        <G>
          <Path d="M30 14h40v26a20 20 0 0 1-40 0z" fill={colors.accent} />
          <Path d="M30 22H16a14 14 0 0 0 16 20M70 22h14a14 14 0 0 1-16 20" fill="none" stroke={colors.accent} strokeWidth={5} />
          <Rect x={44} y={58} width={12} height={16} fill={colors.accent} />
          <Rect x={30} y={74} width={40} height={10} rx={3} fill={colors.text} />
          <Path d="M50 22l3.4 7 7.6 1-5.6 5.3 1.4 7.7L50 39l-6.8 4 1.4-7.7L39 30l7.6-1z" fill="#8A6A1E" />
        </G>
      )}
    </G>
  );
}
