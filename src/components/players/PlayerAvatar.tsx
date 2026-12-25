import React from 'react';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { colorValue, type AvatarId, type PlayerColorId } from '../../constants/players';
import { colors } from '../../theme';

type Props = { avatar: AvatarId; color: PlayerColorId; size?: number };

const CREAM = colors.text;
const INK = '#101827';

const faces: Record<AvatarId, React.ReactElement> = {
  fox: (<G><Path d="M22 40L28 14L44 32zM78 40L72 14L56 32z" fill={CREAM} /><Path d="M26 38Q50 22 74 38Q78 70 50 82Q22 70 26 38z" fill={CREAM} /><Path d="M26 54Q50 74 74 54Q70 76 50 82Q30 76 26 54z" fill="#F0A06A" /><Circle cx={40} cy={50} r={3.5} fill={INK} /><Circle cx={60} cy={50} r={3.5} fill={INK} /><Circle cx={50} cy={66} r={4} fill={INK} /></G>),
  owl: (<G><Path d="M24 34L30 16L44 28zM76 34L70 16L56 28z" fill={CREAM} /><Circle cx={50} cy={52} r={29} fill={CREAM} /><Circle cx={39} cy={48} r={11} fill="#F0D9A0" /><Circle cx={61} cy={48} r={11} fill="#F0D9A0" /><Circle cx={39} cy={48} r={5} fill={INK} /><Circle cx={61} cy={48} r={5} fill={INK} /><Path d="M45 60L50 70L55 60z" fill="#E8B85C" /></G>),
  cat: (<G><Path d="M22 46L24 16L46 30zM78 46L76 16L54 30z" fill={CREAM} /><Circle cx={50} cy={54} r={28} fill={CREAM} /><Path d="M40 52v6M60 52v6" stroke={INK} strokeWidth={4} strokeLinecap="round" /><Path d="M46 64Q50 68 54 64" stroke={INK} strokeWidth={2.5} fill="none" strokeLinecap="round" /><Path d="M18 58H34M18 66H34M66 58H82M66 66H82" stroke={INK} strokeWidth={1.8} opacity={0.5} /></G>),
  bear: (<G><Circle cx={26} cy={30} r={11} fill={CREAM} /><Circle cx={74} cy={30} r={11} fill={CREAM} /><Circle cx={50} cy={54} r={29} fill={CREAM} /><Circle cx={50} cy={64} r={12} fill="#E3C8A0" /><Circle cx={40} cy={48} r={3.5} fill={INK} /><Circle cx={60} cy={48} r={3.5} fill={INK} /><Circle cx={50} cy={62} r={4} fill={INK} /></G>),
  robot: (<G><Rect x={50 - 2} y={12} width={4} height={14} fill={CREAM} /><Circle cx={50} cy={12} r={5} fill={CREAM} /><Rect x={22} y={26} width={56} height={50} rx={12} fill={CREAM} /><Rect x={32} y={40} width={12} height={12} rx={3} fill={INK} /><Rect x={56} y={40} width={12} height={12} rx={3} fill={INK} /><Rect x={36} y={62} width={28} height={5} rx={2.5} fill={INK} /></G>),
  panda: (<G><Circle cx={26} cy={30} r={11} fill={INK} /><Circle cx={74} cy={30} r={11} fill={INK} /><Circle cx={50} cy={54} r={29} fill={CREAM} /><Circle cx={38} cy={50} r={9} fill={INK} /><Circle cx={62} cy={50} r={9} fill={INK} /><Circle cx={38} cy={50} r={3} fill={CREAM} /><Circle cx={62} cy={50} r={3} fill={CREAM} /><Circle cx={50} cy={64} r={4} fill={INK} /></G>),
  frog: (<G><Circle cx={32} cy={32} r={13} fill={CREAM} /><Circle cx={68} cy={32} r={13} fill={CREAM} /><Rect x={16} y={36} width={68} height={44} rx={22} fill={CREAM} /><Circle cx={32} cy={32} r={5} fill={INK} /><Circle cx={68} cy={32} r={5} fill={INK} /><Path d="M32 62Q50 74 68 62" stroke={INK} strokeWidth={3} fill="none" strokeLinecap="round" /></G>),
  dino: (<G><Path d="M30 30L36 18L42 30L50 16L58 30L64 18L70 30z" fill="#F0D9A0" /><Path d="M20 50Q20 28 50 28Q80 28 80 50V66Q80 80 66 80H34Q20 80 20 66z" fill={CREAM} /><Circle cx={40} cy={50} r={4} fill={INK} /><Circle cx={60} cy={50} r={4} fill={INK} /><Path d="M36 66H64M42 66v5M50 66v5M58 66v5" stroke={INK} strokeWidth={2.5} strokeLinecap="round" /></G>),
};

export const PlayerAvatar = React.memo(function PlayerAvatar({ avatar, color, size = 56 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel={`${avatar} avatar`}>
      <Circle cx={50} cy={50} r={48} fill={colorValue(color)} />
      <G transform="translate(14 14) scale(0.72)">{faces[avatar]}</G>
      <Circle cx={50} cy={50} r={48} fill="none" stroke="rgba(0,0,0,0.2)" strokeWidth={2} />
    </Svg>
  );
});
