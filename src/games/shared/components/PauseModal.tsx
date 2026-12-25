import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { ArcadeButton } from '../../../components/common/ArcadeButton';
import { useSettingsStore } from '../../../stores/useSettingsStore';
import { gameColors as colors, radius, spacing, typography } from '../../../theme';

type Props = {
  visible: boolean;
  gameTitle: string;
  instructions: readonly string[];
  onResume: () => void;
  onRestart: () => void;
  onExit: () => void;
};

type View_ = 'menu' | 'help' | 'confirm';

export function PauseModal({ visible, gameTitle, instructions, onResume, onRestart, onExit }: Props) {
  const [view, setView] = useState<View_>('menu');
  const sound = useSettingsStore(s => s.sound);
  const haptics = useSettingsStore(s => s.haptics);
  const setSetting = useSettingsStore(s => s.setSetting);
  const close = () => { setView('menu'); onResume(); };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={view === 'menu' ? close : () => setView('menu')} statusBarTranslucent>
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityViewIsModal testID="pause-modal">
          {view === 'menu' && (
            <>
              <Text style={styles.title}>Paused</Text>
              <Text style={styles.sub}>{gameTitle}</Text>
              <View style={styles.stack}>
                <ArcadeButton testID="pause-resume" label="Resume game" icon="play" onPress={close} />
                <ArcadeButton testID="pause-restart" label="Restart match" icon="refresh" variant="secondary" onPress={() => { setView('menu'); onRestart(); }} />
                <ArcadeButton testID="pause-help" label="How to play" icon="help" variant="ghost" onPress={() => setView('help')} />
              </View>
              <Row label="Sound" value={sound} onChange={v => setSetting('sound', v)} testID="pause-sound" />
              <Row label="Haptic feedback" value={haptics} onChange={v => setSetting('haptics', v)} testID="pause-haptics" />
              <View style={styles.exit}><ArcadeButton testID="pause-exit" label="Exit match" icon="exit" variant="danger" compact onPress={() => setView('confirm')} /></View>
            </>
          )}
          {view === 'help' && (
            <>
              <Text style={styles.title}>How to play</Text>
              <ScrollView style={styles.help}>
                {instructions.map((line, i) => <Text key={i} style={styles.line}>{i + 1}. {line}</Text>)}
              </ScrollView>
              <ArcadeButton label="Back" variant="secondary" onPress={() => setView('menu')} />
            </>
          )}
          {view === 'confirm' && (
            <>
              <Text style={styles.title}>Leave this match?</Text>
              <Text style={styles.sub}>Your current progress will be lost.</Text>
              <View style={styles.stack}>
                <ArcadeButton testID="pause-stay" label="Keep playing" variant="secondary" onPress={() => setView('menu')} />
                <ArcadeButton testID="pause-confirm-exit" label="Leave match" variant="danger" onPress={() => { setView('menu'); onExit(); }} />
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const Row = ({ label, value, onChange, testID }: { label: string; value: boolean; onChange: (v: boolean) => void; testID: string }) => (
  <View style={styles.row}>
    <Text style={styles.rowLabel}>{label}</Text>
    <Switch testID={testID} value={value} onValueChange={onChange} accessibilityLabel={label} trackColor={{ false: colors.border, true: colors.accentDark }} thumbColor={value ? colors.accent : colors.textMuted} />
  </View>
);

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  card: { width: '100%', maxWidth: 420, maxHeight: '92%', backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 3, borderColor: colors.ink, padding: spacing.xl },
  title: { ...typography.title, color: colors.text, fontSize: 28 },
  sub: { ...typography.body, color: colors.textMuted, marginTop: 2 },
  stack: { gap: spacing.md, marginTop: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md },
  rowLabel: { ...typography.body, color: colors.text, fontSize: 16 },
  exit: { marginTop: spacing.lg },
  help: { marginVertical: spacing.md, maxHeight: 300 },
  line: { ...typography.body, color: colors.text, marginBottom: spacing.sm, lineHeight: 21 },
});
