import React, { useCallback } from 'react';
import { Pressable, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useMotionEnabled } from '../../hooks/useMotion';
import { PressContext } from './pressContext';

type Props = {
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  accessibilityLabel: string;
  accessibilityState?: { selected?: boolean; disabled?: boolean };
  accessibilityRole?: 'button' | 'tab' | 'radio' | 'switch';
  disabled?: boolean;
  scaleTo?: number;
  testID?: string;
  hitSlop?: number;
};

/** Pressable with a UI-thread spring scale. Scale feedback is skipped when motion is reduced. */
export const AnimatedPressable = React.memo(function AnimatedPressable({
  onPress, style, children, accessibilityLabel, accessibilityState, accessibilityRole = 'button',
  disabled, scaleTo = 0.985, testID, hitSlop,
}: Props) {
  const scale = useSharedValue(1);
  const pressed = useSharedValue(0);
  // Flex layout props must live on the outer Pressable, which is the actual child of the parent container.
  const flat = StyleSheet.flatten(style) as ViewStyle | undefined;
  const outer: ViewStyle | undefined = flat?.flex !== undefined ? { flex: flat.flex } : undefined;
  const motion = useMotionEnabled();
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const pressIn = useCallback(() => {
    if (motion) {
      scale.value = withSpring(scaleTo, { damping: 15, stiffness: 320 });
      pressed.value = withTiming(1, { duration: 70 });
    }
  }, [motion, scale, pressed, scaleTo]);
  const pressOut = useCallback(() => {
    if (motion) {
      scale.value = withSpring(1, { damping: 12, stiffness: 260 });
      pressed.value = withSpring(0, { damping: 9, stiffness: 300 });
    }
  }, [motion, scale, pressed]);
  return (
    <Pressable
      testID={testID}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, ...accessibilityState }}
      disabled={disabled}
      hitSlop={hitSlop}
      style={outer}
      onPress={onPress}
      onPressIn={pressIn}
      onPressOut={pressOut}>
      <PressContext.Provider value={pressed}>
        <Animated.View style={[style, animated]}>{children}</Animated.View>
      </PressContext.Provider>
    </Pressable>
  );
});
