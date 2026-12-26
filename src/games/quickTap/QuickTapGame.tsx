import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, BackHandler, Pressable, ScrollView, StyleSheet, Text, Vibration, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { GameScreenProps, MatchSummary } from '../registry/gameTypes';
import { getSoundEngine } from '../shared/audio/SoundEngine';
import type { SoundId } from '../shared/audio/SoundIds';
import { Pill, Sheet, UI } from '../shared/premiumBoard/MatchUi';
import { useCasualStore } from '../../stores/useCasualStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { colorValue } from '../../constants/players';
import { logInputStats, resetInputStats } from './InputProbe';
import { CHALLENGE_LEVELS, describeStage, findChallenge, starsForLevel, starsForStage, unlockedLevel, type ChallengeLevel, type StageMetrics } from './QuickTapChallenges';
import { QT_ENV_LABEL, QT_LEVEL_LABEL, QT_MODE_LABEL, effectiveDuration, parseQuickTapOptions } from './QuickTapConfig';
import { QuickTapEngine, stageMetrics, type StageSetup } from './QuickTapEngine';
import { QT_RULES } from './QuickTapRules';
import { LEVEL_PROGRESS_KEY, buildMatchSummary, flushReactions, starsKey, storeChallenge, storeRecords, totalStars } from './QuickTapSupport';
import { perfNow } from './ReactionTimer';
import type { ModeCore, OpponentKind, Owner, PlayMode, QtEvent } from './QuickTapTypes';
import { QuickTapView } from './components/QuickTapView';
import { ENV_BASE } from './components/QuickTapEnvArt';

type Ui = 'levels' | 'playing' | 'paused' | 'stageIntro' | 'result';
type Sheetname = 'menu' | 'rules' | null;
type ResultInfo = {
  title: string;
  lines: string[];
  fresh: string[];
  summary: MatchSummary;
  stars?: 0 | 1 | 2 | 3;
  passed?: boolean;
};

const randomSeed = (): number => (Math.floor(Math.random() * 0x7fffffff) + (Date.now() & 0xffff)) >>> 0;
const fmt = (v: number): string => `${Math.round(v)}`;

