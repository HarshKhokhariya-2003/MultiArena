import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { AppHeader } from '../../components/common/AppHeader';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { C4_THEMES } from '../../games/connectFour/ConnectFourConfig';
import { GOMOKU_THEMES } from '../../games/fiveInARow/GomokuConfig';
import type { BoardTheme } from '../../games/shared/board/BoardTheme';
import { moveNotation } from '../../games/shared/turnBased/moveNotation';
import { replayFrames } from '../../games/shared/turnBased/replay';
import { TTT_THEMES } from '../../games/ticTacToe/TicTacToeConfig';
import type { RootScreenProps } from '../../navigation/types';
import { useBoardGameStore } from '../../stores/useBoardGameStore';
import { colors, radius, spacing, typography } from '../../theme';

const THEMES: Record<string, readonly BoardTheme[]> = { ticTacToe: TTT_THEMES, connectFour: C4_THEMES, fiveInARow: GOMOKU_THEMES };

function ReplayBoard({ gameId, theme, w, h, board, last, win, size }: { gameId: string; theme: BoardTheme; w: number; h: number; board: Int8Array; last: number; win: number[]; size: number }) {
  const cell = size / Math.max(w, h);
  const bw = cell * w; const bh = cell * h;
  const cx = (c: number): number => (c + 0.5) * cell;
  const winSet = new Set(win);
  const pieces: React.ReactNode[] = [];
  for (let i = 0; i < board.length; i++) {
    const v = board[i];
    if (v === 0) continue;
    const x = cx(i % w); const y = cx(Math.floor(i / w));
    const color = v === 1 ? theme.p1 : theme.p2;
    const hot = winSet.has(i) || i === last;
    if (gameId === 'ticTacToe') {
      const r = cell * 0.28;
      pieces.push(v === 1
        ? <React.Fragment key={i}><Line x1={x - r} y1={y - r} x2={x + r} y2={y + r} stroke={color} strokeWidth={cell * 0.1} strokeLinecap="round" /><Line x1={x + r} y1={y - r} x2={x - r} y2={y + r} stroke={color} strokeWidth={cell * 0.1} strokeLinecap="round" /></React.Fragment>
        : <Circle key={i} cx={x} cy={y} r={r} stroke={color} strokeWidth={cell * 0.1} fill="none" />);
      if (hot) pieces.push(<Rect key={`h${i}`} x={x - cell * 0.42} y={y - cell * 0.42} width={cell * 0.84} height={cell * 0.84} rx={8} stroke={theme.accent} strokeWidth={3} fill="none" />);
    } else {
      pieces.push(<Circle key={i} cx={x} cy={y} r={cell * (gameId === 'connectFour' ? 0.38 : 0.44)} fill={color} stroke={theme.p1Dark === color ? '#000' : 'rgba(0,0,0,0.35)'} strokeWidth={1.5} />);
      pieces.push(v === 1
        ? <Circle key={`m${i}`} cx={x} cy={y} r={cell * 0.14} fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth={1.5} />
        : <Rect key={`m${i}`} x={x - cell * 0.08} y={y - cell * 0.08} width={cell * 0.16} height={cell * 0.16} fill="rgba(0,0,0,0.55)" transform={`rotate(45 ${x} ${y})`} />);
      if (hot) pieces.push(<Circle key={`h${i}`} cx={x} cy={y} r={cell * 0.5} stroke={theme.accent} strokeWidth={3} fill="none" />);
    }
  }
  const grid: React.ReactNode[] = [];
  if (gameId === 'connectFour') {
    for (let i = 0; i < w * h; i++) if (board[i] === 0) grid.push(<Circle key={`e${i}`} cx={cx(i % w)} cy={cx(Math.floor(i / w))} r={cell * 0.38} fill={theme.grid} />);
  } else if (gameId === 'ticTacToe') {
    for (let i = 1; i < w; i++) { grid.push(<Line key={`v${i}`} x1={i * cell} y1={cell * 0.1} x2={i * cell} y2={bh - cell * 0.1} stroke={theme.grid} strokeWidth={4} strokeLinecap="round" />); grid.push(<Line key={`g${i}`} x1={cell * 0.1} y1={i * cell} x2={bw - cell * 0.1} y2={i * cell} stroke={theme.grid} strokeWidth={4} strokeLinecap="round" />); }
  } else {
    for (let i = 0; i < w; i++) grid.push(<Line key={`v${i}`} x1={cx(i)} y1={cx(0)} x2={cx(i)} y2={cx(h - 1)} stroke={theme.grid} strokeWidth={1.2} />);
    for (let i = 0; i < h; i++) grid.push(<Line key={`g${i}`} x1={cx(0)} y1={cx(i)} x2={cx(w - 1)} y2={cx(i)} stroke={theme.grid} strokeWidth={1.2} />);
  }
  return (
    <Svg width={bw} height={bh} accessibilityLabel="Replay board">
      <Rect x={0} y={0} width={bw} height={bh} rx={14} fill={gameId === 'connectFour' ? theme.surface : theme.surface} />
      {grid}
      {pieces}
    </Svg>
  );
}

