import React from 'react';
import { Circle, Ellipse, G, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import type { GameId } from '../../games/registry/gameTypes';
import { colors } from '../../theme';

const CREAM = colors.text;
const P1 = colors.playerOne;
const P2 = colors.playerTwo;
const DIM = 'rgba(11,11,18,0.22)';

type Scene = (a: string) => React.ReactElement;

const rotated = (deg: number, cx: number, cy: number) => `rotate(${deg} ${cx} ${cy})`;

const spinner = (cx: number, cy: number, color: string) => (
  <G>
    {[0, 120, 240].map(d => (
      <Rect key={d} x={cx - 4} y={cy - 18} width={8} height={18} rx={4} fill={color} transform={rotated(d, cx, cy)} />
    ))}
    <Circle cx={cx} cy={cy} r={8} fill={CREAM} />
    <Circle cx={cx} cy={cy} r={3} fill={color} />
  </G>
);

const wrestler = (cx: number, color: string, flip: number) => (
  <G>
    <Circle cx={cx} cy={52} r={14} fill={color} />
    <Circle cx={cx + 3 * flip} cy={34} r={7} fill={CREAM} />
    <Rect x={cx - 12} y={56} width={24} height={4} rx={2} fill="rgba(0,0,0,0.25)" />
    <Path d={`M${cx + 12 * flip} 48 L${cx + 22 * flip} 48`} stroke={CREAM} strokeWidth={5} strokeLinecap="round" />
  </G>
);

const sword = (x1: number, y1: number, x2: number, y2: number, color: string) => (
  <G>
    <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={CREAM} strokeWidth={5} strokeLinecap="round" />
    <Line x1={x2 - (y2 - y1) * 0.18} y1={y2 + (x2 - x1) * 0.18} x2={x2 + (y2 - y1) * 0.18} y2={y2 - (x2 - x1) * 0.18} stroke={color} strokeWidth={6} strokeLinecap="round" />
  </G>
);

export const SCENES: Record<GameId, Scene> = {
  pingPong: a => (
    <G>
      <Rect x={10} y={22} width={80} height={56} rx={6} fill="none" stroke={DIM} strokeWidth={2} />
      <Line x1={50} y1={22} x2={50} y2={78} stroke={DIM} strokeWidth={2} strokeDasharray="4 4" />
      <Rect x={16} y={34} width={7} height={26} rx={3.5} fill={P1} />
      <Rect x={77} y={42} width={7} height={26} rx={3.5} fill={P2} />
      <Circle cx={58} cy={46} r={6} fill={a} />
      <Path d="M52 50 L38 56" stroke={a} strokeWidth={3} strokeLinecap="round" opacity={0.4} />
    </G>
  ),
  airHockey: a => (
    <G>
      <Rect x={22} y={10} width={56} height={80} rx={10} fill="none" stroke={DIM} strokeWidth={2} />
      <Line x1={22} y1={50} x2={78} y2={50} stroke={DIM} strokeWidth={2} />
      <Circle cx={50} cy={50} r={10} fill="none" stroke={DIM} strokeWidth={2} />
      <Circle cx={40} cy={28} r={9} fill={P2} />
      <Circle cx={40} cy={28} r={4} fill={CREAM} opacity={0.6} />
      <Circle cx={58} cy={72} r={9} fill={P1} />
      <Circle cx={58} cy={72} r={4} fill={CREAM} opacity={0.6} />
      <Circle cx={52} cy={50} r={5} fill={a} />
    </G>
  ),
  spinnerBattle: a => (
    <G>
      <Circle cx={50} cy={50} r={40} fill="none" stroke={a} strokeWidth={3} strokeDasharray="6 5" />
      {spinner(36, 56, P1)}
      {spinner(66, 42, P2)}
    </G>
  ),
  pool: a => (
    <G>
      <Rect x={8} y={24} width={84} height={52} rx={8} fill="rgba(0,0,0,0.25)" stroke={a} strokeWidth={3} />
      {[[10, 26], [90, 26], [10, 74], [90, 74], [50, 25], [50, 75]].map(([x, y]) => <Circle key={`${x}${y}`} cx={x} cy={y} r={4} fill="#0B0B12" />)}
      <Circle cx={66} cy={50} r={6} fill={P1} />
      <Circle cx={74} cy={44} r={6} fill={P2} />
      <Circle cx={74} cy={56} r={6} fill="#E8B85C" />
      <Circle cx={30} cy={50} r={6} fill={CREAM} />
      <Line x1={14} y1={50} x2={22} y2={50} stroke={CREAM} strokeWidth={3} strokeLinecap="round" />
    </G>
  ),
  ticTacToe: a => (
    <G>
      <Path d="M38 18V82M62 18V82M18 38H82M18 62H82" stroke={a} strokeWidth={4} strokeLinecap="round" />
      <Path d="M22 22l12 12M34 22L22 34" stroke={P1} strokeWidth={4.5} strokeLinecap="round" />
      <Circle cx={50} cy={50} r={7} fill="none" stroke={P2} strokeWidth={4.5} />
      <Path d="M66 66l12 12M78 66L66 78" stroke={P1} strokeWidth={4.5} strokeLinecap="round" />
      <Circle cx={72} cy={28} r={7} fill="none" stroke={P2} strokeWidth={4.5} />
    </G>
  ),
  snakeBattle: a => (
    <G>
      <Path d="M14 30 H52 V50 H30 V70" fill="none" stroke={P1} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M86 70 H58 V54 H80 V30" fill="none" stroke={P2} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={30} cy={70} r={6} fill={P1} />
      <Circle cx={80} cy={30} r={6} fill={P2} />
      <Circle cx={68} cy={22} r={5} fill={a} />
    </G>
  ),
  penaltyShootout: a => (
    <G>
      <Path d="M14 70V28h72v42" fill="none" stroke={CREAM} strokeWidth={4} strokeLinejoin="round" />
      <Path d="M24 28v42M34 28v42M44 28v42M54 28v42M64 28v42M74 28v42M14 42h72M14 56h72" stroke={DIM} strokeWidth={1.5} />
      <Circle cx={50} cy={50} r={8} fill={a} />
      <Rect x={46} y={52} width={8} height={18} rx={3} fill={P2} />
      <Circle cx={50} cy={82} r={7} fill={CREAM} />
      <Circle cx={50} cy={82} r={2.5} fill="#0B0B12" />
    </G>
  ),
  sumoBattle: a => (
    <G>
      <Circle cx={50} cy={58} r={36} fill="none" stroke={a} strokeWidth={3} />
      {wrestler(34, P1, 1)}
      {wrestler(68, P2, -1)}
    </G>
  ),
  chess: a => (
    <G>
      <Rect x={14} y={74} width={72} height={10} rx={2} fill={DIM} />
      <Rect x={14} y={74} width={18} height={10} fill={a} opacity={0.5} />
      <Rect x={50} y={74} width={18} height={10} fill={a} opacity={0.5} />
      <Circle cx={50} cy={26} r={11} fill={CREAM} />
      <Path d="M42 36h16l6 30H36z" fill={CREAM} />
      <Rect x={32} y={64} width={36} height={8} rx={3} fill={a} />
    </G>
  ),
  connectFour: a => (
    <G>
      <Rect x={12} y={16} width={76} height={68} rx={10} fill={P2} />
      {[0, 1, 2, 3].map(c => [0, 1, 2].map(r => {
        const fill = (c === 1 && r === 2) || (c === 2 && r === 1) ? P1 : (c === 0 && r === 2) || (c === 3 && r === 2) || (c === 2 && r === 2) ? a : '#0B0B12';
        return <Circle key={`${c}${r}`} cx={25 + c * 17} cy={31 + r * 19} r={6.5} fill={fill} />;
      }))}
    </G>
  ),
  miniGolf: a => (
    <G>
      <Path d="M12 78 Q40 78 46 54 T84 34" fill="none" stroke={DIM} strokeWidth={3} strokeDasharray="3 5" />
      <Circle cx={84} cy={34} r={8} fill="#0B0B12" />
      <Line x1={84} y1={34} x2={84} y2={12} stroke={CREAM} strokeWidth={3} strokeLinecap="round" />
      <Polygon points="84,12 98,18 84,24" fill={a} />
      <Circle cx={16} cy={78} r={7} fill={CREAM} />
      <Path d="M8 90 Q20 84 32 90 T56 90" fill="none" stroke={P2} strokeWidth={3} />
    </G>
  ),
  racingCars: a => (
    <G>
      <Line x1={50} y1={0} x2={50} y2={100} stroke={DIM} strokeWidth={3} strokeDasharray="10 8" />
      <G transform={rotated(-10, 34, 56)}>
        <Rect x={24} y={30} width={20} height={42} rx={8} fill={P1} />
        <Rect x={27} y={40} width={14} height={10} rx={3} fill="#0B0B12" />
      </G>
      <G transform={rotated(8, 68, 44)}>
        <Rect x={58} y={20} width={20} height={42} rx={8} fill={P2} />
        <Rect x={61} y={30} width={14} height={10} rx={3} fill="#0B0B12" />
      </G>
      <Rect x={10} y={8} width={6} height={6} fill={a} />
      <Rect x={16} y={14} width={6} height={6} fill={a} />
    </G>
  ),
  checkers: a => (
    <G>
      {[0, 1, 2, 3].map(i => <Rect key={`a${i}`} x={14 + i * 18} y={56} width={18} height={18} fill={i % 2 ? DIM : 'rgba(0,0,0,0.3)'} />)}
      {[0, 1, 2, 3].map(i => <Rect key={`b${i}`} x={14 + i * 18} y={74} width={18} height={18} fill={i % 2 ? 'rgba(0,0,0,0.3)' : DIM} />)}
      <Circle cx={40} cy={64} r={16} fill={P1} />
      <Circle cx={40} cy={64} r={9} fill="none" stroke={CREAM} strokeWidth={2.5} />
      <Circle cx={60} cy={48} r={16} fill={P2} />
      <Path d="M52 48l3-6 5 4 5-4 3 6z" fill={a} />
    </G>
  ),
  basketball: a => (
    <G>
      <Rect x={22} y={10} width={56} height={34} rx={4} fill="none" stroke={CREAM} strokeWidth={3.5} />
      <Rect x={40} y={28} width={20} height={12} fill="none" stroke={a} strokeWidth={2.5} />
      <Ellipse cx={50} cy={50} rx={14} ry={4} fill="none" stroke={P1} strokeWidth={4} />
      <Path d="M36 52l5 16M64 52l-5 16M50 54v14M43 54l3 14M57 54l-3 14" stroke={DIM} strokeWidth={1.6} />
      <Circle cx={50} cy={82} r={11} fill={a} />
      <Path d="M39 82h22M50 71v22M42 74q8 8 0 16M58 74q-8 8 0 16" fill="none" stroke="#0B0B12" strokeWidth={1.6} />
    </G>
  ),
  rockPaperScissors: a => (
    <G>
      <Circle cx={26} cy={64} r={14} fill={P1} />
      <Rect x={39} y={30} width={22} height={28} rx={5} fill={CREAM} />
      <Path d="M44 40h12M44 46h12M44 52h12" stroke="#0B0B12" strokeWidth={1.8} opacity={0.35} />
      <G transform={rotated(-25, 74, 66)}>
        <Line x1={66} y1={50} x2={82} y2={82} stroke={a} strokeWidth={5} strokeLinecap="round" />
        <Line x1={82} y1={50} x2={66} y2={82} stroke={a} strokeWidth={5} strokeLinecap="round" />
        <Circle cx={66} cy={86} r={4} fill={P2} />
        <Circle cx={82} cy={86} r={4} fill={P2} />
      </G>
    </G>
  ),
  quickTap: a => (
    <G>
      <Circle cx={50} cy={52} r={34} fill="none" stroke={DIM} strokeWidth={3} />
      <Circle cx={50} cy={52} r={22} fill={a} />
      <Path d="M54 36L42 54h8l-4 14 14-20h-8z" fill="#0B0B12" />
      <Rect x={44} y={10} width={12} height={7} rx={2} fill={CREAM} />
    </G>
  ),
  memoryMatch: a => (
    <G>
      <Rect x={14} y={16} width={32} height={32} rx={6} fill={a} />
      <Path d="M30 22l3.4 7 7.6 1-5.6 5.3 1.4 7.7L30 39l-6.8 4 1.4-7.7L19 30l7.6-1z" fill="#0B0B12" />
      <Rect x={54} y={16} width={32} height={32} rx={6} fill={P2} />
      <Rect x={14} y={54} width={32} height={32} rx={6} fill={P2} />
      <Rect x={54} y={54} width={32} height={32} rx={6} fill={a} />
      <Path d="M70 60l3.4 7 7.6 1-5.6 5.3 1.4 7.7L70 77l-6.8 4 1.4-7.7L59 68l7.6-1z" fill="#0B0B12" />
      <Circle cx={30} cy={70} r={5} fill={DIM} />
      <Circle cx={70} cy={32} r={5} fill={DIM} />
    </G>
  ),
  dotsAndBoxes: a => (
    <G>
      <Rect x={26} y={26} width={24} height={24} fill={P1} opacity={0.5} />
      <Path d="M26 26H74M26 50H74M26 74H50M26 26V74M50 26V74" stroke={CREAM} strokeWidth={3.5} strokeLinecap="round" />
      <Path d="M74 26V50" stroke={P2} strokeWidth={3.5} strokeLinecap="round" />
      {[26, 50, 74].map(x => [26, 50, 74].map(y => <Circle key={`${x}${y}`} cx={x} cy={y} r={4.5} fill={a} />))}
    </G>
  ),
  navalBattle: a => (
    <G>
      <Circle cx={50} cy={50} r={38} fill="none" stroke={DIM} strokeWidth={2} />
      <Circle cx={50} cy={50} r={24} fill="none" stroke={DIM} strokeWidth={2} />
      <Path d="M50 12V88M12 50H88" stroke={DIM} strokeWidth={1.5} />
      <Path d="M24 62h38l-6 10H30z" fill={CREAM} />
      <Rect x={38} y={52} width={10} height={10} fill={CREAM} />
      <Line x1={43} y1={44} x2={43} y2={52} stroke={CREAM} strokeWidth={2.5} />
      <Path d="M62 24l14 14M76 24L62 38" stroke={P1} strokeWidth={5} strokeLinecap="round" />
      <Circle cx={69} cy={31} r={11} fill="none" stroke={a} strokeWidth={2.5} />
    </G>
  ),
  fiveInARow: a => (
    <G>
      <Path d="M10 50H90M50 10V90" stroke={DIM} strokeWidth={1.6} />
      <Path d="M10 30H90M10 70H90M30 10V90M70 10V90" stroke={DIM} strokeWidth={1.6} />
      {[0, 1, 2, 3, 4].map(i => <Circle key={i} cx={14 + i * 18} cy={86 - i * 18} r={7.5} fill={i % 2 === 0 ? P1 : a} />)}
      <Circle cx={30} cy={30} r={7.5} fill={P2} />
      <Circle cx={70} cy={70} r={7.5} fill={P2} />
      <Line x1={10} y1={90} x2={90} y2={10} stroke={CREAM} strokeWidth={2} strokeDasharray="2 4" />
    </G>
  ),
  hungryHippos: a => (
    <G>
      <Path d="M8 62Q8 40 28 40Q40 40 40 56V74H8Z" fill={P1} />
      <Path d="M92 62Q92 40 72 40Q60 40 60 56V74H92Z" fill={P2} />
      <Path d="M8 62Q24 74 40 62" fill="#0B0B12" />
      <Path d="M92 62Q76 74 60 62" fill="#0B0B12" />
      <Circle cx={22} cy={36} r={3} fill={CREAM} />
      <Circle cx={78} cy={36} r={3} fill={CREAM} />
      <Circle cx={50} cy={26} r={5} fill={a} />
      <Circle cx={44} cy={40} r={5} fill={CREAM} />
      <Circle cx={56} cy={34} r={5} fill={P1} />
      <Circle cx={52} cy={48} r={5} fill={P2} />
    </G>
  ),
  barrierBattle: a => (
    <G>
      {[0, 1, 2].map(r => [0, 1, 2].map(c => <Rect key={`${r}${c}`} x={14 + c * 25} y={14 + r * 25} width={22} height={22} rx={4} fill={DIM} />))}
      <Rect x={12} y={37} width={50} height={5} rx={2.5} fill={a} />
      <Rect x={62} y={52} width={5} height={36} rx={2.5} fill={a} />
      <Circle cx={25} cy={25} r={8} fill={P1} />
      <Circle cx={75} cy={75} r={8} fill={P2} />
    </G>
  ),
  tripleMatch: a => (
    <G>
      {[0, 1, 2].map(i => (
        <G key={i}>
          <Rect x={10 + i * 29} y={34} width={26} height={30} rx={6} fill={DIM} />
          <Polygon points={`${23 + i * 29},40 ${34 + i * 29},58 ${12 + i * 29},58`} fill={a} />
        </G>
      ))}
      <Rect x={10} y={70} width={26} height={22} rx={6} fill={DIM} />
      <Circle cx={23} cy={81} r={7} fill={P1} />
      <Rect x={39} y={70} width={26} height={22} rx={6} fill={DIM} />
      <Rect x={47} y={75} width={10} height={12} rx={2} fill={P2} />
      <Path d="M20 24h60" stroke={a} strokeWidth={3} strokeLinecap="round" strokeDasharray="1 6" />
    </G>
  ),
  numberClash: a => (
    <G>
      <Rect x={10} y={22} width={34} height={34} rx={8} fill={P1} />
      <Rect x={56} y={22} width={34} height={34} rx={8} fill={P2} />
      <SvgText x={27} y={48} fontSize={26} fontWeight="900" fill={CREAM} textAnchor="middle">7</SvgText>
      <SvgText x={73} y={48} fontSize={26} fontWeight="900" fill={CREAM} textAnchor="middle">3</SvgText>
      <SvgText x={50} y={46} fontSize={20} fontWeight="900" fill={a} textAnchor="middle">+</SvgText>
      <Rect x={28} y={64} width={44} height={24} rx={8} fill={a} />
      <SvgText x={50} y={83} fontSize={20} fontWeight="900" fill="#0B0B12" textAnchor="middle">10</SvgText>
    </G>
  ),
  lineThemUp: a => (
    <G>
      {[0, 1, 2].map(r => [0, 1, 2].map(c => {
        const fills = [[P1, P2, a], [P2, a, P1], [a, P1, P2]];
        return <Rect key={`${r}${c}`} x={14 + c * 26} y={14 + r * 26} width={22} height={22} rx={5} fill={fills[r][c]} opacity={r + c === 2 ? 1 : 0.4} />;
      }))}
      <Line x1={74} y1={16} x2={16} y2={74} stroke={CREAM} strokeWidth={3} strokeLinecap="round" strokeDasharray="1 7" />
    </G>
  ),
  swordDuel: a => (
    <G>
      {sword(22, 82, 68, 24, P1)}
      {sword(78, 82, 32, 24, P2)}
      <Circle cx={50} cy={46} r={7} fill={a} />
      <Path d="M50 30v-8M62 36l6-6M38 36l-6-6" stroke={a} strokeWidth={3} strokeLinecap="round" />
    </G>
  ),
  tugOfWar: a => (
    <G>
      <Line x1={10} y1={50} x2={90} y2={50} stroke="#C9A36B" strokeWidth={6} strokeLinecap="round" />
      <Path d="M14 46l4 8M22 46l4 8M30 46l4 8M66 46l4 8M74 46l4 8M82 46l4 8" stroke="#8A6A3A" strokeWidth={1.5} />
      <Rect x={46} y={44} width={8} height={12} rx={2} fill={P1} />
      <Line x1={50} y1={20} x2={50} y2={80} stroke={a} strokeWidth={2.5} strokeDasharray="3 4" />
      <Circle cx={18} cy={50} r={9} fill={P1} />
      <Circle cx={82} cy={50} r={9} fill={P2} />
      <Path d="M16 78H34M34 78l-5-5M34 78l-5 5M84 78H66M66 78l5-5M66 78l5 5" stroke={CREAM} strokeWidth={2.5} strokeLinecap="round" opacity={0.6} fill="none" />
    </G>
  ),
};
