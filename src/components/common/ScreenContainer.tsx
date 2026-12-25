import React from 'react';
import { ScrollView, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLayout } from '../../hooks/useLayout';
import { useMotionEnabled } from '../../hooks/useMotion';
import { colors, spacing } from '../../theme';

type Props = {
  children: React.ReactNode;
  scroll?: boolean;
  /** Safe-area edges to pad. Tab screens pass `['top']` because the tab bar handles the bottom. */
  edges?: ReadonlyArray<'top' | 'bottom'>;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  bottomInset?: number;
};

/** Safe-area aware screen shell: centers content on tablets and plays a light entrance animation. */
export function ScreenContainer({ children, scroll = false, edges = ['top', 'bottom'], style, testID, bottomInset = 0 }: Props) {
  const insets = useSafeAreaInsets();
  const { isTablet, contentWidth } = useLayout();
  const motion = useMotionEnabled();
  const pad = isTablet ? spacing.xl : spacing.lg;
  const inner: ViewStyle = {
    width: '100%', maxWidth: contentWidth, alignSelf: 'center', paddingHorizontal: pad,
    paddingTop: edges.includes('top') ? insets.top + spacing.md : spacing.md,
    paddingBottom: (edges.includes('bottom') ? insets.bottom : 0) + spacing.xl + bottomInset,
  };
  const entering = motion ? FadeInDown.duration(260) : undefined;
  if (scroll) {
    return (
      <ScrollView testID={testID} style={styles.root} contentContainerStyle={[inner, style]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Animated.View entering={entering}>{children}</Animated.View>
      </ScrollView>
    );
  }
  return (
    <View testID={testID} style={styles.root}>
      <Animated.View entering={entering} style={[styles.fill, inner, style]}>{children}</Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  fill: { flex: 1 },
});
