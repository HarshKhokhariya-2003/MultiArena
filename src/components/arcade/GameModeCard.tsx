import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../../theme';
import { AnimatedPressable } from '../common/AnimatedPressable';
import { Icon, type IconName } from '../common/Icon';

type Props = {
  title: string;
  subtitle: string;
  icon: IconName;
  tint: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
};

export const GameModeCard = React.memo(function GameModeCard({ title, subtitle, icon, tint, onPress, disabled, testID }: Props) {
  return (
    <AnimatedPressable testID={testID} onPress={onPress} disabled={disabled} accessibilityLabel={`${title}. ${subtitle}`} style={[styles.card, disabled && styles.disabled]}>
      <View style={styles.row}>
        <View style={[styles.icon, { backgroundColor: tint }]}><Icon name={icon} size={26} color={colors.text} /></View>
        <View style={styles.text}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.sub}>{subtitle}</Text>
        </View>
        <Icon name="chevron" size={20} color={colors.textMuted} />
      </View>
    </AnimatedPressable>
  );
});

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 3, borderColor: colors.ink, padding: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center' },
  icon: { width: 52, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, marginLeft: spacing.md },
  title: { ...typography.heading, color: colors.text },
  sub: { ...typography.body, fontSize: 13, color: colors.textMuted, marginTop: 2 },
  disabled: { opacity: 0.5 },
});
