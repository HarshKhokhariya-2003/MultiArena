import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import type { Difficulty } from '../../games/registry/gameTypes';
import { useMotionEnabled } from '../../hooks/useMotion';
import { colors, radius, spacing, typography } from '../../theme';
import { AnimatedPressable } from '../common/AnimatedPressable';

const LABELS: Record<Difficulty, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
type Props = { value: Difficulty; options: readonly Difficulty[]; onChange: (d: Difficulty) => void };

/** Segmented control whose highlight slides on the UI thread. */
export const DifficultySelector = React.memo(function DifficultySelector({ value, options, onChange }: Props) {
  const [segW, setSegW] = useState(0);
  const x = useSharedValue(0);
  const motion = useMotionEnabled();
  const index = Math.max(0, options.indexOf(value));

  useEffect(() => {
    x.value = motion ? withSpring(index * segW, { damping: 18, stiffness: 220 }) : index * segW;
  }, [index, segW, motion, x]);

  const slider = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const onLayout = (e: LayoutChangeEvent) => setSegW((e.nativeEvent.layout.width - 8) / options.length);

  return (
    <View style={styles.track} onLayout={onLayout} accessibilityRole="radiogroup">
      <Animated.View style={[styles.slider, { width: segW }, slider]} />
      {options.map(o => (
        <AnimatedPressable
          key={o}
          testID={`difficulty-${o}`}
          onPress={() => onChange(o)}
          accessibilityRole="radio"
          accessibilityLabel={`${LABELS[o]} difficulty`}
          accessibilityState={{ selected: o === value }}
          scaleTo={0.98}
          style={styles.seg}>
          <Text style={[styles.text, o === value && styles.textOn]}>{LABELS[o]}</Text>
        </AnimatedPressable>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  track: { flexDirection: 'row', backgroundColor: colors.backgroundDeep, borderRadius: radius.md, padding: 4, borderWidth: 3, borderColor: colors.ink },
  slider: { position: 'absolute', left: 4, top: 4, bottom: 4, borderRadius: radius.sm, backgroundColor: colors.accent, borderWidth: 2.5, borderColor: colors.ink },
  seg: { flex: 1, height: 42, alignItems: 'center', justifyContent: 'center' },
  text: { ...typography.caption, fontSize: 15, color: colors.textMuted, textTransform: 'uppercase', paddingHorizontal: spacing.xs },
  textOn: { color: colors.ink },
});
