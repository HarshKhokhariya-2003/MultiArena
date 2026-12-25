import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, stickerText, typography } from '../../theme';
import { AnimatedPressable } from './AnimatedPressable';
import { Icon } from './Icon';

type Props = { title: string; onBack?: () => void; right?: React.ReactNode };

export const AppHeader = React.memo(function AppHeader({ title, onBack, right }: Props) {
  return (
    <View style={styles.row}>
      {onBack ? (
        <AnimatedPressable testID="btn-back" onPress={onBack} accessibilityLabel="Go back" style={styles.iconBtn}>
          <Icon name="back" size={22} color={colors.text} />
        </AnimatedPressable>
      ) : (
        <View style={styles.spacer} />
      )}
      <Text style={[styles.title, stickerText]} numberOfLines={1} accessibilityRole="header">{title}</Text>
      <View style={styles.right}>{right}</View>
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.lg, minHeight: 44 },
  iconBtn: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: colors.cardRaised, borderWidth: 3, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  spacer: { width: 44 },
  title: { ...typography.title, flex: 1, textAlign: 'center', textTransform: 'uppercase', letterSpacing: 1, fontSize: 24 },
  right: { minWidth: 44, alignItems: 'flex-end' },
});
