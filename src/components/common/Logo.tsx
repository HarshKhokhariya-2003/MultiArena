import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from '../../theme';

type Props = { size?: number };

/** Original MultiArena mark: two interlocking player discs inside a gold arena ring. */
export function Logo({ size = 140 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <Circle cx="60" cy="60" r="56" fill={colors.card} stroke={colors.accent} strokeWidth="4" />
      <Circle cx="60" cy="60" r="46" fill="none" stroke={colors.border} strokeWidth="1.5" strokeDasharray="3 5" />
      <Circle cx="44" cy="60" r="22" fill={colors.playerOne} />
      <Circle cx="76" cy="60" r="22" fill={colors.playerTwo} opacity={0.92} />
      <Path d="M60 41.5a22 22 0 0 1 0 37a22 22 0 0 1 0-37z" fill={colors.accent} />
      <Rect x="57" y="12" width="6" height="10" rx="3" fill={colors.accent} />
      <Rect x="57" y="98" width="6" height="10" rx="3" fill={colors.accent} />
    </Svg>
  );
}
