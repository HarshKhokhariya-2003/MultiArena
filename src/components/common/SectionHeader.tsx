import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, stickerText, typography } from '../../theme';
import { AnimatedPressable } from './AnimatedPressable';

type Props = { title: string; actionLabel?: string; onAction?: () => void };

export const SectionHeader = React.memo(function SectionHeader({ title, actionLabel, onAction }: Props) {
  return (
    <View style={styles.row}>
      <Text style={[styles.title, stickerText]} accessibilityRole="header">{title}</Text>
      {actionLabel && onAction ? (
        <AnimatedPressable onPress={onAction} accessibilityLabel={actionLabel} hitSlop={10}>
          <Text style={styles.action}>{actionLabel}</Text>
        </AnimatedPressable>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: spacing.xl + 4, marginBottom: spacing.md },
  title: { ...typography.title, fontSize: 24 },
  action: { ...typography.caption, fontSize: 14, color: colors.accent },
});
