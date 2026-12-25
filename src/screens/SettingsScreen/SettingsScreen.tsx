import React, { useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { CategoryChip } from '../../components/arcade/CategoryChip';
import { AppHeader } from '../../components/common/AppHeader';
import { ArcadeButton } from '../../components/common/ArcadeButton';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import type { RootScreenProps } from '../../navigation/types';
import { useFavoritesStore } from '../../stores/useFavoritesStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import type { QualitySetting } from '../../games/shared/performance/GraphicsQuality';
import { colors, radius, spacing, typography } from '../../theme';

type ToggleKey = 'sound' | 'music' | 'haptics' | 'lowEffects' | 'reduceMotion';
const TOGGLES: ReadonlyArray<{ key: ToggleKey; label: string; hint: string }> = [
  { key: 'sound', label: 'Sound effects', hint: 'Button clicks and game sounds' },
  { key: 'music', label: 'Music', hint: 'Background music' },
  { key: 'haptics', label: 'Haptics', hint: 'Vibration feedback' },
  { key: 'lowEffects', label: 'Low-effects mode', hint: 'Fewer particles for older devices' },
  { key: 'reduceMotion', label: 'Reduce motion', hint: 'Turns off decorative animations' },
];

function ToggleRow({ item }: { item: (typeof TOGGLES)[number] }) {
  const value = useSettingsStore(s => s[item.key]);
  const setSetting = useSettingsStore(s => s.setSetting);
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text style={styles.label}>{item.label}</Text>
        <Text style={styles.hint}>{item.hint}</Text>
      </View>
      <Switch
        testID={`toggle-${item.key}`}
        value={value}
        onValueChange={v => setSetting(item.key, v)}
        accessibilityLabel={item.label}
        trackColor={{ false: colors.border, true: colors.accentDark }}
        thumbColor={value ? colors.accent : colors.textMuted}
      />
    </View>
  );
}

const QUALITY: ReadonlyArray<{ id: QualitySetting; label: string }> = [
  { id: 'auto', label: 'Auto' }, { id: 'low', label: 'Low' }, { id: 'medium', label: 'Medium' }, { id: 'high', label: 'High' },
];

function QualityRow() {
  const value = useSettingsStore(s => s.graphicsQuality);
  const setSetting = useSettingsStore(s => s.setSetting);
  return (
    <View style={styles.quality}>
      <Text style={styles.label}>Graphics quality</Text>
      <Text style={styles.hint}>Auto adjusts to your device. Lower settings use fewer effects.</Text>
      <View style={styles.chips}>
        {QUALITY.map(q => <CategoryChip key={q.id} testID={`quality-${q.id}`} label={q.label} selected={value === q.id} onPress={() => setSetting('graphicsQuality', q.id)} />)}
      </View>
    </View>
  );
}

export function SettingsScreen({ navigation }: RootScreenProps<'Settings'>) {
  const reset = useFavoritesStore(s => s.reset);
  const [confirm, setConfirm] = useState(false);
  return (
    <ScreenContainer scroll testID="settings-screen">
      <AppHeader title="Settings" onBack={navigation.goBack} />
      {TOGGLES.map(t => <ToggleRow key={t.key} item={t} />)}
      <QualityRow />
      {__DEV__ ? (
        <View style={styles.reset}>
          <ArcadeButton testID="open-playground" label="Engine playground (dev)" variant="secondary" onPress={() => navigation.navigate('EnginePlayground')} />
        </View>
      ) : null}
      <View style={styles.reset}>
        <ArcadeButton testID="reset-library" label="Reset favorites & recent" variant="danger" onPress={() => setConfirm(true)} />
      </View>
      <ConfirmationModal
        visible={confirm}
        title="Reset library?"
        message="This clears your favorite games and recently played list. Your profile and coins are kept."
        confirmLabel="Reset"
        destructive
        onCancel={() => setConfirm(false)}
        onConfirm={() => { reset(); setConfirm(false); }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 3, borderColor: colors.ink, padding: spacing.lg, marginBottom: spacing.sm },
  rowText: { flex: 1, marginRight: spacing.md },
  label: { ...typography.heading, fontSize: 16, color: colors.text },
  hint: { ...typography.body, fontSize: 13, color: colors.textMuted, marginTop: 2 },
  reset: { marginTop: spacing.xl },
  quality: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 3, borderColor: colors.ink, padding: spacing.lg, marginBottom: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
});
