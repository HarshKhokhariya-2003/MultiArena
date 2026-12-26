import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Canvas, Picture, Skia, createPicture, type SkPicture } from '@shopify/react-native-skia';
import { Painter } from '../../shared/rendering/Painter';
import { Gfx } from '../../shared/rendering/premium/Gfx';
import type { HandSet } from '../RPSSupport';
import { POSES, drawHand, type PoseName } from './HandArt';

const painter = new Painter();
const gfx = new Gfx();
const cache = new Map<string, SkPicture>();

/** A small static render of one pose in one collection: used on the choice buttons, the rules chart and the result list. */
export function handIconPicture(set: HandSet, pose: PoseName, team: 0 | 1, size: number): SkPicture {
  const key = `${set}|${pose}|${team}|${Math.round(size)}`;
  let pic = cache.get(key);
  if (!pic) {
    const sc = size / 205;
    pic = createPicture(c => drawHand(c, painter, gfx, { pose: POSES[pose], set, team, x: size / 2 + 4 * sc, y: size / 2 + 17 * sc, scale: sc, rot: 0, low: size < 44 }), Skia.XYWHRect(0, 0, size, size));
    cache.set(key, pic);
    if (cache.size > 400) { const first = cache.keys().next().value; if (first !== undefined) cache.delete(first); }
  }
  return pic;
}

export const HandIcon = React.memo(function HandIcon({ set, pose, team, size, testID }: { set: HandSet; pose: PoseName; team: 0 | 1; size: number; testID?: string }) {
  const picture = useMemo(() => handIconPicture(set, pose, team, size), [set, pose, team, size]);
  useEffect(() => undefined, []);
  return (
    <View style={{ width: size, height: size }} testID={testID} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no">
      <Canvas style={styles.fill}><Picture picture={picture} /></Canvas>
    </View>
  );
});
const styles = StyleSheet.create({ fill: { flex: 1 } });
