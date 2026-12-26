import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { UI } from '../../shared/premiumBoard/MatchUi';

export interface MemoryHudProps {
  versus: boolean;
  names: readonly [string, string];
  colors: readonly [string, string];
  scores: readonly [number, number];
  current: 0 | 1;
  /** Shown under the active chip, e.g. "thinking". */
  status: string | null;
  pairsLeft: number;
  attempts: number;
  movesLeft: number | null;
  timeLabel: string | null;
  timeUrgent: boolean;
  streak: number;
  badge: string | null;
  onPause: () => void;
}

function Chip({ index, props }: { index: 0 | 1; props: MemoryHudProps }) {
  const active = props.current === index;
  return (
    <View style={[s.chip, active && s.chipOn, { borderColor: active ? props.colors[index] : UI.ink }]} testID={`mm-player-${index + 1}`}
      accessibilityLabel={`${props.names[index]}, ${props.scores[index]} pairs${active ? ', turn' : ''}`}>
      <View style={[s.dot, { backgroundColor: props.colors[index] }]} />
      <View style={s.chipText}>
        <Text style={s.name} numberOfLines={1}>{props.names[index]}</Text>
        <Text style={s.sub} numberOfLines={1}>{active ? (props.status ?? 'Your turn') : 'Waiting'}</Text>
      </View>
      <Text style={s.score} testID={`mm-score-${index + 1}`}>{props.scores[index]}</Text>
    </View>
  );
}

function Stat({ label, value, urgent, testID }: { label: string; value: string; urgent?: boolean; testID: string }) {
  return (
    <View style={[s.stat, urgent && s.statUrgent]} testID={testID} accessibilityLabel={`${label} ${value}`}>
      <Text style={s.statLabel}>{label}</Text>
      <Text style={[s.statValue, urgent && { color: UI.bad }]}>{value}</Text>
    </View>
  );
}

/** Compact two-row HUD drawn over the table. Solo games hide the opponent. */
export const MemoryHUD = React.memo(function MemoryHUD(props: MemoryHudProps) {
  return (
    <View style={s.wrap} pointerEvents="box-none" testID="mm-hud">
      <View style={s.row}>
        <Pressable testID="mm-pause" accessibilityRole="button" accessibilityLabel="Pause" onPress={props.onPause} hitSlop={8} style={({ pressed }) => [s.pause, pressed && { transform: [{ scale: 0.95 }] }]}>
          <View style={s.bar} /><View style={s.bar} />
        </Pressable>
        {props.versus ? (<><Chip index={0} props={props} /><Chip index={1} props={props} /></>) : (
          <View style={[s.chip, s.soloChip]} testID="mm-player-1" accessibilityLabel={`${props.names[0]}, ${props.scores[0]} pairs`}>
            <View style={[s.dot, { backgroundColor: props.colors[0] }]} />
            <View style={s.chipText}>
              <Text style={s.name} numberOfLines={1}>{props.names[0]}</Text>
              <Text style={s.sub} numberOfLines={1}>{props.badge ?? 'Solo'}</Text>
            </View>
            <Text style={s.score} testID="mm-score-1">{props.scores[0]}</Text>
          </View>
        )}
      </View>
      <View style={s.row}>
        <Stat testID="mm-left" label="Left" value={`${props.pairsLeft}`} />
        <Stat testID="mm-attempts" label="Tries" value={props.movesLeft === null ? `${props.attempts}` : `${props.attempts}/${props.attempts + props.movesLeft}`} urgent={props.movesLeft !== null && props.movesLeft <= 2} />
        {props.timeLabel !== null ? <Stat testID="mm-time" label="Time" value={props.timeLabel} urgent={props.timeUrgent} /> : null}
        {props.streak >= 2 ? <View style={s.combo} testID="mm-combo"><Text style={s.comboText}>{`Combo x${props.streak}`}</Text></View> : null}
        {props.versus && props.badge ? <View style={s.badge}><Text style={s.badgeText}>{props.badge}</Text></View> : null}
      </View>
    </View>
  );
});

const s = StyleSheet.create({
  wrap: { paddingHorizontal: 8, gap: 5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pause: { width: 46, height: 46, borderRadius: 14, backgroundColor: UI.card, borderWidth: 2, borderColor: UI.ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  bar: { width: 5, height: 18, borderRadius: 2, backgroundColor: UI.text },
  chip: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(23,18,33,0.86)', borderRadius: 14, paddingHorizontal: 8, paddingVertical: 4, borderWidth: 2, minHeight: 46 },
  chipOn: { backgroundColor: 'rgba(55,43,85,0.94)' },
  soloChip: { borderColor: UI.ink },
  chipText: { flex: 1, paddingHorizontal: 6 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: UI.ink },
  name: { color: UI.text, fontWeight: '800', fontSize: 12 },
  sub: { color: UI.muted, fontSize: 10, fontWeight: '700' },
  score: { color: UI.accent, fontSize: 22, fontWeight: '900', minWidth: 22, textAlign: 'right' },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(23,18,33,0.78)', borderRadius: 11, paddingHorizontal: 9, paddingVertical: 3, borderWidth: 1.5, borderColor: UI.ink },
  statUrgent: { borderColor: UI.bad },
  statLabel: { color: UI.muted, fontSize: 10, fontWeight: '800' },
  statValue: { color: UI.text, fontSize: 14, fontWeight: '900' },
  combo: { backgroundColor: UI.accent, borderRadius: 11, paddingHorizontal: 10, paddingVertical: 3, borderWidth: 1.5, borderColor: UI.ink },
  comboText: { color: UI.ink, fontSize: 12, fontWeight: '900' },
  badge: { backgroundColor: 'rgba(23,18,33,0.78)', borderRadius: 11, paddingHorizontal: 9, paddingVertical: 3 },
  badgeText: { color: UI.muted, fontSize: 11, fontWeight: '800' },
});
