import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { gameColors as colors, typography } from '../../../theme';

export const GameLoadingOverlay = React.memo(function GameLoadingOverlay({ message = 'Loading game' }: { message?: string }) {
  return (
    <View style={styles.wrap} accessible accessibilityLabel={message} testID="game-loading">
      <ActivityIndicator size="large" color={colors.accent} />
      <Text style={styles.text}>{message}</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background, gap: 12 },
  text: { ...typography.heading, color: colors.textMuted },
});
