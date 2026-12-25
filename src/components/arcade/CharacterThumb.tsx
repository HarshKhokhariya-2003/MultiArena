import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { GameRoster } from '../../games/shared/characters/Roster';
import { BoardStyleThumb, isBoardKind } from './BoardStyleThumb';

type Props = { kind: GameRoster['kind']; primary: string; secondary: string; size: number; id: string };

/** Silhouette parameters for the ten cars (fractions of the thumbnail): body width and length, cabin shift, spoiler, stripe. */
const CAR_SHAPE: Record<string, { w: number; l: number; cabin: number; spoiler: boolean; stripe: boolean; nose: number }> = {
  rookie: { w: 0.4, l: 0.66, cabin: 0, spoiler: false, stripe: false, nose: 0.8 },
  roadster: { w: 0.42, l: 0.72, cabin: 0.06, spoiler: false, stripe: true, nose: 0.7 },
  rally: { w: 0.44, l: 0.68, cabin: -0.02, spoiler: true, stripe: false, nose: 0.85 },
  turbo: { w: 0.43, l: 0.76, cabin: 0.04, spoiler: true, stripe: true, nose: 0.62 },
  muscle: { w: 0.48, l: 0.8, cabin: 0.1, spoiler: false, stripe: true, nose: 0.9 },
  drift: { w: 0.42, l: 0.74, cabin: 0.02, spoiler: true, stripe: false, nose: 0.66 },
  falcon: { w: 0.38, l: 0.84, cabin: 0.08, spoiler: true, stripe: false, nose: 0.4 },
  vortex: { w: 0.4, l: 0.86, cabin: 0.1, spoiler: true, stripe: true, nose: 0.36 },
  thunder: { w: 0.46, l: 0.78, cabin: 0, spoiler: true, stripe: true, nose: 0.74 },
  apex: { w: 0.4, l: 0.88, cabin: 0.12, spoiler: true, stripe: false, nose: 0.32 },
};

const BLADES: Record<string, number> = { striker: 3, guardian: 6, cyclone: 5, titan: 4, phantom: 3, balance: 4 };

