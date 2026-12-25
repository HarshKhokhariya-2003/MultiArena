import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useGameInput } from '../hooks/useGameInput';
import type { InputManager } from '../input/InputManager';

/**
 * Full-area multi-touch capture. Children render underneath with touches disabled, so every finger is delivered
 * with its own identifier and coordinates relative to this surface.
 */
export const TouchSurface = React.memo(function TouchSurface({ input, children, style, testID }: { input: InputManager | null; children?: React.ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const h = useGameInput(input);
  return (
    <View style={[styles.fill, style]} testID={testID} {...h}>
      <View style={styles.fill} pointerEvents="none">{children}</View>
    </View>
  );
});

const styles = StyleSheet.create({ fill: { flex: 1 } });