export default function QuickTapScreen(props: GameScreenProps) {
  const { mode, difficulty, options, player1, player2, onExit, onFinish } = props;
  const opts = useMemo(() => parseQuickTapOptions(options, difficulty), [options, difficulty]);
  const insets = useSafeAreaInsets();
  const sfx = useSettingsStore(s => s.sound);
  const haptics = useSettingsStore(s => s.haptics);
  const quality = useSettingsStore(s => s.graphicsQuality);
  const reduce = useSettingsStore(s => s.reduceMotion);
  const calm = opts.motion === 'quick' || reduce;
  const challenge = opts.mode === 'challenge';
  const progress = useCasualStore(s => s.progress);

  const ai = mode === 'ai';
  const opponent: OpponentKind = challenge ? 'ghost' : ai ? 'ai' : 'human';
  const humans: Owner[] = useMemo(() => (opponent === 'human' ? [0, 1] : [0]), [opponent]);
  const names = useMemo<readonly [string, string]>(() => [player1.name, ai ? 'Computer' : player2.name], [player1.name, player2.name, ai]);
  const colors = useMemo<readonly [string, string]>(() => [colorValue(player1.color), colorValue(player2.color)], [player1.color, player2.color]);

  const [ui, setUi] = useState<Ui>(challenge ? 'levels' : 'playing');
  const uiRef = useRef<Ui>(ui);
  const setUiBoth = (u: Ui) => { uiRef.current = u; setUi(u); };
  const [sheet, setSheet] = useState<Sheetname>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [engine, setEngine] = useState<QuickTapEngine | null>(null);
  const engineRef = useRef<QuickTapEngine | null>(null);
  const [headline, setHeadline] = useState('Get ready');
  const [subline, setSubline] = useState('');
  const [result, setResult] = useState<ResultInfo | null>(null);
  const [introText, setIntroText] = useState('');
  const [levelId, setLevelId] = useState(1);

  const session = useRef(0);
  const finished = useRef(false);
  const sent = useRef(false);
  const startedAt = useRef(0);
  const pausedTotal = useRef(0);
  const pauseStart = useRef(0);
  const cursors = useRef<[number, number]>([0, 0]);
  const stageIdx = useRef(0);
  const stageResults = useRef<StageMetrics[]>([]);
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const sizeRef = useRef(size);
  sizeRef.current = size;

  const play = useCallback((id: SoundId, vol = 1) => { if (sfx) getSoundEngine().play(id, vol); }, [sfx]);
  const buzz = useCallback((ms: number) => { if (haptics) Vibration.vibrate(ms); }, [haptics]);
  const later = useCallback((fn: () => void, ms: number) => {
    const s = session.current;
    const id = setTimeout(() => { timers.current.delete(id); if (session.current === s) fn(); }, ms);
    timers.current.add(id);
  }, []);
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current.clear(); };

  const levelRef = useRef<ChallengeLevel | null>(null);
  const level: ChallengeLevel | null = challenge ? findChallenge(levelId) : null;
  const completed = progress[LEVEL_PROGRESS_KEY] ?? 0;

  const headlineFor = useCallback((m: ModeCore): string => {
    if (m.phase === 'countdown' || m.phase === 'idle') return 'Get ready';
    if (m.kind === 'duel' || m.kind === 'color' || m.kind === 'precision') return `Round ${Math.min(m.round, m.totalRounds)} / ${m.totalRounds}`;
    return QT_MODE_LABEL[m.kind];
  }, []);

  // ---- engine lifecycle ----
  const buildSetup = useCallback((stageOverride?: number): StageSetup => {
    const lv = levelRef.current;
    const stage = lv ? lv.stages[stageOverride ?? stageIdx.current] : undefined;
    const kind: PlayMode = stage ? stage.mode : (opts.mode as PlayMode);
    return { mode: kind, opponent, level: opts.level, rounds: opts.rounds, durationSec: effectiveDuration(kind, opts.duration), falseStart: opts.falseStart, seed: randomSeed(), stage };
  }, [opponent, opts]);

  const launch = useCallback((setup: StageSetup) => {
    const sz = sizeRef.current;
    if (!sz) return;
    session.current++;
    clearTimers();
    engineRef.current?.dispose();
    resetInputStats();
    const eng = new QuickTapEngine(setup, sz.w, sz.h);
    engineRef.current = eng;
    cursors.current = [0, 0];
    finished.current = false;
    sent.current = false;
    setEngine(eng);
    setResult(null);
    setSheet(null);
    setUiBoth('playing');
    const st = setup.stage;
    const lv = levelRef.current;
    setSubline(st ? `${lv ? `Level ${lv.id}${lv.stages.length > 1 ? `  (${stageIdx.current + 1}/${lv.stages.length})` : ''}: ` : ''}${describeStage(st)}` : '');
    setHeadline(lv ? `Level ${lv.id}` : 'Get ready');
    eng.start();
    play('matchStart', 0.7);
  }, [play]);

  const startFresh = useCallback(() => {
    stageIdx.current = 0;
    stageResults.current = [];
    startedAt.current = perfNow();
    pausedTotal.current = 0;
    launch(buildSetup(0));
  }, [buildSetup, launch]);

  // First engine for free play once the surface is measured; challenge waits for a level choice.
  useEffect(() => { if (size && !challenge && !engineRef.current && ui === 'playing') startFresh(); }, [size, challenge, ui, startFresh]);

  useEffect(() => () => { session.current++; clearTimers(); engineRef.current?.dispose(); logInputStats(); }, []);

  const handleSize = useCallback((w: number, h: number) => {
    if (w <= 0 || h <= 0) return;
    setSize(prev => (prev && Math.abs(prev.w - w) < 1 && Math.abs(prev.h - h) < 1 ? prev : { w, h }));
  }, []);

  // A changed surface size (rotation, split screen) restarts the round with a fresh layout: never resize a live measurement.
  const lastSize = useRef<{ w: number; h: number } | null>(null);
  useEffect(() => {
    if (!size) return;
    const prev = lastSize.current;
    lastSize.current = size;
    if (prev && engineRef.current && uiRef.current === 'playing' && (Math.abs(prev.w - size.w) > 1 || Math.abs(prev.h - size.h) > 1)) {
      if (challenge) launch(buildSetup()); else startFresh();
    }
  }, [size]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- pause / background / back ----
  const pause = useCallback(() => {
    const eng = engineRef.current;
    if (!eng || uiRef.current !== 'playing') return;
    eng.pause();
    pauseStart.current = perfNow();
    setUiBoth('paused');
    setSheet('menu');
  }, []);
  const resume = useCallback(() => {
    const eng = engineRef.current;
    if (!eng || uiRef.current !== 'paused') { setSheet(null); return; }
    pausedTotal.current += perfNow() - pauseStart.current;
    eng.resume();
    setSheet(null);
    setUiBoth('playing');
  }, []);
  useEffect(() => {
    const sub = AppState.addEventListener('change', st => { if (st !== 'active') pause(); });
    return () => sub.remove();
  }, [pause]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (uiRef.current === 'levels' || uiRef.current === 'result') { if (uiRef.current === 'result' && challenge) { setUiBoth('levels'); return true; } onExit(); return true; }
      if (uiRef.current === 'paused') { if (sheet === 'rules') setSheet('menu'); else resume(); return true; }
      if (uiRef.current === 'playing') { pause(); return true; }
      return false;
    });
    return () => sub.remove();
  }, [challenge, onExit, pause, resume, sheet]);

  // ---- events: sound, haptics, records, flow ----
  const finishStage = useCallback((eng: QuickTapEngine) => {
    const m = eng.mode;
    const played = (perfNow() - startedAt.current - pausedTotal.current) / 1000;
    const store = useCasualStore.getState();
    flushAll(eng);
    const level = levelRef.current;
    if (level) {
      const sm = stageMetrics(m);
      const stage = level.stages[stageIdx.current];
      stageResults.current[stageIdx.current] = sm;
      const r = starsForStage(stage, sm);
      const lastStage = stageIdx.current + 1 >= level.stages.length;
      if (r > 0 && !lastStage) {
        later(() => { setIntroText(`Stage ${stageIdx.current + 2}: ${level.stages[stageIdx.current + 1].label}`); setUiBoth('stageIntro'); }, 900);
        return;
      }
      const stars = r === 0 ? 0 : starsForLevel(level, stageResults.current);
      storeChallenge(store, level, stars);
      const summary = buildMatchSummary(m, [0], eng.setup.durationSec, played);
      const patched: MatchSummary = { ...summary, winner: stars > 0 ? 'p1' : 'p2' };
      const lines = [`${describeStage(stage)}`, summaryLine(m)];
      later(() => { setResult({ title: stars > 0 ? 'Level cleared' : 'Not this time', lines, fresh: [], summary: patched, stars, passed: stars > 0 }); setUiBoth('result'); play(stars > 0 ? 'win' : 'lose'); }, 900);
      return;
    }
    const summary = buildMatchSummary(m, humans, eng.setup.durationSec, played);
    const fresh = storeRecords(store, m, { mode: eng.setup.mode, signal: opts.signal, durationSec: eng.setup.durationSec, owners: humans });
    const w = summary.winner;
    const title = w === 'draw' ? 'It is a draw' : ai ? (w === 'p1' ? 'You win!' : 'Computer wins') : `${w === 'p1' ? names[0] : names[1]} wins!`;
    later(() => { setResult({ title, lines: [summaryLine(m)], fresh, summary }); setUiBoth('result'); play(w === 'p2' && ai ? 'lose' : 'win'); }, 1100);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [humans, opts.signal, ai, names, later, play]);

  const flushAll = (eng: QuickTapEngine) => {
    const store = useCasualStore.getState();
    for (const o of humans) cursors.current[o] = flushReactions(store, opts.signal, eng.mode.stats[o], cursors.current[o]);
  };

  const onEvents = useCallback((events: QtEvent[]) => {
    const eng = engineRef.current;
    if (!eng) return;
    let over = false;
    let head = false;
    for (const e of events) {
      switch (e.k) {
        case 'tick': play('qtTick', 0.6); break;
        case 'wait': play('qtReady', 0.7); head = true; break;
        // The visual GO frame has already been handed to Skia; the optional audio cue follows it.
        case 'go': if (opts.signal === 'audio') play('qtGo'); break;
        case 'reaction': if (!e.late && (e.who === 0 || opponent === 'human')) { play('qtTap', 0.8); buzz(8); } break;
        case 'tap': if (e.valid && (e.who === 0 || opponent === 'human')) play('qtTap', 0.45); break;
        case 'falseStart': play('qtFalse'); buzz(45); break;
        case 'wrong': play('qtBad', 0.8); buzz(30); break;
        case 'roundEnd': play('qtRound', 0.9); break;
        case 'hit': play(e.combo >= 5 && e.combo % 5 === 0 ? 'qtCombo' : 'qtHit', 0.8); if (e.who === 0) buzz(5); break;
        case 'miss': play('qtBad', 0.35); break;
        case 'distractor': play('qtBad', 0.8); buzz(25); break;
        case 'judge': play(e.j === 'perfect' ? 'qtPerfect' : e.j === 'miss' ? 'qtBad' : 'qtHit', 0.9); break;
        case 'void': case 'replay': head = true; break;
        case 'matchEnd': over = true; break;
        default: break;
      }
    }
    if (head) setHeadline(headlineFor(eng.mode));
    flushAll(eng);
    if (over && !finished.current) { finished.current = true; finishStage(eng); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.signal, opponent, play, buzz, headlineFor, finishStage]);

  // ---- actions ----
  const restart = () => { if (challenge) { stageIdx.current = 0; stageResults.current = []; startedAt.current = perfNow(); pausedTotal.current = 0; launch(buildSetup(0)); } else startFresh(); };
  const nextStage = () => { stageIdx.current += 1; launch(buildSetup(stageIdx.current)); };
  const startLevel = (id: number) => {
    const lv = findChallenge(id);
    if (!lv || id > unlockedLevel(completed)) return;
    levelRef.current = lv;
    setLevelId(id);
    stageIdx.current = 0;
    stageResults.current = [];
    startedAt.current = perfNow();
    pausedTotal.current = 0;
    launch(buildSetup(0));
  };
  const finishToHost = () => {
    if (!result || sent.current) return;
    sent.current = true;
    if (onFinish) onFinish(result.summary.winner, result.summary); else onExit();
  };
  const nextLevel = () => { const lv = levelRef.current; if (lv && lv.id < CHALLENGE_LEVELS.length) startLevel(lv.id + 1); };

  const mid = size ? size.h / 2 : 0;
  const pauseTop = challenge ? 8 : Math.max(0, mid - 17);
  const baseColor = ENV_BASE[opts.env][1];
  const running = ui === 'playing';
  const modeLabel = challenge && level ? `Level ${level.id}: ${level.name}` : QT_MODE_LABEL[opts.mode];
  const ruleLines = QT_RULES[opts.mode];

  return (
    <View style={[styles.root, { backgroundColor: baseColor }]} testID="qt-screen">
      <View style={{ flex: 1, marginTop: insets.top, marginBottom: insets.bottom }}>
        <QuickTapView testID="qt-field" engine={ui === 'levels' ? null : engine} env={opts.env} lowQuality={quality === 'low'} calm={calm} colors={colors} names={names}
          headline={headline} subline={subline} running={running} onSize={handleSize} onEvents={onEvents} />
        {ui !== 'levels' ? (
          <View style={[styles.pauseBtn, { top: pauseTop }]} pointerEvents="box-none">
            <Pressable testID="qt-pause" accessibilityRole="button" accessibilityLabel="Pause" hitSlop={10} style={styles.pauseHit} onPress={pause}>
              <View style={styles.bar} /><View style={styles.bar} />
            </Pressable>
          </View>
        ) : null}
        <Text testID="qt-hud" accessibilityLiveRegion="polite" style={styles.hidden}>{`${modeLabel}. ${headline}. ${subline}`}</Text>
      </View>

      {ui === 'levels' ? (
        <View style={[styles.levels, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8 }]} testID="qt-levels">
          <View style={styles.levelHead}>
            <Pill testID="qt-levels-back" label="Back" onPress={onExit} />
          </View>
          <Text style={styles.levelTitle}>Solo challenges</Text>
          <Text style={styles.levelSub}>{completed} of {CHALLENGE_LEVELS.length} cleared  -  {totalStars(progress)} stars  -  {QT_ENV_LABEL[opts.env]}</Text>
          <ScrollView contentContainerStyle={styles.levelGrid}>
            {CHALLENGE_LEVELS.map(l => {
              const locked = l.id > unlockedLevel(completed);
              const stars = Math.min(3, progress[starsKey(l.id)] ?? 0);
              return (
                <Pressable key={l.id} testID={`qt-level-${l.id}`} accessibilityRole="button" accessibilityState={{ disabled: locked }} accessibilityLabel={`Level ${l.id}, ${l.name}, ${locked ? 'locked' : `${stars} stars`}`}
                  style={[styles.tile, locked && styles.tileLocked, l.id === unlockedLevel(completed) && styles.tileNext]} onPress={locked ? undefined : () => startLevel(l.id)}>
                  <Text style={styles.tileNum}>{l.id}</Text>
                  <Text style={styles.tileName} numberOfLines={1}>{locked ? 'Locked' : l.name}</Text>
                  <Text style={styles.tileStars}>{'\u2605'.repeat(stars)}{'\u2606'.repeat(3 - stars)}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {ui === 'stageIntro' ? (
        <Sheet title="Stage cleared" testID="qt-stage-intro">
          <Text style={styles.body}>{introText}</Text>
          <Pill testID="qt-stage-next" label="Continue" primary onPress={nextStage} />
        </Sheet>
      ) : null}

      {ui === 'paused' && sheet === 'menu' ? (
        <Sheet title="Paused" testID="qt-menu-sheet">
          <Text style={styles.body}>{modeLabel}. A round that was running is restarted when you resume.</Text>
          <Pill testID="qt-resume" label="Resume" primary onPress={resume} />
          <Pill testID="qt-restart" label="Restart" onPress={restart} />
          <Pill testID="qt-rules" label="Rules" onPress={() => setSheet('rules')} />
          <Pill testID="qt-quit" label="Quit" onPress={() => { session.current++; clearTimers(); engineRef.current?.dispose(); onExit(); }} />
        </Sheet>
      ) : null}
      {ui === 'paused' && sheet === 'rules' ? (
        <Sheet title="Rules" testID="qt-rules-sheet">
          {ruleLines.map((r, i) => <Text key={i} style={styles.body}>{`${i + 1}. ${r}`}</Text>)}
          <Pill testID="qt-rules-back" label="Back" primary onPress={() => setSheet('menu')} />
        </Sheet>
      ) : null}

      {ui === 'result' && result ? (
        <Sheet title={result.title} testID="qt-result">
          {result.stars !== undefined ? <Text style={styles.stars} testID="qt-result-stars">{'\u2605'.repeat(result.stars)}{'\u2606'.repeat(3 - result.stars)}</Text> : null}
          {result.fresh.map(f => <Text key={f} style={styles.fresh} testID="qt-new-record">{`New record! ${f}`}</Text>)}
          {result.lines.filter(Boolean).map((l, i) => <Text key={i} style={styles.body}>{l}</Text>)}
          <StatsBlock summary={result.summary} mode={eng2mode(engine)} />
          {challenge ? (
            <>
              {result.passed && level && level.id < CHALLENGE_LEVELS.length ? <Pill testID="qt-next-level" label="Next level" primary onPress={nextLevel} /> : null}
              <Pill testID="qt-again" label={result.passed ? 'Replay level' : 'Try again'} primary={!result.passed} onPress={restart} />
              <Pill testID="qt-levels-btn" label="All levels" onPress={() => { setEngine(null); engineRef.current = null; setUiBoth('levels'); }} />
            </>
          ) : <Pill testID="qt-again" label="Play again" primary onPress={restart} />}
          <Pill testID="qt-results" label="Results and statistics" onPress={finishToHost} />
          <Pill testID="qt-settings" label="Change settings" onPress={onExit} />
          <Pill testID="qt-other" label="Choose another game" onPress={onExit} />
        </Sheet>
      ) : null}
      <Text style={styles.diff} accessibilityElementsHidden importantForAccessibility="no">{ai && !challenge ? QT_LEVEL_LABEL[opts.level] : ''}</Text>
    </View>
  );
}

const eng2mode = (e: QuickTapEngine | null): PlayMode | null => (e ? e.setup.mode : null);

function summaryLine(m: ModeCore): string {
  const r = m.result();
  const s = r.scores;
  if (m.kind === 'duel' || m.kind === 'color') return `Rounds ${r.roundsWon[0]} - ${r.roundsWon[1]}`;
  if (m.kind === 'speed') return `Taps ${s[0]} - ${s[1]}`;
  return `Score ${s[0]} - ${s[1]}`;
}

function StatsBlock({ summary, mode }: { summary: MatchSummary; mode: PlayMode | null }) {
  const st = summary.stats;
  const rows: Array<[string, string]> = [];
  if (st.bestReaction > 0) rows.push(['Best reaction', `${fmt(st.bestReaction)} ms`], ['Average reaction', `${fmt(st.avgReaction)} ms`]);
  if (mode === 'duel' || mode === 'color') rows.push(['False starts', `${st.falseStarts}`]);
  if (mode === 'speed') rows.push(['Taps per second', st.tapsPerSecond.toFixed(1)]);
  if (mode === 'target' || mode === 'precision') rows.push(['Accuracy', `${Math.round(st.targetAccuracy * 100)}%`]);
  if (mode === 'target' || mode === 'precision') rows.push(['Highest combo', `${st.highestCombo}`]);
  return (
    <View style={styles.stats} testID="qt-result-stats">
      {rows.map(([k, v]) => (
        <View key={k} style={styles.statRow}><Text style={styles.statK}>{k}</Text><Text style={styles.statV}>{v}</Text></View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  pauseBtn: { position: 'absolute', left: 10, zIndex: 5 },
  pauseHit: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(10,13,22,0.88)', borderWidth: 2, borderColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  bar: { width: 5, height: 16, borderRadius: 2, backgroundColor: '#FFFFFF' },
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  body: { color: UI.muted, fontSize: 14, lineHeight: 20, marginBottom: 8 },
  stars: { color: UI.accent, fontSize: 34, fontWeight: '900', textAlign: 'center', marginVertical: 4 },
  fresh: { color: UI.good, fontSize: 15, fontWeight: '900', marginBottom: 4 },
  stats: { backgroundColor: UI.card2, borderRadius: 12, paddingHorizontal: 10, marginBottom: 4 },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  statK: { color: UI.muted, fontSize: 13, fontWeight: '700' },
  statV: { color: UI.text, fontSize: 13, fontWeight: '900' },
  levels: { ...StyleSheet.absoluteFill, backgroundColor: UI.bg, paddingHorizontal: 12 },
  levelHead: { flexDirection: 'row', width: 120 },
  levelTitle: { color: UI.text, fontSize: 24, fontWeight: '900' },
  levelSub: { color: UI.muted, fontSize: 12, fontWeight: '700', marginBottom: 8 },
  levelGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 12 },
  tile: { width: '18%', minWidth: 58, flexGrow: 1, minHeight: 74, backgroundColor: UI.card, borderRadius: 14, borderWidth: 2, borderColor: UI.ink, alignItems: 'center', justifyContent: 'center', padding: 4 },
  tileLocked: { opacity: 0.4 },
  tileNext: { borderColor: UI.accent },
  tileNum: { color: UI.text, fontSize: 20, fontWeight: '900' },
  tileName: { color: UI.muted, fontSize: 9, fontWeight: '700' },
  tileStars: { color: UI.accent, fontSize: 11, fontWeight: '900' },
  diff: { position: 'absolute', width: 1, height: 1, opacity: 0 },
});
