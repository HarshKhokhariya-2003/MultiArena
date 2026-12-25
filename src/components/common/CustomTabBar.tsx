import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMotionEnabled } from '../../hooks/useMotion';
import { colors, radius, spacing, typography } from '../../theme';
import { AnimatedPressable } from './AnimatedPressable';
import { Icon, type IconName } from './Icon';

const TAB_META: Record<string, { label: string; icon: IconName }> = {
  Home: { label: 'Home', icon: 'home' },
  GameCollection: { label: 'Games', icon: 'grid' },
  Tournament: { label: 'Tournament', icon: 'trophy' },
  Profile: { label: 'Profile', icon: 'user' },
};

export const TAB_BAR_HEIGHT = 64;

export function CustomTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const motion = useMotionEnabled();
  const [barW, setBarW] = useState(0);
  const x = useSharedValue(0);
  const count = state.routes.length;
  const segW = barW / count;

  useEffect(() => {
    const target = state.index * segW;
    x.value = motion ? withSpring(target, { damping: 18, stiffness: 240 }) : target;
  }, [state.index, segW, motion, x]);

  const indicator = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const onLayout = (e: LayoutChangeEvent) => setBarW(e.nativeEvent.layout.width);

  return (
    <View style={[styles.wrap, { paddingBottom: insets.bottom }]}>
      <View style={styles.bar} onLayout={onLayout} accessibilityRole="tablist">
        <Animated.View style={[styles.indicatorBox, { width: segW }, indicator]} pointerEvents="none">
          <View style={styles.indicator} />
        </Animated.View>
        {state.routes.map((route, i) => {
          const focused = state.index === i;
          const meta = TAB_META[route.name] ?? { label: route.name, icon: 'home' as IconName };
          return (
            <AnimatedPressable
              key={route.key}
              testID={`tab-${route.name}`}
              accessibilityRole="tab"
              accessibilityLabel={meta.label}
              accessibilityState={{ selected: focused }}
              scaleTo={0.92}
              style={styles.tab}
              onPress={() => {
                const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
              }}>
              <Icon name={meta.icon} size={24} color={focused ? colors.accent : colors.textMuted} />
              <Text style={[styles.label, focused && styles.labelOn]}>{meta.label}</Text>
            </AnimatedPressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.backgroundDeep, borderTopWidth: 1, borderTopColor: colors.border },
  bar: { flexDirection: 'row', height: TAB_BAR_HEIGHT, width: '100%', maxWidth: 700, alignSelf: 'center' },
  tab: { flex: 1, height: TAB_BAR_HEIGHT, alignItems: 'center', justifyContent: 'center', gap: 3 },
  label: { ...typography.caption, fontSize: 10, letterSpacing: 0.8, color: colors.textMuted, textTransform: 'uppercase' },
  labelOn: { color: colors.accent },
  indicatorBox: { position: 'absolute', top: 0, left: 0, alignItems: 'center' },
  indicator: { width: 36, height: 4, borderBottomLeftRadius: radius.sm, borderBottomRightRadius: radius.sm, backgroundColor: colors.accent, marginHorizontal: spacing.xs },
});
