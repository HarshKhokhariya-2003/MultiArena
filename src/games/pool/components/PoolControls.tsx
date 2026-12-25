import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { UI } from '../../shared/premiumBoard/MatchUi';

/** Pull-back-and-release power control. Drag right to draw the cue back, release to shoot, drag back to the start to cancel. */
export function PowerControl({ value, enabled, onChange, onRelease, testID }: { value: number; enabled: boolean; onChange: (v: number) => void; onRelease: (v: number) => void; testID: string }) {
  const width = useRef(1);
  const startX = useRef(0);
  const latest = useRef(0);
  const [active, setActive] = useState(false);
  const span = () => Math.max(60, width.current * 0.82);
  const pct = Math.round(value * 100);
  const color = value < 0.4 ? '#4FD98A' : value < 0.75 ? '#FFC53D' : '#FF5A4D';
  return (
    <View style={[styles.powerWrap, !enabled && styles.off]} testID={testID}
      onLayout={(e: LayoutChangeEvent) => { width.current = e.nativeEvent.layout.width; }}
      onStartShouldSetResponder={() => enabled} onMoveShouldSetResponder={() => enabled} onResponderTerminationRequest={() => false}
      onResponderGrant={(e: GestureResponderEvent) => { startX.current = e.nativeEvent.locationX; latest.current = 0; setActive(true); onChange(0); }}
      onResponderMove={(e: GestureResponderEvent) => { const v = Math.max(0, Math.min(1, (e.nativeEvent.locationX - startX.current) / span())); latest.current = v; onChange(v); }}
      onResponderRelease={() => { setActive(false); const v = latest.current; latest.current = 0; onRelease(v); }}
      onResponderTerminate={() => { setActive(false); latest.current = 0; onChange(0); }}
      accessibilityRole="adjustable" accessibilityLabel="Shot power. Drag to the right and release to shoot" accessibilityValue={{ text: `${pct} percent` }}>
      <View style={styles.powerTrack}>
        <View style={[styles.powerFill, { width: `${Math.max(0, value) * 100}%`, backgroundColor: color }]} />
        {[0.25, 0.5, 0.75].map(t => <View key={t} style={[styles.tick, { left: `${t * 100}%` }]} />)}
      </View>
      <Text style={styles.powerText}>{active ? (value < 0.04 ? 'Slide right to pull back' : `Power ${pct}% · release to shoot`) : 'Drag right to pull back, release to shoot'}</Text>
    </View>
  );
}

/** The cue ball face: where on it the cue tip strikes. Centre = plain shot; up = follow; down = draw; sides = english. */
export function SpinSelector({ x, y, onChange, size = 82, testID }: { x: number; y: number; onChange: (x: number, y: number) => void; size?: number; testID: string }) {
  const last = useRef(0);
  const set = (e: GestureResponderEvent) => {
    const r = size / 2;
    let sx = (e.nativeEvent.locationX - r) / r; let sy = -(e.nativeEvent.locationY - r) / r;
    const m = Math.hypot(sx, sy);
    if (m > 0.92) { sx = (sx / m) * 0.92; sy = (sy / m) * 0.92; }
    if (Math.hypot(sx, sy) < 0.09) { sx = 0; sy = 0; }
    onChange(sx, sy);
  };
  const label = x === 0 && y === 0 ? 'Centre' : `${y > 0.15 ? 'Follow ' : y < -0.15 ? 'Draw ' : ''}${x > 0.15 ? 'right' : x < -0.15 ? 'left' : ''}`.trim();
  return (
    <View style={{ alignItems: 'center' }}>
      <View testID={testID} style={[styles.spin, { width: size, height: size, borderRadius: size / 2 }]}
        onStartShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
        onResponderGrant={e => { const now = Date.now(); if (now - last.current < 320) onChange(0, 0); else set(e); last.current = now; }}
        onResponderMove={set}
        accessibilityRole="adjustable" accessibilityLabel={`Cue ball contact point: ${label}. Double tap to centre`}>
        <View style={styles.spinH} /><View style={styles.spinV} />
        <View style={[styles.spinRing, { width: size * 0.5, height: size * 0.5, borderRadius: size * 0.25 }]} />
        <View style={[styles.spinDot, { left: size / 2 + x * (size / 2) - 7, top: size / 2 - y * (size / 2) - 7 }]} />
      </View>
      <Text style={styles.spinLabel} numberOfLines={1}>{label}</Text>
    </View>
  );
}