/** Read-only review of the last finished match: step through every move of every round. Nothing here can change the result. */
export function MatchReplayScreen({ navigation, route }: RootScreenProps<'MatchReplay'>) {
  const { gameId } = route.params;
  const record = useBoardGameStore(s => s.replays[gameId] ?? null);
  const [round, setRound] = useState(0);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const { width } = useWindowDimensions();
  const frames = useMemo(() => (record ? replayFrames(record, round) : null), [record, round]);
  const total = frames?.steps.length ?? 0;
  useEffect(() => {
    if (!playing) return undefined;
    const t = setInterval(() => setStep(s => { if (s >= total) { setPlaying(false); return s; } return s + 1; }), 750);
    return () => clearInterval(t);
  }, [playing, total]);
  const themes = THEMES[gameId] ?? TTT_THEMES;
  const theme = record ? themes.find(t => t.id === record.theme) ?? themes[0] : themes[0];
  if (!record || !frames) {
    return (
      <ScreenContainer testID="match-replay-screen">
        <AppHeader title="Review match" onBack={navigation.goBack} />
        <Text style={styles.empty} testID="replay-empty">{record ? 'This match record is damaged and cannot be shown.' : 'There is no finished match to review yet.'}</Text>
      </ScreenContainer>
    );
  }
  const cur = step === 0 ? null : frames.steps[step - 1];
  const board = cur ? cur.board : frames.start;
  const info = record.rounds[round];
  const finalStep = step === total;
  const win = finalStep && info.combos.length > 0 ? info.combos.flatMap(c => c.cells) : [];
  const size = Math.min(width - spacing.lg * 2, 460);
  const label = cur ? `${step}. ${record.names[cur.player - 1]}: ${moveNotation(gameId, Math.floor(cur.cell / record.width), cur.cell % record.width, record.height)}` : 'Start position';
  const go = (n: number) => { setPlaying(false); setStep(Math.max(0, Math.min(total, n))); };
  const outcome = info.winner === 0 ? 'Draw' : `${record.names[info.winner - 1]} wins${info.reason === 'timeout' ? ' on time' : ''}`;
  return (
    <ScreenContainer scroll testID="match-replay-screen">
      <AppHeader title="Review match" onBack={navigation.goBack} />
      {record.rounds.length > 1 ? (
        <View style={styles.rounds}>
          {record.rounds.map((_, i) => (
            <Pressable key={i} testID={`replay-round-${i}`} accessibilityRole="button" accessibilityState={{ selected: i === round }} onPress={() => { setRound(i); setStep(0); setPlaying(false); }} style={[styles.chip, i === round && styles.chipOn]}>
              <Text style={styles.chipText}>Round {i + 1}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <View style={styles.boardWrap}>
        <ReplayBoard gameId={gameId} theme={theme} w={record.width} h={record.height} board={board} last={cur?.cell ?? -1} win={win} size={size} />
      </View>
      <Text style={styles.label} testID="replay-label">{label}</Text>
      <Text style={styles.sub} testID="replay-outcome">{finalStep ? outcome : `Move ${step} of ${total}`}</Text>
      <View style={styles.controls}>
        <Pressable testID="replay-first" accessibilityRole="button" accessibilityLabel="First move" style={styles.btn} onPress={() => go(0)}><Text style={styles.btnText}>⏮</Text></Pressable>
        <Pressable testID="replay-prev" accessibilityRole="button" accessibilityLabel="Previous move" style={styles.btn} onPress={() => go(step - 1)}><Text style={styles.btnText}>◀</Text></Pressable>
        <Pressable testID="replay-play" accessibilityRole="button" accessibilityLabel={playing ? 'Pause' : 'Play'} style={[styles.btn, styles.btnWide]} onPress={() => { if (step >= total) setStep(0); setPlaying(p => !p); }}><Text style={styles.btnText}>{playing ? 'Pause' : 'Play'}</Text></Pressable>
        <Pressable testID="replay-next" accessibilityRole="button" accessibilityLabel="Next move" style={styles.btn} onPress={() => go(step + 1)}><Text style={styles.btnText}>▶</Text></Pressable>
        <Pressable testID="replay-last" accessibilityRole="button" accessibilityLabel="Last move" style={styles.btn} onPress={() => go(total)}><Text style={styles.btnText}>⏭</Text></Pressable>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  empty: { ...typography.body, color: colors.textMuted, textAlign: 'center', marginTop: spacing.xxl },
  rounds: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap', justifyContent: 'center', marginBottom: spacing.md },
  chip: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.border },
  chipOn: { borderColor: colors.accent, backgroundColor: colors.cardRaised },
  chipText: { color: colors.text, fontWeight: '800' },
  boardWrap: { alignItems: 'center', marginVertical: spacing.md },
  label: { ...typography.body, color: colors.text, textAlign: 'center', fontWeight: '800' },
  sub: { ...typography.body, color: colors.textMuted, textAlign: 'center', marginTop: 2 },
  controls: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm, marginTop: spacing.lg },
  btn: { minWidth: 54, minHeight: 50, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md },
  btnWide: { minWidth: 92 },
  btnText: { color: colors.text, fontWeight: '900', fontSize: 16 },
});
