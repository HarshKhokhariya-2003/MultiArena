import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { UI } from '../../shared/premiumBoard/MatchUi';
import { CHOICE_LABEL, type Choice } from '../RPSRules';
import type { HandSet } from '../RPSSupport';
import { TEAM } from './HandArt';
import { HandIcon } from './HandIcon';

export type ChoiceStripProps = {
  player: 0 | 1;
  choices: readonly Choice[];
  set: HandSet;
  selected: Choice | null;
  locked: boolean;
  /** Controls are not usable right now (not this player's turn, or a round is playing out). */
  disabled: boolean;
  iconSize: number;
  caption: string;
  /** Show the selection highlight. Off when it could be read by an opponent. */
  showSelection?: boolean;
  /** Rotated half a turn so a player sitting opposite reads it upright. */
  flipped?: boolean;
  onSelect: (c: Choice) => void;
  onLock: () => void;
};

/** A row of hand-pose buttons and a Lock in button for one player. */
export const ChoiceStrip = React.memo(function ChoiceStrip(p: ChoiceStripProps) {
  const id = `rps-p${p.player + 1}`;
  const team = TEAM[p.player];
  const usable = !p.disabled && !p.locked;
  return (
    <View style={[styles.wrap, p.flipped && { transform: [{ rotate: '180deg' }] }]} testID={`${id}-strip`}>
      <Text style={[styles.caption, { color: team }]} numberOfLines={1}>{p.caption}</Text>
      <View style={styles.row}>
        {p.choices.map(c => {
          const on = p.selected === c && (p.showSelection ?? true);
          return (
            <Pressable key={c} testID={`${id}-choice-${c}`} accessibilityRole="button" accessibilityLabel={`${CHOICE_LABEL[c]}`}
              accessibilityState={{ selected: on, disabled: !usable }} onPress={usable ? () => p.onSelect(c) : undefined}
              style={({ pressed }) => [styles.btn, { borderColor: on ? UI.accent : UI.ink }, on && styles.btnOn, !usable && styles.off, pressed && usable && styles.down]}>
              <HandIcon set={p.set} pose={c} team={p.player} size={p.iconSize} />
              <Text style={[styles.label, on && { color: UI.ink }]} numberOfLines={1}>{CHOICE_LABEL[c]}</Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable testID={`${id}-lock`} accessibilityRole="button" accessibilityLabel={p.locked ? 'Locked' : 'Lock in'}
        accessibilityState={{ disabled: !usable || p.selected === null }} onPress={usable && p.selected !== null ? p.onLock : undefined}
        style={({ pressed }) => [styles.lock, { backgroundColor: p.locked ? UI.good : usable && p.selected !== null ? UI.accent : UI.card2 }, (!usable && !p.locked || (usable && p.selected === null)) && styles.off, pressed && styles.down]}>
        <Text style={[styles.lockText, { color: p.locked || (usable && p.selected !== null) ? UI.ink : UI.muted }]}>{p.locked ? 'Locked' : 'Lock in'}</Text>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 8, paddingTop: 2, paddingBottom: 4, gap: 4 },
  caption: { fontSize: 12, fontWeight: '900', textAlign: 'center' },
  row: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  btn: { alignItems: 'center', backgroundColor: UI.card, borderRadius: 14, borderWidth: 2, paddingTop: 3, paddingBottom: 2, paddingHorizontal: 4, minWidth: 54 },
  btnOn: { backgroundColor: UI.accent, transform: [{ translateY: -3 }] },
  label: { color: UI.muted, fontSize: 10, fontWeight: '800' },
  lock: { minHeight: 44, borderRadius: 16, borderWidth: 2, borderColor: UI.ink, alignItems: 'center', justifyContent: 'center' },
  lockText: { fontSize: 17, fontWeight: '900' },
  off: { opacity: 0.45 },
  down: { transform: [{ scale: 0.96 }] },
});
