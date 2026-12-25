import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { PerformanceSnapshot } from '../performance/PerformanceMonitor';
import { gameColors as colors, typography } from '../../../theme';

/** Compact developer HUD. Fed by a low-rate poll, never by the render loop. */
export const GameDebugOverlay = React.memo(function GameDebugOverlay({ snapshot, quality, extra }: { snapshot: PerformanceSnapshot | null; quality: string; extra?: string }) {
  if (!snapshot) return null;
  const s = snapshot;
  return (
    <View style={styles.box} pointerEvents="none">
      <Text style={styles.big}>{s.fps.toFixed(0)} FPS</Text>
      <Text style={styles.line}>{s.frameMs.toFixed(1)} ms (worst {s.worstFrameMs.toFixed(0)})  slow {s.slowFrames}</Text>
      <Text style={styles.line}>steps {s.steps}  bodies {s.bodies}  checks {s.collisionChecks}</Text>
      <Text style={styles.line}>particles {s.particles}  pointers {s.pointers}  q:{quality}</Text>
      {extra ? <Text style={styles.line}>{extra}</Text> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  box: { position: 'absolute', left: 8, top: 8, backgroundColor: 'rgba(11,11,18,0.78)', borderRadius: 10, padding: 8, borderWidth: 2, borderColor: colors.ink },
  big: { ...typography.heading, fontSize: 18, color: colors.success },
  line: { ...typography.caption, fontSize: 11, color: colors.text, letterSpacing: 0.2 },
});
