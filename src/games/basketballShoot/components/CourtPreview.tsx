import React from 'react';
import Svg, { Circle, Line, Polygon, Rect } from 'react-native-svg';
import { courtTheme } from '../BasketballCourts';

/** A small picture of a court for the setup screen. */
export const CourtPreview = React.memo(function CourtPreview({ courtId, width = 220, height = 120 }: { courtId: string; width?: number; height?: number }) {
  const th = courtTheme(courtId);
  const floor = height * 0.58;
  return (
    <Svg width={width} height={height} testID="court-preview" accessibilityLabel="Court preview">
      <Rect x={0} y={0} width={width} height={floor} fill={th.wallTop} />
      <Rect x={0} y={floor * 0.5} width={width} height={floor * 0.5} fill={th.wallBottom} />
      <Rect x={0} y={floor} width={width} height={height - floor} fill={th.floorA} />
      <Polygon points={`${width * 0.3},${height} ${width * 0.4},${floor} ${width * 0.6},${floor} ${width * 0.7},${height}`} fill={th.floorB} />
      <Line x1={width * 0.3} y1={height} x2={width * 0.4} y2={floor} stroke={th.line} strokeWidth={1.5} />
      <Line x1={width * 0.7} y1={height} x2={width * 0.6} y2={floor} stroke={th.line} strokeWidth={1.5} />
      <Rect x={width / 2 - 2} y={floor - height * 0.2} width={4} height={height * 0.2} fill={th.pole} />
      <Rect x={width / 2 - 26} y={floor - height * 0.5} width={52} height={height * 0.32} rx={3} fill={th.board} stroke={th.boardTrim} strokeWidth={2} />
      <Rect x={width / 2 - 11} y={floor - height * 0.32} width={22} height={height * 0.14} fill="none" stroke={th.boardTrim} strokeWidth={1.5} />
      <Line x1={width / 2 - 12} y1={floor - height * 0.18} x2={width / 2 + 12} y2={floor - height * 0.18} stroke={th.rim} strokeWidth={3} />
      <Circle cx={width * 0.5} cy={height * 0.88} r={7} fill="#F28A2E" />
    </Svg>
  );
});
