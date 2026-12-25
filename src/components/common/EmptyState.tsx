import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../../theme';
import { ArcadeButton } from './ArcadeButton';
import { Icon, type IconName } from './Icon';

type Props = { icon: IconName; title: string; message: string; actionLabel?: string; onAction?: () => void; testID?: string };

export const EmptyState = React.memo(function EmptyState({ icon, title, message, actionLabel, onAction, testID }: Props) {
  return (
    <View style={styles.box} testID={testID}>
      <View style={styles.badge}><Icon name={icon} size={30} color={colors.accent} /></View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {actionLabel && onAction ? (
        <View style={styles.action}><ArcadeButton label={actionLabel} onPress={onAction} variant="secondary" compact /></View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  box: { alignItems: 'center', padding: spacing.xl, borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, backgroundColor: colors.backgroundDeep },
  badge: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  title: { ...typography.heading, color: colors.text, textAlign: 'center' },
  message: { ...typography.body, color: colors.textMuted, textAlign: 'center', marginTop: spacing.xs, lineHeight: 21 },
  action: { marginTop: spacing.lg },
});
