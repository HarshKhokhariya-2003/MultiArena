import React, { useContext } from 'react';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, sticker } from '../../theme';
import { PressContext } from './pressContext';

type Props = {
  color?: string;
  radius: number;
  children?: React.ReactNode;
  /** Layout style for the outer box (width, margins, flex). */
  style?: StyleProp<ViewStyle>;
  /** Style for the colored inner face (padding, alignment). */
  faceStyle?: StyleProp<ViewStyle>;
  /** Shrink the plate for small controls. */
  small?: boolean;
};

/**
 * The reference style in one primitive: a flat colored face, a thick ink outline and a hard offset plate behind it.
 * The plate is a plain view (no blur), so it costs nothing on low-end Android. Outer size includes the plate.
 */
export const StickerSurface = React.memo(function StickerSurface({ color = colors.card, radius, children, style, faceStyle, small }: Props) {
  const dx = small ? 2 : sticker.dx;
  const dy = small ? 3 : sticker.dy;
  const ctx = useContext(PressContext);
  const idle = useSharedValue(0);
  const pressed = ctx ?? idle;
  // Pressing pushes the face down onto its plate, like a physical sticker button.
  const sink = useAnimatedStyle(() => ({ transform: [{ translateX: pressed.value * dx }, { translateY: pressed.value * dy }] }));
  return (
    <View style={[{ paddingRight: dx, paddingBottom: dy }, style]}>
      <View style={[styles.plate, { left: dx, top: dy, borderRadius: radius }]} />
      <Animated.View style={[styles.face, small ? styles.thin : styles.thick, { backgroundColor: color, borderRadius: radius }, faceStyle, sink]}>
        {children}
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  plate: { position: 'absolute', right: 0, bottom: 0, backgroundColor: colors.plate },
  thin: { borderWidth: 2.5 },
  thick: { borderWidth: sticker.border },
  face: { borderColor: colors.ink, overflow: 'hidden' },
});
