import React, { useMemo } from 'react';
import Svg, { Path } from 'react-native-svg';
import { geometryFor } from '../RacingCarsEngine';
import { findTrackDef } from '../track/tracks';

/** Outline of a track for the setup screen: the real centre line, start marker included. Computed once per track. */
export const TrackPreview = React.memo(function TrackPreview({ trackId, width = 220, height = 120 }: { trackId: string; width?: number; height?: number }) {
  const { d, start, hue } = useMemo(() => {
    const def = findTrackDef(trackId);
    const g = geometryFor(def);
    const b = g.bounds;
    const k = Math.min((width - 16) / (b.maxX - b.minX), (height - 16) / (b.maxY - b.minY));
    const ox = (width - (b.maxX - b.minX) * k) / 2 - b.minX * k;
    const oy = (height - (b.maxY - b.minY) * k) / 2 - b.minY * k;
    let path = '';
    for (let i = 0; i < g.n; i += 3) path += `${i === 0 ? 'M' : 'L'}${(g.xs[i] * k + ox).toFixed(1)} ${(g.ys[i] * k + oy).toFixed(1)} `;
    return { d: `${path}Z`, start: { x: g.xs[0] * k + ox, y: g.ys[0] * k + oy }, hue: def.theme.asphalt };
  }, [trackId, width, height]);
  return (
    <Svg width={width} height={height} testID="track-preview" accessibilityLabel="Track preview">
      <Path d={d} stroke="#0B0B12" strokeWidth={11} fill="none" strokeLinejoin="round" opacity={0.35} />
      <Path d={d} stroke={hue} strokeWidth={8} fill="none" strokeLinejoin="round" />
      <Path d={d} stroke="#FFFFFF" strokeWidth={1.2} fill="none" strokeDasharray="4 4" strokeLinejoin="round" />
      <Path d={`M${start.x - 5} ${start.y - 5} L${start.x + 5} ${start.y + 5}`} stroke="#E63946" strokeWidth={3} />
    </Svg>
  );
});
