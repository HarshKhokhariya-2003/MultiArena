import React, { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, stickerText, typography } from '../../theme';
import { playButtonSound } from '../../games/shared/audio/buttonSound';
import { AnimatedPressable } from './AnimatedPressable';
import { Icon, type IconName } from './Icon';
import { StickerSurface } from './StickerSurface';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: IconName;
  disabled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  compact?: boolean;
};

const PALETTE: Record<Variant, { bg: string; fg: string; shadowText: boolean }> = {
  primary: { bg: colors.accent, fg: colors.ink, shadowText: false },
  secondary: { bg: '#3A2E6E', fg: colors.text, shadowText: true },
  ghost: { bg: colors.cardRaised, fg: colors.text, shadowText: true },
  danger: { bg: colors.danger, fg: colors.text, shadowText: true },
};

/** Chunky sticker button: flat color, ink outline and a hard offset plate. */
export const ArcadeButton = React.memo(function ArcadeButton({
  label, onPress, variant = 'primary', icon, disabled, testID, accessibilityLabel, compact,
}: Props) {
  const p = PALETTE[variant];
  const press = useCallback(() => { playButtonSound(); onPress(); }, [onPress]);
  return (
    <AnimatedPressable testID={testID} onPress={press} disabled={disabled} accessibilityLabel={accessibilityLabel ?? label} style={disabled ? styles.disabled : undefined}>
      <StickerSurface color={p.bg} radius={radius.md} small>
        <View style={[styles.row, compact && styles.compact]}>
          {icon ? <Icon name={icon} size={20} color={p.fg} /> : null}
          <Text style={[styles.label, { color: p.fg }, p.shadowText && stickerText, p.shadowText && { color: p.fg }, icon ? styles.labelWithIcon : null]} numberOfLines={1}>
            {label}
          </Text>
        </View>
      </StickerSurface>
    </AnimatedPressable>
  );
});

const styles = StyleSheet.create({
  row: { minHeight: 52, paddingHorizontal: spacing.xl, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  compact: { minHeight: 42, paddingHorizontal: spacing.lg },
  label: { ...typography.heading, fontSize: 18, letterSpacing: 0.8, textTransform: 'uppercase' },
  labelWithIcon: { marginLeft: spacing.sm },
  disabled: { opacity: 0.45 },
});
