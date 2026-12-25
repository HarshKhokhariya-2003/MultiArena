import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { gameColors as colors, hudType } from '../../../theme';

const GO_MS = 650;

type Props = { value: number | null; round: number; resuming?: boolean; showRound?: boolean };

/** Each number lands with a quick scale-down and a ring that closes in on it. */
const Pop = React.memo(function Pop({ children, size }: { children: string; size: number }) {
  const k = useSharedValue(0);
  useEffect(() => { k.value = withSpring(1, { damping: 11, stiffness: 240 }); }, [k]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, k.value * 2.2), transform: [{ scale: 1.7 - 0.7 * k.value }] }));
  const ring = useAnimatedStyle(() => ({ opacity: 0.9 - 0.5 * k.value, transform: [{ scale: 1.5 - 0.5 * k.value }] }));
  return (
    <View style={styles.pop}>
      <Animated.View style={[styles.ring, ring]} />
      <Animated.Text style={[styles.number, { fontSize: size, lineHeight: size * 1.05 }, style]}>{children}</Animated.Text>
    </View>
  );
});

/** Ready / 3 / 2 / 1 centred over the arena, then a short "GO!" once play starts. The session owns the timing. */
export const CountdownOverlay = React.memo(function CountdownOverlay({ value, round, resuming, showRound }: Props) {
  if (value === null) return null;
  const label = resuming ? 'Get ready' : showRound ? `Round ${round}` : 'Ready';
  return (
    <View style={styles.wrap} pointerEvents="none" accessibilityLiveRegion="polite" accessible accessibilityLabel={`Starting in ${value}`}>
      <Text style={styles.label}>{label}</Text>
      <Pop key={value} size={104}>{String(value)}</Pop>
    </View>
  );
});

/** Brief "GO!" flash shown when a countdown ends and play begins. Renders nothing otherwise. */
export function GoFlash({ counting, playing }: { counting: boolean; playing: boolean }) {
  const [show, setShow] = useState(false);
  const was = useRef(counting);
  const k = useSharedValue(0);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (was.current && !counting && playing) {
      setShow(true);
      k.value = 0;
      k.value = withSequence(withSpring(1, { damping: 9, stiffness: 260 }), withTiming(0.0, { duration: GO_MS - 250, easing: Easing.in(Easing.quad) }));
      timer = setTimeout(() => setShow(false), GO_MS);
    }
    was.current = counting;
    return () => { if (timer) clearTimeout(timer); };
  }, [counting, playing, k]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, k.value * 3), transform: [{ scale: 0.6 + 0.6 * Math.min(1, k.value) }] }));
  if (!show) return null;
  return (
    <View style={styles.wrap} pointerEvents="none" testID="go-flash" accessibilityLabel="Go">
      <Animated.Text style={[styles.go, style]}>GO!</Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(8,12,24,0.28)' },
  label: { ...hudType.label, fontSize: 18, color: colors.accent, textTransform: 'uppercase', letterSpacing: 4, marginBottom: 6 },
  pop: { width: 190, height: 190, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 170, height: 170, borderRadius: 85, borderWidth: 6, borderColor: colors.accent },
  number: { ...hudType.score, color: '#FFFFFF', textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: { width: 0, height: 4 }, textShadowRadius: 10 },
  go: { ...hudType.score, fontSize: 110, lineHeight: 118, color: colors.accent, letterSpacing: 4, textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: { width: 0, height: 4 }, textShadowRadius: 10 },
});