export function ChipButton({ label, glyph, onPress, active, disabled, testID }: { label: string; glyph: string; onPress: () => void; active?: boolean; disabled?: boolean; testID: string }) {
  return (
    <Pressable testID={testID} onPress={disabled ? undefined : onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!active, disabled: !!disabled }} hitSlop={4}
      style={({ pressed }) => [styles.chip, active && styles.chipOn, disabled && styles.off, pressed && { transform: [{ scale: 0.95 }] }]}>
      <Text style={[styles.chipGlyph, active && { color: UI.ink }]}>{glyph}</Text>
      <Text style={[styles.chipLabel, active && { color: UI.ink }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

/** Fine angle adjustment: nudge the aim by a tenth of a degree. Press and hold to repeat. */
export function NudgeButton({ dir, onNudge, disabled, testID }: { dir: -1 | 1; onNudge: (d: number) => void; disabled?: boolean; testID: string }) {
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stop = () => { if (timer.current) { clearInterval(timer.current); timer.current = null; } };
  const start = () => { if (disabled) return; onNudge(dir); stop(); let n = 0; timer.current = setInterval(() => { n++; onNudge(dir * (n > 12 ? 3 : 1)); }, 70); };
  React.useEffect(() => stop, []);
  return (
    <Pressable testID={testID} onPressIn={start} onPressOut={stop} accessibilityRole="button" accessibilityLabel={dir < 0 ? 'Rotate aim left a little' : 'Rotate aim right a little'} accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [styles.nudge, disabled && styles.off, pressed && { transform: [{ scale: 0.95 }] }]} hitSlop={4}>
      <Text style={styles.nudgeText}>{dir < 0 ? '◀' : '▶'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  off: { opacity: 0.4 },
  powerWrap: { flex: 1, height: 64, justifyContent: 'center', paddingHorizontal: 8 },
  powerTrack: { height: 30, borderRadius: 15, backgroundColor: '#120C20', borderWidth: 2.5, borderColor: UI.ink, overflow: 'hidden', justifyContent: 'center' },
  powerFill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  tick: { position: 'absolute', top: 6, bottom: 6, width: 2, backgroundColor: 'rgba(255,255,255,0.28)' },
  powerText: { color: UI.muted, fontSize: 11, fontWeight: '700', textAlign: 'center', marginTop: 4 },
  spin: { backgroundColor: '#F5F1E4', borderWidth: 3, borderColor: UI.ink, overflow: 'hidden' },
  spinH: { position: 'absolute', left: 0, right: 0, top: '50%', height: 1.5, backgroundColor: 'rgba(40,40,60,0.35)' },
  spinV: { position: 'absolute', top: 0, bottom: 0, left: '50%', width: 1.5, backgroundColor: 'rgba(40,40,60,0.35)' },
  spinRing: { position: 'absolute', left: '25%', top: '25%', borderWidth: 1.5, borderColor: 'rgba(40,40,60,0.35)' },
  spinDot: { position: 'absolute', width: 14, height: 14, borderRadius: 7, backgroundColor: '#D8302B', borderWidth: 2, borderColor: UI.ink },
  spinLabel: { color: UI.muted, fontSize: 10, fontWeight: '700', marginTop: 2, maxWidth: 90 },
  chip: { minWidth: 50, minHeight: 44, paddingHorizontal: 7, borderRadius: 12, backgroundColor: UI.card, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: UI.ink },
  chipOn: { backgroundColor: UI.accent },
  chipGlyph: { color: UI.text, fontSize: 16, fontWeight: '900' },
  chipLabel: { color: UI.muted, fontSize: 9, fontWeight: '800' },
  nudge: { width: 46, minHeight: 44, borderRadius: 12, backgroundColor: UI.card2, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: UI.ink },
  nudgeText: { color: UI.text, fontSize: 16, fontWeight: '900' },
});
