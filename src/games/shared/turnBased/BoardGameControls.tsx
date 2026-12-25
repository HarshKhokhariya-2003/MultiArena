import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ControlsProps } from '../core/GameTypes';
import type { GameSession } from '../core/GameSession';
import { TutorialOverlay, type TutorialStep } from '../tutorial/TutorialOverlay';
import type { BoardEvent, BoardGameState } from './BoardGameTypes';
import { sameView, selectControlsView, type BoardControlsView } from './boardControlsView';

export type BoardControlsOptions = {
  tutorialId: string;
  steps: readonly TutorialStep<BoardEvent>[];
  /** Five in a Row: zoom reset and placement confirmation buttons. */
  zoom?: boolean;
};

type BoardSession = GameSession<BoardGameState, never, BoardEvent, never>;

const send = (session: BoardSession, id: string): void => session.dispatchInput({ type: 'button', player: 'p1', id, pressed: true });

function Btn({ id, label, onPress, disabled, wide }: { id: string; label: string; onPress: () => void; disabled?: boolean; wide?: boolean }) {
  return (
    <Pressable testID={id} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} onPress={disabled ? undefined : onPress}
      style={({ pressed }) => [styles.btn, wide && styles.btnWide, disabled && styles.btnOff, pressed && !disabled && styles.btnDown]}>
      <Text style={[styles.btnText, disabled && styles.btnTextOff]}>{label}</Text>
    </Pressable>
  );
}

/** Builds the on-screen controls for one board game: undo / redo / hint / move list, plus the restore and undo-approval questions. */
export function createBoardControls(opts: BoardControlsOptions): React.ComponentType<ControlsProps> {
  function BoardControls({ session: rawSession }: ControlsProps) {
    const session = rawSession as unknown as BoardSession;
    const insets = useSafeAreaInsets();
    const [view, setView] = useState<BoardControlsView | null>(null);
    const [showHistory, setShowHistory] = useState(false);
    const last = useRef<BoardControlsView | null>(null);
    const refresh = useCallback(() => {
      const s = session.state;
      if (!s) return;
      const next = selectControlsView(s);
      if (last.current && sameView(last.current, next)) return;
      last.current = next;
      setView(next);
    }, [session]);
    useEffect(() => {
      refresh();
      const timer = setInterval(refresh, 200);
      const off = session.subscribe(refresh);
      return () => { clearInterval(timer); off(); };
    }, [session, refresh]);
    if (!view) return null;
    const act = (id: string) => () => { send(session, id); refresh(); };
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none" testID="board-controls">
        <TutorialOverlay id={opts.tutorialId} session={session as never} steps={opts.steps} top={190} />
        {view.hintText ? (
          <View style={styles.hint} testID="board-hint-card" pointerEvents="box-none">
            <Text style={styles.hintTitle}>HINT</Text>
            <Text style={styles.hintText}>{view.hintText}</Text>
            <Pressable onPress={act('ui:hideHint')} accessibilityRole="button" accessibilityLabel="Hide hint" hitSlop={10}><Text style={styles.hintClose}>Got it</Text></Pressable>
          </View>
        ) : null}
        {view.restoring ? (
          <View style={styles.modalWrap} testID="board-restore">
            <View style={styles.modal}>
              <Text style={styles.modalTitle}>Continue your match?</Text>
              <Text style={styles.modalBody}>You left a match unfinished. Pick up where you stopped, or start a new one.</Text>
              <View style={styles.row}>
                <Btn id="board-restore-yes" label="Continue" onPress={act('ui:restore')} wide />
                <Btn id="board-restore-no" label="New match" onPress={act('ui:discard')} wide />
              </View>
            </View>
          </View>
        ) : null}
        {view.undoRequest ? (
          <View style={styles.modalWrap} testID="board-undo-request">
            <View style={styles.modal}>
              <Text style={styles.modalTitle}>{view.undoApprover}, allow undo?</Text>
              <Text style={styles.modalBody}>{view.undoAsker} would like to take back the last move.</Text>
              <View style={styles.row}>
                <Btn id="board-undo-accept" label="Allow" onPress={act('ui:confirmUndo')} wide />
                <Btn id="board-undo-decline" label="Decline" onPress={act('ui:declineUndo')} wide />
              </View>
            </View>
          </View>
        ) : null}
        {showHistory ? (
          <View style={styles.modalWrap} testID="board-history-panel">
            <View style={[styles.modal, styles.historyModal]}>
              <Text style={styles.modalTitle}>Moves</Text>
              <ScrollView style={styles.historyList}>
                {view.history.length === 0 ? <Text style={styles.modalBody}>No moves yet.</Text> : view.history.map(h => <Text key={h} style={styles.historyRow}>{h}</Text>)}
              </ScrollView>
              <Btn id="board-history-close" label="Close" onPress={() => setShowHistory(false)} wide />
            </View>
          </View>
        ) : null}
        <View style={[styles.bar, { bottom: Math.max(insets.bottom, 10) + 6 }]} pointerEvents="box-none" testID="board-toolbar">
          {opts.zoom && view.pending ? <Btn id="board-confirm" label="Place stone" onPress={act('ui:confirm')} /> : null}
          {opts.zoom && view.zoomed ? <Btn id="board-resetzoom" label="Reset zoom" onPress={act('ui:resetZoom')} /> : null}
          <Btn id="board-undo" label="Undo" onPress={act('ui:undo')} disabled={!view.canUndo} />
          {view.practice ? <Btn id="board-redo" label="Redo" onPress={act('ui:redo')} disabled={!view.canRedo} /> : null}
          <Btn id="board-hint" label={view.hintBusy ? 'Thinking…' : 'Hint'} onPress={act('ui:hint')} disabled={!view.canHint} />
          <Btn id="board-history" label={`Moves ${view.moves}`} onPress={() => setShowHistory(true)} />
        </View>
      </View>
    );
  }
  BoardControls.displayName = `BoardControls(${opts.tutorialId})`;
  return BoardControls;
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 8, flexWrap: 'wrap', paddingHorizontal: 12 },
  btn: { minWidth: 78, minHeight: 46, paddingHorizontal: 14, borderRadius: 14, backgroundColor: 'rgba(14,16,32,0.82)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.28)', alignItems: 'center', justifyContent: 'center' },
  btnWide: { flex: 1 },
  btnDown: { backgroundColor: 'rgba(60,64,110,0.95)' },
  btnOff: { opacity: 0.4 },
  btnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  btnTextOff: { color: '#C9CCDA' },
  hint: { position: 'absolute', top: 170, left: 20, right: 20, backgroundColor: 'rgba(16,18,40,0.94)', borderRadius: 16, padding: 14, borderWidth: 1.5, borderColor: '#FFD166' },
  hintTitle: { color: '#FFD166', fontWeight: '900', fontSize: 12, letterSpacing: 1.2 },
  hintText: { color: '#FFFFFF', fontSize: 15, marginTop: 4, lineHeight: 21 },
  hintClose: { color: '#FFD166', fontWeight: '800', marginTop: 8, fontSize: 14 },
  modalWrap: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  modal: { width: '100%', maxWidth: 420, backgroundColor: '#1A1D3A', borderRadius: 20, padding: 20, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.22)', gap: 12 },
  historyModal: { maxHeight: '70%' },
  modalTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '900' },
  modalBody: { color: '#D8DBF0', fontSize: 15, lineHeight: 21 },
  row: { flexDirection: 'row', gap: 10 },
  historyList: { maxHeight: 300 },
  historyRow: { color: '#E8EAFB', fontSize: 15, paddingVertical: 4 },
});
