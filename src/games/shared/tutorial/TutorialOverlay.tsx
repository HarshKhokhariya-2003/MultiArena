import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { GameSession } from '../core/GameSession';
import { useTutorialStore } from '../../../stores/useTutorialStore';
import { gameColors as colors, radius, spacing } from '../../../theme';

export type TutorialStep<E> = { text: string; hint?: string; /** Returns true when this game event completes the step. */ done: (e: E) => boolean };

type Props<E> = { id: string; session: GameSession<any, any, E, any>; steps: readonly TutorialStep<E>[]; top?: number };

/**
 * A short, skippable guide drawn over the real game. It advances from real game events (a shot was launched, a dive happened),
 * so every step is practised with the actual physics. Finishing or skipping is remembered on the device.
 */
export function TutorialOverlay<E>({ id, session, steps, top = 330 }: Props<E>) {
  const done = useTutorialStore(s => s.completed[id] === true);
  const complete = useTutorialStore(s => s.complete);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (done) return undefined;
    return session.onGameEvent((e: E) => {
      setIndex(i => {
        if (i >= steps.length) return i;
        return steps[i].done(e) ? i + 1 : i;
      });
    });
  }, [done, session, steps]);
  useEffect(() => { if (!done && index >= steps.length) complete(id); }, [done, index, steps.length, complete, id]);
  if (done || index >= steps.length) return null;
  const step = steps[index];
  return (
    <View style={[styles.wrap, { top }]} pointerEvents="box-none" testID="tutorial-overlay">
      <View style={styles.card}>
        <Text style={styles.count}>TUTORIAL · {index + 1}/{steps.length}</Text>
        <Text style={styles.text} testID="tutorial-text">{step.text}</Text>
        {step.hint ? <Text style={styles.hint}>{step.hint}</Text> : null}
        <Pressable testID="tutorial-skip" accessibilityRole="button" accessibilityLabel="Skip tutorial" onPress={() => complete(id)} hitSlop={10} style={styles.skip}>
          <Text style={styles.skipText}>Skip</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingHorizontal: spacing.md },
  card: { backgroundColor: 'rgba(11,16,32,0.9)', borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: 14, paddingRight: 64, maxWidth: 340, borderWidth: 1, borderColor: 'rgba(255,216,74,0.5)' },
  count: { color: '#FFD84A', fontSize: 10, letterSpacing: 1.4, fontWeight: '800' },
  text: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', marginTop: 3 },
  hint: { color: '#B8C3DC', fontSize: 11, marginTop: 3 },
  skip: { position: 'absolute', right: 10, top: 10, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.sm, backgroundColor: 'rgba(255,255,255,0.12)', minWidth: 44, minHeight: 32, alignItems: 'center', justifyContent: 'center' },
  skipText: { color: colors.text, fontSize: 12, fontWeight: '800' },
});
