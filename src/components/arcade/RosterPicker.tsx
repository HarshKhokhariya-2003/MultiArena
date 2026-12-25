import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { GameRoster, RosterArena, RosterCharacter } from '../../games/shared/characters/Roster';
import { colors, radius, spacing, typography } from '../../theme';
import { CharacterThumb } from './CharacterThumb';

const STAT_LABELS: ReadonlyArray<readonly [keyof RosterCharacter['stats'], string]> = [['speed', 'Speed'], ['attack', 'Attack'], ['defense', 'Defense'], ['stamina', 'Stamina']];
const statName = (kind: GameRoster['kind'], key: string, overrides?: GameRoster['statLabels']): string => {
  const o = overrides?.[key as keyof RosterCharacter['stats']];
  if (o) return o;
  if (key === 'attack') return kind === 'sumo' ? 'Strength' : 'Attack';
  return STAT_LABELS.find(([k]) => k === key)?.[1] ?? key;
};

type PickerProps = {
  roster: GameRoster;
  title: string;
  /** Colour of the player this picker belongs to, shown as the selected-player indicator. */
  tint: string;
  value: string;
  onChange: (id: string) => void;
  idPrefix: string;
};

/** Shared character selection used by Spinner Battle, Sumo Battle and Sword Duel. */
export const RosterPicker = React.memo(function RosterPicker({ roster, title, tint, value, onChange, idPrefix }: PickerProps) {
  const selected = roster.characters.find(c => c.id === value) ?? roster.characters[0];
  return (
    <View style={styles.block} testID={`${idPrefix}-picker`}>
      <View style={styles.titleRow}>
        <View style={[styles.dot, { backgroundColor: tint }]} />
        <Text style={styles.title}>{title}</Text>
      </View>
      <View style={styles.grid}>
        {roster.characters.map(c => {
          const on = c.id === selected.id;
          return (
            <Pressable key={c.id} testID={`${idPrefix}-char-${c.id}`} accessibilityRole="radio" accessibilityLabel={c.name} accessibilityState={{ selected: on }}
              onPress={() => onChange(c.id)} style={[styles.card, on && { borderColor: tint, backgroundColor: colors.cardRaised }]}>
              <CharacterThumb kind={roster.kind} primary={c.primary} secondary={c.secondary} size={52} id={c.id} />
              <Text style={[styles.name, on && { color: colors.text }]} numberOfLines={1}>{c.name}</Text>
              {on ? <View style={[styles.badge, { backgroundColor: tint }]} /> : null}
            </Pressable>
          );
        })}
      </View>
      <View style={styles.detail} testID={`${idPrefix}-detail`}>
        <Text style={styles.detailName}>{selected.name}</Text>
        <Text style={styles.detailText}>{selected.description}</Text>
        {roster.showStats === false ? null : STAT_LABELS.map(([k]) => (
          <View key={k} style={styles.statRow} testID={`${idPrefix}-stat-${k}`}>
            <Text style={styles.statLabel}>{statName(roster.kind, k, roster.statLabels)}</Text>
            <View style={styles.track}><View style={[styles.fill, { width: `${selected.stats[k] * 10}%`, backgroundColor: tint }]} /></View>
            <Text style={styles.statValue}>{selected.stats[k]}</Text>
          </View>
        ))}
      </View>
    </View>
  );
});

type ArenaProps = { arenas: readonly RosterArena[]; value: string; onChange: (id: string) => void; title?: string; preview?: React.ReactNode };

/** Arena choice; the physics sentence of the selected arena is shown before the match. */
export const ArenaPicker = React.memo(function ArenaPicker({ arenas, value, onChange, title = 'Arena', preview }: ArenaProps) {
  const selected = arenas.find(a => a.id === value) ?? arenas[0];
  return (
    <View style={styles.block} testID="arena-picker">
      <Text style={styles.title}>{title}</Text>
      <View style={styles.arenaRow}>
        {arenas.map(a => {
          const on = a.id === selected.id;
          return (
            <Pressable key={a.id} testID={`arena-${a.id}`} accessibilityRole="radio" accessibilityLabel={a.name} accessibilityState={{ selected: on }}
              onPress={() => onChange(a.id)} style={[styles.arenaChip, on && styles.arenaChipOn]}>
              <Text style={[styles.arenaText, on && styles.arenaTextOn]}>{a.name}</Text>
            </Pressable>
          );
        })}
      </View>
      {preview ? <View style={styles.preview}>{preview}</View> : null}
      <Text style={styles.detailText}>{selected.description}</Text>
      <Text style={styles.physics} testID="arena-physics">{selected.physics}</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  preview: { alignItems: 'center', marginTop: spacing.sm },
  block: { marginTop: spacing.md, marginBottom: spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: colors.ink },
  title: { ...typography.caption, fontSize: 12, color: colors.accent, textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  card: { width: '31%', flexGrow: 1, alignItems: 'center', paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 3, borderColor: colors.border, backgroundColor: colors.card },
  name: { ...typography.caption, fontSize: 12, color: colors.textMuted, marginTop: 4 },
  badge: { position: 'absolute', top: 6, right: 6, width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: colors.ink },
  detail: { marginTop: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.border },
  detailName: { ...typography.title, fontSize: 18, color: colors.text },
  detailText: { ...typography.body, fontSize: 13, color: colors.textMuted, lineHeight: 18, marginTop: 2, marginBottom: spacing.sm },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 4 },
  statLabel: { ...typography.caption, width: 62, fontSize: 11, color: colors.textMuted, textTransform: 'uppercase' },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.backgroundDeep, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  statValue: { ...typography.caption, width: 16, fontSize: 12, color: colors.text, textAlign: 'right' },
  arenaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  arenaChip: { paddingHorizontal: spacing.md, height: 40, borderRadius: radius.pill, borderWidth: 3, borderColor: colors.ink, backgroundColor: colors.cardRaised, justifyContent: 'center' },
  arenaChipOn: { backgroundColor: colors.accent },
  arenaText: { ...typography.caption, fontSize: 12, color: colors.text, textTransform: 'uppercase' },
  arenaTextOn: { color: colors.ink },
  physics: { ...typography.body, fontSize: 13, color: colors.accent, lineHeight: 18 },
});