/** Original, drawn-from-views thumbnails: a top-down spinner, wrestler or duellist in the character's colours. */
export const CharacterThumb = React.memo(function CharacterThumb({ kind, primary, secondary, size, id }: Props) {
  const c = size / 2;
  if (isBoardKind(kind)) return <BoardStyleThumb kind={kind} id={id} primary={primary} secondary={secondary} size={size} />;
  if (kind === 'spinner') {
    const n = BLADES[id] ?? 4;
    return (
      <View style={[styles.base, { width: size, height: size, borderRadius: c, backgroundColor: '#2A2F3A' }]}>
        {Array.from({ length: n }, (_, i) => (
          <View key={i} style={[styles.abs, { width: size * 0.2, height: size * 0.9, left: c - size * 0.1, top: size * 0.05, borderRadius: size * 0.1, backgroundColor: primary, transform: [{ rotate: `${(i * 180) / n}deg` }] }]} />
        ))}
        <View style={[styles.abs, { width: size * 0.5, height: size * 0.5, borderRadius: size * 0.25, left: size * 0.25, top: size * 0.25, backgroundColor: '#0B0B12' }]} />
        <View style={[styles.abs, { width: size * 0.3, height: size * 0.3, borderRadius: size * 0.15, left: size * 0.35, top: size * 0.35, backgroundColor: secondary }]} />
      </View>
    );
  }
  if (kind === 'snake') {
    const dots = [[0.2, 0.78], [0.34, 0.66], [0.5, 0.7], [0.62, 0.56], [0.52, 0.4], [0.4, 0.3], [0.52, 0.2]];
    return (
      <View style={[styles.base, { width: size, height: size, borderRadius: c, backgroundColor: '#1F3B2A' }]}>
        {dots.map(([x, y], i) => (
          <View key={i} style={[styles.abs, { width: size * (0.2 - i * 0.008), height: size * (0.2 - i * 0.008), borderRadius: size * 0.1, left: x * size - size * 0.1, top: y * size - size * 0.1, backgroundColor: i % 2 ? secondary : primary, borderWidth: 1.5, borderColor: 'rgba(0,0,0,0.3)' }]} />
        ))}
        <View style={[styles.abs, { width: size * 0.07, height: size * 0.07, borderRadius: size * 0.035, left: size * 0.44, top: size * 0.15, backgroundColor: '#FFFFFF' }]} />
        <View style={[styles.abs, { width: size * 0.07, height: size * 0.07, borderRadius: size * 0.035, left: size * 0.58, top: size * 0.15, backgroundColor: '#FFFFFF' }]} />
      </View>
    );
  }
  if (kind === 'car') {
    const k = CAR_SHAPE[id] ?? CAR_SHAPE.rookie;
    const bw = size * k.w;
    const bl = size * k.l;
    const left = c - bw / 2;
    const top = c - bl / 2;
    return (
      <View style={[styles.base, { width: size, height: size, borderRadius: c, backgroundColor: '#3A3F4C' }]}>
        <View style={[styles.abs, { left: c - 1, top: 0, width: 2, height: size, backgroundColor: 'rgba(255,255,255,0.18)' }]} />
        {[0.2, 0.78].map(f => [-1, 1].map(side => (
          <View key={`${f}${side}`} style={[styles.abs, { width: size * 0.1, height: size * 0.17, borderRadius: 3, backgroundColor: '#0B0B12', left: c + side * (bw / 2 + size * 0.015) - size * 0.05, top: top + bl * f - size * 0.085 }]} />
        )))}
        <View style={[styles.abs, { left, top, width: bw, height: bl, borderRadius: bw * 0.42, backgroundColor: primary }]} />
        <View style={[styles.abs, { left: left + bw * (1 - k.nose) / 2, top, width: bw * k.nose, height: bl * 0.2, borderTopLeftRadius: bw * 0.4, borderTopRightRadius: bw * 0.4, backgroundColor: 'rgba(255,255,255,0.18)' }]} />
        {k.stripe ? <View style={[styles.abs, { left: c - bw * 0.08, top, width: bw * 0.16, height: bl, backgroundColor: secondary }]} /> : null}
        <View style={[styles.abs, { left: left + bw * 0.14, top: top + bl * (0.34 + k.cabin), width: bw * 0.72, height: bl * 0.3, borderRadius: bw * 0.22, backgroundColor: '#0E1A2B' }]} />
        <View style={[styles.abs, { left: left + bw * 0.22, top: top + bl * (0.37 + k.cabin), width: bw * 0.56, height: bl * 0.09, borderRadius: 3, backgroundColor: 'rgba(160,210,255,0.55)' }]} />
        {k.spoiler ? <View style={[styles.abs, { left: left - bw * 0.06, top: top + bl * 0.9, width: bw * 1.12, height: bl * 0.07, borderRadius: 2, backgroundColor: secondary }]} /> : null}
        <View style={[styles.abs, { left: left + bw * 0.08, top: top + bl * 0.02, width: bw * 0.22, height: bl * 0.04, borderRadius: 2, backgroundColor: '#FFF3B0' }]} />
        <View style={[styles.abs, { left: left + bw * 0.7, top: top + bl * 0.02, width: bw * 0.22, height: bl * 0.04, borderRadius: 2, backgroundColor: '#FFF3B0' }]} />
      </View>
    );
  }
  if (kind === 'football') {
    const patches = [[0.5, 0.5, 0.2], [0.5, 0.18, 0.11], [0.8, 0.38, 0.11], [0.7, 0.76, 0.11], [0.3, 0.76, 0.11], [0.2, 0.38, 0.11]];
    const ball = size * 0.8;
    const o = (size - ball) / 2;
    return (
      <View style={[styles.base, { width: size, height: size, borderRadius: c, backgroundColor: '#2E8B4A' }]}>
        <View style={[styles.abs, { left: 0, top: size * 0.62, width: size, height: size * 0.38, backgroundColor: '#37A558' }]} />
        <View style={[styles.abs, { width: ball * 0.9, height: ball * 0.16, borderRadius: ball, left: o + ball * 0.05, top: o + ball * 0.9, backgroundColor: 'rgba(0,0,0,0.22)' }]} />
        <View style={[styles.abs, { width: ball, height: ball, borderRadius: ball / 2, left: o, top: o - size * 0.03, backgroundColor: primary, borderWidth: 2, borderColor: 'rgba(0,0,0,0.35)', overflow: 'hidden' }]}>
          {patches.map(([x, y, r], i) => (
            <View key={i} style={[styles.abs, { width: ball * r * 2, height: ball * r * 2, borderRadius: ball * r, left: x * ball - ball * r, top: y * ball - ball * r, backgroundColor: i === 0 ? secondary : id === 'crimson' || id === 'ocean' ? secondary : secondary, opacity: i === 0 ? 1 : 0.85 }]} />
          ))}
          <View style={[styles.abs, { width: ball * 0.22, height: ball * 0.22, borderRadius: ball * 0.11, left: ball * 0.2, top: ball * 0.12, backgroundColor: 'rgba(255,255,255,0.35)' }]} />
        </View>
      </View>
    );
  }
  if (kind === 'basketball') {
    const ball = size * 0.8;
    const o = (size - ball) / 2;
    const seam = Math.max(1.5, size * 0.035);
    return (
      <View style={[styles.base, { width: size, height: size, borderRadius: c, backgroundColor: '#C98B4E' }]}>
        <View style={[styles.abs, { left: 0, top: size * 0.7, width: size, height: size * 0.3, backgroundColor: '#B87A3F' }]} />
        <View style={[styles.abs, { width: ball * 0.86, height: ball * 0.14, borderRadius: ball, left: o + ball * 0.07, top: o + ball * 0.92, backgroundColor: 'rgba(0,0,0,0.25)' }]} />
        <View style={[styles.abs, { width: ball, height: ball, borderRadius: ball / 2, left: o, top: o - size * 0.03, backgroundColor: primary, borderWidth: 2, borderColor: 'rgba(0,0,0,0.35)', overflow: 'hidden' }]}>
          <View style={[styles.abs, { left: ball / 2 - seam / 2, top: 0, width: seam, height: ball, backgroundColor: secondary }]} />
          <View style={[styles.abs, { left: 0, top: ball / 2 - seam / 2, width: ball, height: seam, backgroundColor: secondary }]} />
          <View style={[styles.abs, { width: ball * 0.9, height: ball * 0.9, borderRadius: ball * 0.45, left: -ball * 0.62, top: ball * 0.05, borderWidth: seam, borderColor: secondary }]} />
          <View style={[styles.abs, { width: ball * 0.9, height: ball * 0.9, borderRadius: ball * 0.45, left: ball * 0.72, top: ball * 0.05, borderWidth: seam, borderColor: secondary }]} />
          <View style={[styles.abs, { width: ball * 0.22, height: ball * 0.22, borderRadius: ball * 0.11, left: ball * 0.2, top: ball * 0.12, backgroundColor: 'rgba(255,255,255,0.28)' }]} />
        </View>
      </View>
    );
  }
  if (kind === 'sumo') {
    return (
      <View style={[styles.base, { width: size, height: size, borderRadius: c, backgroundColor: '#C79A5E' }]}>
        <View style={[styles.abs, { width: size * 0.74, height: size * 0.74, borderRadius: size * 0.37, left: size * 0.13, top: size * 0.17, backgroundColor: primary }]} />
        <View style={[styles.abs, { width: size * 0.74, height: size * 0.22, left: size * 0.13, top: size * 0.5, backgroundColor: secondary }]} />
        <View style={[styles.abs, { width: size * 0.34, height: size * 0.34, borderRadius: size * 0.17, left: size * 0.33, top: size * 0.08, backgroundColor: primary, borderWidth: 2, borderColor: 'rgba(0,0,0,0.25)' }]} />
        <View style={[styles.abs, { width: size * 0.1, height: size * 0.1, borderRadius: size * 0.05, left: size * 0.45, top: size * 0.02, backgroundColor: '#1B1410' }]} />
      </View>
    );
  }
  return (
    <View style={[styles.base, { width: size, height: size, borderRadius: c, backgroundColor: '#3A4254' }]}>
      <View style={[styles.abs, { width: size * 0.07, height: size * 0.8, left: size * 0.62, top: size * 0.06, backgroundColor: '#E9EEF5', borderRadius: 2, transform: [{ rotate: '25deg' }] }]} />
      <View style={[styles.abs, { width: size * 0.62, height: size * 0.62, borderRadius: size * 0.31, left: size * 0.16, top: size * 0.22, backgroundColor: primary }]} />
      <View style={[styles.abs, { width: size * 0.32, height: size * 0.32, borderRadius: size * 0.16, left: size * 0.31, top: size * 0.37, backgroundColor: '#F1D2B2' }]} />
      <View style={[styles.abs, { width: size * 0.2, height: size * 0.2, borderRadius: size * 0.1, left: size * 0.37, top: size * 0.3, backgroundColor: secondary }]} />
      <View style={[styles.abs, { width: size * 0.28, height: size * 0.28, borderRadius: size * 0.14, left: size * 0.04, top: size * 0.5, backgroundColor: secondary, opacity: 0.9 }]} />
    </View>
  );
});

const styles = StyleSheet.create({
  base: { overflow: 'hidden', borderWidth: 3, borderColor: '#0B0B12' },
  abs: { position: 'absolute' },
});
