import React, { useEffect, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Canvas, Picture, Skia, createPicture } from '@shopify/react-native-skia';
import { Painter } from '../rendering/Painter';
import { Gfx } from '../rendering/premium/Gfx';
import type { PieceDraw } from './PremiumBoardView';

export const UI = { bg: '#171221', card: '#2A2140', card2: '#372B55', text: '#FFFFFF', muted: '#BDB1D6', accent: '#FFC53D', ink: '#0A0710', good: '#36C46F', bad: '#EF5148' };

export function IconButton({ label, glyph, onPress, disabled, testID, active }: { label: string; glyph: string; onPress: () => void; disabled?: boolean; testID: string; active?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} onPress={disabled ? undefined : onPress}
      style={({ pressed }) => [styles.iconBtn, active && styles.iconBtnActive, disabled && styles.off, pressed && !disabled && styles.down]} hitSlop={6}>
      <Text style={[styles.glyph, active && { color: UI.ink }]}>{glyph}</Text>
      <Text style={[styles.iconLabel, active && { color: UI.ink }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export function Pill({ label, onPress, primary, testID, disabled }: { label: string; onPress: () => void; primary?: boolean; testID: string; disabled?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={disabled ? undefined : onPress} accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [styles.pill, primary && styles.pillPrimary, disabled && styles.off, pressed && styles.down]}>
      <Text style={[styles.pillText, primary && { color: UI.ink }]}>{label}</Text>
    </Pressable>
  );
}

export function Sheet({ title, children, testID }: { title: string; children: React.ReactNode; testID: string }) {
  return (
    <View style={styles.sheetWrap} testID={testID} accessibilityViewIsModal>
      <View style={styles.sheet}>
        <Text style={styles.sheetTitle} accessibilityRole="header">{title}</Text>
        {children}
      </View>
    </View>
  );
}

/** A row of tiny pieces (captured material), drawn once into a Skia picture. */
export function PieceRow({ items, size, testID }: { items: ReadonlyArray<{ key: string; draw: PieceDraw }>; size: number; testID?: string }) {
  const painter = useMemo(() => new Painter(), []);
  const gfx = useMemo(() => new Gfx(), []);
  useEffect(() => () => { painter.dispose(); gfx.dispose(); }, [painter, gfx]);
  const step = size * 0.5;
  const width = Math.max(1, items.length ? step * (items.length - 1) + size : 1);
  const picture = useMemo(() => createPicture(c => {
    items.forEach((it, i) => it.draw(c, painter, gfx, size * 0.5 + i * step, size * 0.95, size, 1, 0));
  }, Skia.XYWHRect(0, 0, width, size)), [items, size, step, width, painter, gfx]);
  return (
    <View style={{ height: size, width }} testID={testID} accessibilityElementsHidden importantForAccessibility="no">
      <Canvas style={{ width, height: size }}><Picture picture={picture} /></Canvas>
    </View>
  );
}

export function MoveList({ rows, current, testID }: { rows: ReadonlyArray<{ no: number; a: string; b?: string }>; current: number; testID: string }) {
  return (
    <ScrollView style={styles.moveList} testID={testID} contentContainerStyle={{ paddingVertical: 4 }}>
      {rows.length === 0 ? <Text style={styles.muted}>No moves yet.</Text> : rows.map((r, i) => (
        <View key={r.no} style={styles.moveRow}>
          <Text style={styles.moveNo}>{r.no}.</Text>
          <Text style={[styles.moveText, current === i * 2 + 1 && styles.moveCur]}>{r.a}</Text>
          <Text style={[styles.moveText, current === i * 2 + 2 && styles.moveCur]}>{r.b ?? ''}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

export const formatClock = (ms: number): string => {
  if (!Number.isFinite(ms)) return '∞';
  const total = Math.max(0, Math.ceil(ms / 1000));
  if (ms < 10000 && ms > 0) return `0:${(ms / 1000).toFixed(1).padStart(4, '0')}`;
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

const styles = StyleSheet.create({
  iconBtn: { minWidth: 58, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 14, backgroundColor: UI.card, alignItems: 'center', borderWidth: 2, borderColor: UI.ink, minHeight: 48, justifyContent: 'center' },
  iconBtnActive: { backgroundColor: UI.accent },
  glyph: { color: UI.text, fontSize: 18, fontWeight: '800' },
  iconLabel: { color: UI.muted, fontSize: 10, fontWeight: '700', marginTop: 1 },
  off: { opacity: 0.38 },
  down: { transform: [{ scale: 0.96 }] },
  pill: { minHeight: 48, paddingHorizontal: 18, borderRadius: 16, backgroundColor: UI.card2, borderWidth: 2, borderColor: UI.ink, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', marginTop: 10 },
  pillPrimary: { backgroundColor: UI.accent },
  pillText: { color: UI.text, fontSize: 16, fontWeight: '800' },
  sheetWrap: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(8,5,16,0.72)', alignItems: 'center', justifyContent: 'center', padding: 24, zIndex: 30 },
  sheet: { width: '100%', maxWidth: 420, backgroundColor: UI.card, borderRadius: 22, padding: 20, borderWidth: 3, borderColor: UI.ink },
  sheetTitle: { color: UI.text, fontSize: 24, fontWeight: '900', marginBottom: 6 },
  moveList: { maxHeight: 220 },
  moveRow: { flexDirection: 'row', paddingVertical: 3 },
  moveNo: { color: UI.muted, width: 34, fontSize: 14, fontWeight: '700' },
  moveText: { color: UI.text, width: 84, fontSize: 15, fontWeight: '700', paddingHorizontal: 4, borderRadius: 6 },
  moveCur: { backgroundColor: UI.accent, color: UI.ink },
  muted: { color: UI.muted, fontSize: 14 },
});
