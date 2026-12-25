import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Logo } from '../../components/common/Logo';
import { colors, typography } from '../../theme';
import type { RootScreenProps } from '../../navigation/types';

export const SPLASH_DURATION_MS = 1900;

type Symbol = { shape: 'circle' | 'square' | 'diamond'; color: string; x: number; y: number; delay: number };
const SYMBOLS: Symbol[] = [
  { shape: 'circle', color: colors.playerOne, x: 0.12, y: 0.18, delay: 0 },
  { shape: 'square', color: colors.playerTwo, x: 0.8, y: 0.14, delay: 150 },
  { shape: 'diamond', color: colors.accent, x: 0.18, y: 0.76, delay: 300 },
  { shape: 'circle', color: colors.success, x: 0.78, y: 0.72, delay: 450 },
  { shape: 'square', color: colors.accent, x: 0.5, y: 0.08, delay: 600 },
  { shape: 'diamond', color: colors.playerTwo, x: 0.88, y: 0.45, delay: 200 },
  { shape: 'circle', color: colors.playerOne, x: 0.06, y: 0.47, delay: 500 },
];

function FloatingSymbol({ shape, color, x, y, delay }: Symbol) {
  const appear = useSharedValue(0);
  const float = useSharedValue(0);
  useEffect(() => {
    appear.value = withDelay(delay, withTiming(1, { duration: 500 }));
    float.value = withDelay(
      delay,
      withRepeat(withSequence(withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 1400, easing: Easing.inOut(Easing.quad) })), -1),
    );
  }, [appear, float, delay]);
  const style = useAnimatedStyle(() => ({
    opacity: appear.value,
    transform: [{ translateY: float.value * -14 }, { rotate: `${45 * (shape === 'diamond' ? 1 : 0) + float.value * 18}deg` }],
  }));
  return (
    <Animated.View
      style={[styles.symbol, shape === 'circle' && styles.round, shape === 'diamond' && styles.diamond, { backgroundColor: color, left: `${x * 100}%`, top: `${y * 100}%` }, style]}
    />
  );
}

export function SplashScreen({ navigation }: RootScreenProps<'Splash'>) {
  const logoScale = useSharedValue(0.4);
  const logoOpacity = useSharedValue(0);
  const titleOpacity = useSharedValue(0);
  const titleShift = useSharedValue(16);

  useEffect(() => {
    logoOpacity.value = withTiming(1, { duration: 400 });
    logoScale.value = withSpring(1, { damping: 16, stiffness: 160 });
    titleOpacity.value = withDelay(450, withTiming(1, { duration: 500 }));
    titleShift.value = withDelay(450, withTiming(0, { duration: 500, easing: Easing.out(Easing.cubic) }));
    const timer = setTimeout(() => navigation.replace('Main'), SPLASH_DURATION_MS);
    return () => clearTimeout(timer);
  }, [navigation, logoOpacity, logoScale, titleOpacity, titleShift]);

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));
  const titleStyle = useAnimatedStyle(() => ({
    opacity: titleOpacity.value,
    transform: [{ translateY: titleShift.value }],
  }));

  return (
    <View style={styles.root} testID="splash-screen">
      {SYMBOLS.map((s, i) => (
        <FloatingSymbol key={i} {...s} />
      ))}
      <Animated.View style={logoStyle}>
        <Logo size={160} />
      </Animated.View>
      <Animated.View style={[styles.titleWrap, titleStyle]}>
        <Text style={styles.title}>MULTIARENA</Text>
        <Text style={styles.tagline}>27 GAMES · 2 PLAYERS · 1 DEVICE</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  symbol: { position: 'absolute', width: 26, height: 26, borderRadius: 6, borderWidth: 3, borderColor: colors.ink },
  round: { borderRadius: 13 },
  diamond: { transform: [{ rotate: '45deg' }] },
  titleWrap: { alignItems: 'center', marginTop: 28 },
  title: { ...typography.display, color: colors.text, textShadowColor: colors.ink, textShadowOffset: { width: 0, height: 4 }, textShadowRadius: 0 },
  tagline: { ...typography.caption, color: colors.accent, marginTop: 8 },
});
