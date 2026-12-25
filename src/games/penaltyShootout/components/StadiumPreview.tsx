import React from 'react';
import Svg, { Circle, Line, Polygon, Rect } from 'react-native-svg';
import { themeOf } from '../PenaltyShootoutStadiums';

/** A small picture of a stadium for the setup screen: stand, goal and striped pitch in the stadium's colours. */
export const StadiumPreview = React.memo(function StadiumPreview({ stadiumId, width = 220, height = 120 }: { stadiumId: string; width?: number; height?: number }) {
  const th = themeOf(stadiumId);
  const horizon = height * 0.5;
  const crowd = Array.from({ length: 28 }, (_, i) => ({ x: 6 + (i * 37) % (width - 12), y: 10 + ((i * 17) % 4) * 9, c: th.crowd[i % th.crowd.length] }));
  return (
    <Svg width={width} height={height} testID="stadium-preview" accessibilityLabel="Stadium preview">
      <Rect x={0} y={0} width={width} height={horizon * 0.62} fill={th.skyTop} />
      <Rect x={0} y={horizon * 0.62} width={width} height={horizon * 0.38} fill={th.skyBottom} />
      <Rect x={0} y={horizon * 0.3} width={width} height={horizon * 0.7} fill={th.stand} />
      {crowd.map((d, i) => <Circle key={i} cx={d.x} cy={d.y + horizon * 0.2} r={2.4} fill={d.c} opacity={0.9} />)}
      <Rect x={0} y={horizon * 0.82} width={width} height={horizon * 0.18} fill={th.standLight} opacity={0.8} />
      <Rect x={0} y={horizon} width={width} height={height - horizon} fill={th.pitchA} />
      <Polygon points={`0,${height} ${width * 0.2},${horizon} ${width * 0.4},${horizon} ${width * 0.3},${height}`} fill={th.pitchB} />
      <Polygon points={`${width * 0.6},${height} ${width * 0.6},${horizon} ${width * 0.8},${horizon} ${width * 0.9},${height}`} fill={th.pitchB} />
      <Line x1={0} y1={horizon + 2} x2={width} y2={horizon + 2} stroke={th.line} strokeWidth={1.5} />
      <Rect x={width * 0.34} y={horizon - height * 0.2} width={width * 0.32} height={height * 0.2} fill="none" stroke={th.post} strokeWidth={3} />
      <Circle cx={width / 2} cy={height * 0.86} r={3} fill={th.line} />
      {th.lights ? <><Circle cx={18} cy={8} r={9} fill="#FFF6C0" opacity={0.5} /><Circle cx={width - 18} cy={8} r={9} fill="#FFF6C0" opacity={0.5} /></> : null}
      {th.snow ? Array.from({ length: 14 }, (_, i) => <Circle key={i} cx={(i * 47) % width} cy={(i * 29) % height} r={1.6} fill="#FFFFFF" opacity={0.85} />) : null}
    </Svg>
  );
});
