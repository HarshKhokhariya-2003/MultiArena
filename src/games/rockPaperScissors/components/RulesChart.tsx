import React, { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Canvas, Picture, Skia, createPicture } from '@shopify/react-native-skia';
import { Painter } from '../../shared/rendering/Painter';
import { BEATS, CHOICE_LABEL, choicesFor, type Choice, type Variant } from '../RPSRules';
import type { HandSet } from '../RPSSupport';
import { HandIcon } from './HandIcon';

/** Node centres on a circle: the first node at the top, going clockwise. */
export function nodePositions(variant: Variant, size: number): Record<string, { x: number; y: number }> {
  const list = choicesFor(variant);
  const r = size * 0.34; const c = size / 2;
  const out: Record<string, { x: number; y: number }> = {};
  list.forEach((ch, i) => { const a = -Math.PI / 2 + (i / list.length) * Math.PI * 2; out[ch] = { x: c + Math.cos(a) * r, y: c + Math.sin(a) * r }; });
  return out;
}

/** The pairs drawn in the chart: exactly the winner -> loser pairs of the real outcome matrix for the variant. */
export const chartPairs = (variant: Variant) => BEATS.filter(b => variant === 'advanced' || b.std);

/**
 * The beats-graph: one node per hand, one arrow per winning pair pointing from the winner to the loser. Arrows come
 * straight from the rules table, so the chart can never disagree with the game.
 */
export function RulesChart({ variant, set, size }: { variant: Variant; set: HandSet; size: number }) {
  const painter = useMemo(() => new Painter(), []);
  useEffect(() => () => painter.dispose(), [painter]);
  const pos = useMemo(() => nodePositions(variant, size), [variant, size]);
  const node = size * 0.12;
  const picture = useMemo(() => createPicture(c => {
    for (const b of chartPairs(variant)) {
      const a = pos[b.winner]; const z = pos[b.loser];
      const dx = z.x - a.x; const dy = z.y - a.y; const len = Math.hypot(dx, dy); const ux = dx / len; const uy = dy / len;
      const sx = a.x + ux * (node + 4); const sy = a.y + uy * (node + 4); const ex = z.x - ux * (node + 6); const ey = z.y - uy * (node + 6);
      const col = '#FFC53D';
      painter.line(c, sx, sy, ex, ey, 2.4, col, 0.85);
      const path = Skia.PathBuilder.Make(); const hs = 9;
      path.moveTo(ex, ey); path.lineTo(ex - ux * hs - uy * hs * 0.55, ey - uy * hs + ux * hs * 0.55); path.lineTo(ex - ux * hs + uy * hs * 0.55, ey - uy * hs - ux * hs * 0.55); path.close();
      c.drawPath(path.build(), painter.fillPaint(col, 0.95));
    }
    for (const ch of choicesFor(variant)) { const q = pos[ch]; painter.circle(c, q.x, q.y, node, '#2A2140'); painter.ring(c, q.x, q.y, node, 2.5, '#0A0710'); }
  }, Skia.XYWHRect(0, 0, size, size)), [variant, pos, node, painter, size]);
  const icon = Math.round(node * 2.2);
  return (
    <View style={{ width: size, height: size, alignSelf: 'center' }} testID="rps-chart" accessibilityLabel={`Rules chart. ${chartPairs(variant).map(b => `${CHOICE_LABEL[b.winner]} ${b.verb} ${CHOICE_LABEL[b.loser]}`).join('. ')}`} accessible>
      <Canvas style={StyleSheet.absoluteFill}><Picture picture={picture} /></Canvas>
      {choicesFor(variant).map((ch: Choice) => (
        <View key={ch} style={{ position: 'absolute', left: pos[ch].x - icon / 2, top: pos[ch].y - icon / 2 + 3 }}>
          <HandIcon set={set} pose={ch} team={0} size={icon} />
        </View>
      ))}
      {choicesFor(variant).map((ch: Choice) => (
        <Text key={`t${ch}`} style={[styles.label, { left: pos[ch].x - 40, top: pos[ch].y + node + 1 }]}>{CHOICE_LABEL[ch]}</Text>
      ))}
    </View>
  );
}

export function VerbList({ variant }: { variant: Variant }) {
  return (
    <View testID="rps-verbs" style={{ gap: 2 }}>
      {chartPairs(variant).map(b => (
        <Text key={`${b.winner}${b.loser}`} style={styles.verb}>{CHOICE_LABEL[b.winner]} {b.verb} {CHOICE_LABEL[b.loser]}</Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { position: 'absolute', width: 80, textAlign: 'center', color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  verb: { color: '#BDB1D6', fontSize: 13, fontWeight: '700' },
});
