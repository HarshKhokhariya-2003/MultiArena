import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { AVATAR_IDS, MAX_NAME_LENGTH, PLAYER_COLORS, colorValue, type AvatarId, type PlayerColorId } from '../../constants/players';
import { colors, radius, spacing, typography } from '../../theme';
import type { PlayerConfig } from '../../utils/playerConfig';
import { AnimatedPressable } from '../common/AnimatedPressable';
import { PlayerAvatar } from './PlayerAvatar';

type Props = {
  title: string;
  value: PlayerConfig;
  onChange: (next: PlayerConfig) => void;
  error?: string;
  idPrefix: string;
  /** Colors other players already use; shown dimmed but still selectable so the error explains the conflict. */
  takenColor?: PlayerColorId;
};

export const PlayerSetupCard = React.memo(function PlayerSetupCard({ title, value, onChange, error, idPrefix, takenColor }: Props) {
  return (
    <View style={[styles.card, { borderColor: colorValue(value.color) }]}>
      <View style={styles.head}>
        <PlayerAvatar avatar={value.avatar} color={value.color} size={52} />
        <View style={styles.headText}>
          <Text style={styles.label}>{title}</Text>
          <TextInput
            testID={`${idPrefix}-name`}
            value={value.name}
            onChangeText={name => onChange({ ...value, name })}
            maxLength={MAX_NAME_LENGTH + 4}
            placeholder="Name"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel={`${title} name`}
            style={styles.input}
            autoCorrect={false}
          />
        </View>
      </View>
      {error ? <Text style={styles.error} testID={`${idPrefix}-error`}>{error}</Text> : null}

      <Text style={styles.sub}>Avatar</Text>
      <View style={styles.wrap}>
        {AVATAR_IDS.map((a: AvatarId) => (
          <AnimatedPressable
            key={a}
            testID={`${idPrefix}-avatar-${a}`}
            onPress={() => onChange({ ...value, avatar: a })}
            accessibilityRole="radio"
            accessibilityLabel={`${a} avatar`}
            accessibilityState={{ selected: a === value.avatar }}
            style={[styles.avatarOpt, a === value.avatar && styles.avatarOn]}>
            <PlayerAvatar avatar={a} color={value.color} size={40} />
          </AnimatedPressable>
        ))}
      </View>

      <Text style={styles.sub}>Color</Text>
      <View style={styles.wrap}>
        {PLAYER_COLORS.map(c => (
          <AnimatedPressable
            key={c.id}
            testID={`${idPrefix}-color-${c.id}`}
            onPress={() => onChange({ ...value, color: c.id })}
            accessibilityRole="radio"
            accessibilityLabel={`${c.label} color`}
            accessibilityState={{ selected: c.id === value.color }}
            style={[styles.swatchWrap, c.id === value.color && styles.swatchOn]}>
            <View style={[styles.swatch, { backgroundColor: c.hex }, takenColor === c.id && c.id !== value.color && styles.swatchTaken]} />
          </AnimatedPressable>
        ))}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 2, padding: spacing.lg, marginBottom: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center' },
  headText: { flex: 1, marginLeft: spacing.md },
  label: { ...typography.caption, color: colors.accent, textTransform: 'uppercase' },
  input: { ...typography.heading, color: colors.text, paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: colors.border },
  error: { ...typography.body, fontSize: 13, color: colors.danger, marginTop: spacing.sm },
  sub: { ...typography.caption, color: colors.textMuted, textTransform: 'uppercase', marginTop: spacing.lg, marginBottom: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  avatarOpt: { padding: 3, borderRadius: 26, borderWidth: 2, borderColor: 'transparent' },
  avatarOn: { borderColor: colors.accent },
  swatchWrap: { padding: 3, borderRadius: 20, borderWidth: 2, borderColor: 'transparent' },
  swatchOn: { borderColor: colors.text },
  swatch: { width: 30, height: 30, borderRadius: 15 },
  swatchTaken: { opacity: 0.4 },
});
