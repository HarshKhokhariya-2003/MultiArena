import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useMotionEnabled } from '../../hooks/useMotion';
import { colors, radius, spacing, typography } from '../../theme';
import { AnimatedPressable } from '../common/AnimatedPressable';

type Props = { label: string; selected: boolean; onPress: () => void; testID?: string };

/** Selection cross-fades background, border and text color on the UI thread. */
export const CategoryChip = React.memo(function CategoryChip({ label, selected, onPress, testID }: Props) {
  const progress = useSharedValue(selected ? 1 : 0);
  const motion = useMotionEnabled();
  useEffect(() => {
    progress.value = motion ? withTiming(selected ? 1 : 0, { duration: 180 }) : selected ? 1 : 0;
  }, [selected, motion, progress]);

  const box = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [colors.cardRaised, colors.accent]),
    
  }));
  const text = useAnimatedStyle(() => ({ color: interpolateColor(progress.value, [0, 1], [colors.text, colors.ink]) }));

  return (
    <AnimatedPressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected }}>
      <Animated.View style={[styles.chip, box]}>
        <Animated.Text style={[styles.text, text]}>{label}</Animated.Text>
      </Animated.View>
    </AnimatedPressable>
  );
});

const styles = StyleSheet.create({
  chip: { height: 40, paddingHorizontal: spacing.lg, borderRadius: radius.pill, borderWidth: 3, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  text: { ...typography.caption, fontSize: 14, letterSpacing: 0.6, textTransform: 'uppercase' },
});
