import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../../theme';
import { Icon } from './Icon';

export const CoinBadge = React.memo(function CoinBadge({ amount }: { amount: number }) {
  return (
    <View style={styles.pill} accessible accessibilityLabel={`${amount} coins`} testID="coin-badge">
      <Icon name="coin" size={18} color={colors.accent} />
      <Text style={styles.text}>{amount}</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, height: 36, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 3, borderColor: colors.ink },
  text: { ...typography.heading, fontSize: 15, color: colors.text },
});
