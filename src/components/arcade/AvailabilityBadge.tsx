import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { GameAvailability } from '../../games/registry/gameTypes';
import { colors, radius, spacing, typography } from '../../theme';

export const AvailabilityBadge = React.memo(function AvailabilityBadge({ availability }: { availability: GameAvailability }) {
  const ready = availability === 'available';
  return (
    <View style={[styles.pill, { backgroundColor: ready ? colors.success : colors.ink }]} accessible accessibilityLabel={ready ? 'Playable' : 'In development'}>
      <Text style={[styles.text, { color: ready ? colors.ink : colors.accent }]}>{ready ? 'Ready' : 'Soon'}</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  pill: { paddingHorizontal: spacing.md, height: 24, borderRadius: radius.pill, justifyContent: 'center', borderWidth: 2, borderColor: colors.ink },
  text: { ...typography.caption, fontSize: 11, letterSpacing: 0.8, textTransform: 'uppercase' },
});
