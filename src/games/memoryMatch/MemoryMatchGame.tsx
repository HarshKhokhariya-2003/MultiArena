import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Animated, AppState, BackHandler, Easing, ScrollView, StyleSheet, Text, Vibration, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { GameScreenProps, MatchSummary } from '../registry/gameTypes';
import { colorValue } from '../../constants/players';
import { getSoundEngine } from '../shared/audio/SoundEngine';
import type { SoundId } from '../shared/audio/SoundIds';
import { SeededRandom } from '../shared/ai/SeededRandom';
import { Pill, Sheet, UI, formatClock } from '../shared/premiumBoard/MatchUi';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { useCasualStore } from '../../stores/useCasualStore';
import { getCollection } from './CardArt';
import { getEnv } from './MemoryEnvironments';
import type { CardFace } from './CardArtTypes';
import { AI_PROFILES, AiMemory, chooseFirst, chooseSecond, thinkMs } from './MemoryAI';
import { CHALLENGES, CHALLENGE_COUNT, challengeAt, challengeEngineConfig, describeChallenge } from './MemoryChallenges';
import { BOARDS, MODE_LABEL, engineConfigFor, parseMemoryOptions } from './MemoryConfig';
import { MemoryEngine, parseSave, seededOrder } from './MemoryEngine';
import { MemoryScheduler } from './MemoryScheduler';
import type { EndReason, ResolveResult } from './MemoryTypes';
import { MemoryBoard, SHAKE_MS, type MemoryBoardHandle } from './components/MemoryBoard';
import { MemoryHUD } from './components/MemoryHUD';

type Sheets = null | 'menu' | 'rules' | 'quit' | 'restore' | 'result';
const SAVE_KEY = 'memory';
const TICK_MS = 50;

const RULES = [
  'Tap a card to flip it, then tap a second card.',
  'Two cards with the same picture are a pair: you score and the pair is collected.',
  'Cards that do not match turn back over. Remember where they are.',
  'In a two-player game a match lets you go again (or passes the turn if the setup says so). Most pairs wins.',
  'Time Attack: collect as many pairs as you can before the clock ends. Limited Moves: clear the board within the tries. Preview: study the cards first.',
];

export default function MemoryMatchGame(props: GameScreenProps) {
  const { mode, difficulty, options, player1, player2, onExit, onFinish } = props;
  const settings = useMemo(() => parseMemoryOptions(options, difficulty), [options, difficulty]);
  const insets = useSafeAreaInsets();
  const sfx = useSettingsStore(s => s.sound); const haptics = useSettingsStore(s => s.haptics);
  const quality = useSettingsStore(s => s.graphicsQuality); const lowEffects = useSettingsStore(s => s.lowEffects); const reduceMotion = useSettingsStore(s => s.reduceMotion);
  const records = useCasualStore(s => s.records);
  const lowQuality = quality === 'low' || lowEffects;

  const vsAi = mode === 'ai' && settings.mode === 'versus';
  const versus = settings.mode === 'versus';
  const progressive = settings.mode === 'progressive';
  const names: [string, string] = [player1.name, mode === 'ai' ? 'Computer' : player2.name];
  const c1 = colorValue(player1.color); const c2raw = mode === 'ai' ? '#FF6B5E' : colorValue(player2.color);
  const colors: [string, string] = [c1, c2raw === c1 ? '#3BA3FF' : c2raw];
  const collection = useMemo(() => getCollection(settings.collection), [settings.collection]);
  const env = useMemo(() => getEnv(settings.env), [settings.env]);
  const sig = `${settings.mode}|${mode}|${progressive ? 'ladder' : settings.board}|${settings.collection}|${settings.turnRule}|${settings.level}|${settings.timeLimitSec}|${settings.moveLimit}`;

  // ---- refs and state ----
  const [, bump] = useReducer((x: number) => x + 1, 0);
  const board = useRef<MemoryBoardHandle>(null);
  const engineRef = useRef<MemoryEngine | null>(null);
  const aiMem = useRef<AiMemory | null>(null);
  const aiRng = useRef(new SeededRandom(1));
  const aiFirst = useRef<{ index: number; identity: number } | null>(null);
  const sched = useRef(new MemoryScheduler());
  const busy = useRef(false); const running = useRef(false); const finished = useRef(false); const reported = useRef(false);
  const sheetRef = useRef<Sheets>(null); const startedAt = useRef(Date.now());
  const level = useRef(0); const lastSec = useRef(-1);
  const [sheet, setSheetState] = useState<Sheets>(null);
  const setSheet = (s: Sheets) => { sheetRef.current = s; setSheetState(s); };
  const [grid, setGrid] = useState(() => { const b = BOARDS[settings.board]; return { rows: b.rows, cols: b.cols, seed: 1 }; });
  const [countdown, setCountdown] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [hudH, setHudH] = useState(0);
  const [phaseUi, setPhaseUi] = useState<'idle' | 'preview' | 'playing' | 'over'>('idle');
  const [recordFlags, setRecordFlags] = useState<{ time: boolean; attempts: boolean }>({ time: false, attempts: false });
  const [resultNote, setResultNote] = useState('');
  const live = useRef({ sfx, haptics, reduceMotion, onFinish, onExit });
  live.current = { sfx, haptics, reduceMotion, onFinish, onExit };

  const faces = useMemo<CardFace[]>(() => {
    const n = (grid.rows * grid.cols) / 2; const all = collection.faces;
    const order = seededOrder(all.length, grid.seed + 0x51ed);
    return Array.from({ length: n }, (_, i) => all[order[i % all.length]]);
  }, [grid, collection]);

  const play = useCallback((id: SoundId, vol = 1) => { if (live.current.sfx) getSoundEngine().play(id, vol); }, []);
  const buzz = useCallback((ms: number) => { if (live.current.haptics) Vibration.vibrate(ms); }, []);
  const say = useCallback((text: string, ms = 1300) => {
    setToast(text);
    sched.current.after(ms, () => setToast(t => (t === text ? null : t)));
  }, []);
  const flipMs = () => (live.current.reduceMotion ? 200 : 380);

  // ---- persistence ----
  const persist = useCallback(() => {
    const e = engineRef.current;
    if (!e || finished.current || !e.isStable()) return;
    const data = e.save(sig, { ai: aiMem.current ? aiMem.current.toSave() : null, challenge: level.current, now: Date.now() });
    if (data) useCasualStore.getState().setSave(SAVE_KEY, data);
  }, [sig]);
  const clearSave = () => useCasualStore.getState().setSave(SAVE_KEY, null);

  // ---- finishing ----
  const finishGame = useCallback((reason: EndReason) => {
    const e = engineRef.current; if (!e || finished.current) return;
    finished.current = true; running.current = false; busy.current = true;
    clearSave();
    const o = e.outcome();
    const store = useCasualStore.getState();
    let time = false; let tries = false;
    const timeSec = Math.round(e.clockMs / 100) / 10;
    if (o?.completed && !versus) {
      const key = `memory.${settings.mode}.${progressive ? challengeAt(level.current).board : settings.board}`;
      time = store.setRecord(`${key}.time`, timeSec, true);
      tries = store.setRecord(`${key}.attempts`, e.attemptsBy[0], true);
    }
    if (progressive && o?.completed) store.raiseProgress('memory.level', level.current);
    setRecordFlags({ time, attempts: tries });
    setResultNote(reason === 'timeout' ? (versus ? '' : `Time is up: ${e.scores[0]} of ${e.pairs} pairs.`) : reason === 'moves' ? `Out of tries: ${e.scores[0]} of ${e.pairs} pairs.` : '');
    play('mmDone', 0.9);
    setPhaseUi('over');
    sched.current.after(850, () => {
      if (o?.completed) board.current?.celebrate();
      const w = o?.winner;
      play(versus ? (vsAi ? (w === 0 ? 'win' : w === 'draw' ? 'button' : 'lose') : 'win') : (o?.completed ? 'win' : 'lose'), 0.8);
    });
    sched.current.after(1900, () => { bump(); setSheet('result'); });
    bump();
  }, [play, progressive, settings.board, settings.mode, versus, vsAi]);

  // ---- turn flow ----
  const afterTurn = useCallback((res: ResolveResult) => {
    const e = engineRef.current; if (!e) return;
    aiMem.current?.endTurn(aiRng.current);
    if (res.ended) { sched.current.after(res.match ? 600 : SHAKE_MS, () => finishGame(res.ended as EndReason)); return; }
    sched.current.after(res.match ? 320 : 300, () => {
      busy.current = false;
      const eng = engineRef.current; if (!eng || eng.over) return;
      persist();
      if (versus) {
        const who = eng.current;
        if (res.match && who === res.seat) say(vsAi ? (who === 0 ? 'Pair! Go again' : 'Computer found a pair') : `Pair! ${names[who]} goes again`, 1100);
        else if (who !== res.seat) say(vsAi ? (who === 0 ? 'Your turn' : "Computer's turn") : `${names[who]}'s turn`, 1100);
      }
      bump();
      if (vsAi && eng.current === 1) scheduleAi();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finishGame, persist, say, versus, vsAi]);

  const applyResolution = useCallback((res: ResolveResult) => {
    const e = engineRef.current; if (!e) return;
    const ident = [e.cards[res.a].identity, e.cards[res.b].identity];
    if (res.match) {
      board.current?.collect([res.a, res.b], ident, collection.accent);
      aiMem.current?.discard([res.a, res.b]);
      play('mmMatch', 0.9); buzz(14);
      if (res.streak >= 2) play('mmCombo', 0.8);
    } else {
      board.current?.shake([res.a, res.b]);
      play('mmMiss', 0.8);
      board.current?.flip(res.a, false, undefined, SHAKE_MS - 60);
      board.current?.flip(res.b, false, undefined, SHAKE_MS - 60);
    }
    bump();
    afterTurn(res);
  }, [afterTurn, buzz, collection.accent, play]);

  const resolveNow = useCallback(() => {
    const e = engineRef.current; if (!e || e.over) return;
    const res = e.resolve(); if (!res) return;
    applyResolution(res);
  }, [applyResolution]);

  const doSelect = useCallback((i: number): boolean => {
    const e = engineRef.current; if (!e) return false;
    const r = e.select(i); if (!r.ok) return false;
    board.current?.flip(i, true, r.identity);
    play('mmSelect', 0.7); play('mmFlip', 0.7);
    aiMem.current?.observe(r.index, r.identity);
    if (r.stage === 'first') aiFirst.current = { index: r.index, identity: r.identity };
    if (r.stage === 'second' && r.pair) {
      busy.current = true;
      sched.current.after(flipMs() + (r.pair.match ? 90 : 420), resolveNow);
    }
    bump();
    return true;
  }, [play, resolveNow]);

  function scheduleAi() {
    const e = engineRef.current; const mem = aiMem.current; if (!e || !mem) return;
    const prof = AI_PROFILES[settings.level];
    sched.current.after(thinkMs(prof, aiRng.current), () => {
      const eng = engineRef.current; if (!eng || eng.over || eng.current !== 1 || eng.resolving) return;
      const first = chooseFirst(mem, { available: eng.faceDownIndices() }, aiRng.current);
      board.current?.ping(first);
      sched.current.after(260, () => {
        if (!doSelect(first)) return;
        sched.current.after(flipMs() + Math.round(thinkMs(prof, aiRng.current) * 0.7), () => {
          const eng2 = engineRef.current; const f = aiFirst.current;
          if (!eng2 || eng2.over || !f || eng2.firstIndex !== f.index) return;
          const second = chooseSecond(mem, { available: eng2.faceDownIndices() }, f.index, f.identity, aiRng.current);
          board.current?.ping(second);
          sched.current.after(240, () => { doSelect(second); });
        });
      });
    });
  }

  const onTap = useCallback((i: number) => {
    const e = engineRef.current;
    if (!e || sheetRef.current !== null || !running.current || busy.current || e.phase !== 'playing') return;
    if (vsAi && e.current === 1) return;
    doSelect(i);
  }, [doSelect, vsAi]);

  // ---- game start / restore ----
  const startGame = useCallback((opts?: { restore?: MemoryEngine; saveAi?: ReturnType<typeof parseSave>; challenge?: number }) => {
    sched.current.reset();
    busy.current = true; running.current = false; finished.current = false; reported.current = false; aiFirst.current = null; lastSec.current = -1;
    startedAt.current = Date.now();
    setSheet(null); setToast(null); setRecordFlags({ time: false, attempts: false }); setResultNote('');
    const lvl = progressive ? Math.min(CHALLENGE_COUNT, Math.max(1, opts?.challenge ?? (useCasualStore.getState().progress['memory.level'] ?? 0) + 1)) : 0;
    level.current = lvl;
    const seed = opts?.restore ? opts.restore.config.seed : Math.floor(Math.random() * 2147483000) + 1;
    const cfg = progressive ? challengeEngineConfig(challengeAt(lvl), seed) : engineConfigFor(settings, seed);
    const engine = opts?.restore ?? new MemoryEngine(cfg);
    engineRef.current = engine;
    aiRng.current = new SeededRandom((seed + 0x9e3779b1) % 4294967296);
    aiMem.current = vsAi ? new AiMemory(AI_PROFILES[settings.level]) : null;
    if (aiMem.current && opts?.saveAi?.ai) aiMem.current.loadSave(opts.saveAi.ai);
    setGrid({ rows: engine.config.rows, cols: engine.config.cols, seed });
    setPhaseUi('idle');
    const gap = live.current.reduceMotion ? 380 : 620;
    const ids = engine.cards.map(c => (c.state === 'matched' ? c.identity : -1));
    sched.current.after(40, () => { if (opts?.restore) board.current?.restore(ids); else board.current?.deal(); bump(); });
    const steps: Array<[string, SoundId]> = [['3', 'countdown'], ['2', 'countdown'], ['1', 'countdown'], ['GO!', 'go']];
    steps.forEach(([label, snd], k) => sched.current.after(220 + k * gap, () => { setCountdown(label); play(snd, 0.8); }));
    sched.current.after(220 + 4 * gap, () => {
      setCountdown(null);
      const e = engineRef.current; if (!e) return;
      busy.current = false; running.current = true;
      if (e.phase === 'preview') {
        e.cards.forEach((c, i) => { board.current?.flip(i, true, c.identity, i * 40); aiMem.current?.observe(i, c.identity); });
        setPhaseUi('preview');
      } else { setPhaseUi('playing'); persist(); }
      bump();
    });
    bump();
  }, [persist, play, progressive, settings, vsAi]);

  // mount: offer to continue a saved game
  useEffect(() => {
    const saved = parseSave(useCasualStore.getState().saves[SAVE_KEY]);
    if (saved && saved.sig === sig) {
      setGrid({ rows: saved.config.rows, cols: saved.config.cols, seed: saved.config.seed });
      setSheet('restore');
    } else {
      if (useCasualStore.getState().saves[SAVE_KEY] !== undefined) clearSave();
      startGame();
    }
    const sc = sched.current;
    return () => { sc.reset(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const acceptRestore = () => {
    const raw = useCasualStore.getState().saves[SAVE_KEY]; const parsed = parseSave(raw); const eng = MemoryEngine.restore(raw);
    if (!parsed || !eng) { clearSave(); startGame(); return; }
    startGame({ restore: eng, saveAi: parsed, challenge: parsed.challenge });
  };
  const declineRestore = () => { clearSave(); startGame(); };

  // ---- clock ----
  useEffect(() => {
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now(); const dt = Math.min(250, now - last); last = now;
      if (sheetRef.current !== null) return;
      sched.current.advance(dt);
      const e = engineRef.current;
      if (!e || !running.current || e.over) return;
      const t = e.tick(dt);
      if (t.previewEnded) { e.cards.forEach((_, i) => board.current?.flip(i, false, undefined, i * 25)); setPhaseUi('playing'); persist(); bump(); }
      if (t.autoResolved) applyResolution(t.autoResolved);
      if (t.ended && !finished.current) { finishGame(t.ended); }
      const sec = Math.floor((e.timeLeftMs ?? e.clockMs) / 1000);
      if (sec !== lastSec.current) { lastSec.current = sec; if (e.timeLeftMs !== null && sec < 6 && sec >= 0 && e.phase === 'playing') play('qtTick', 0.3); bump(); }
    }, TICK_MS);
    return () => clearInterval(id);
  }, [applyResolution, finishGame, persist, play]);

  // ---- lifecycle ----
  const pause = useCallback(() => { if (sheetRef.current === null) setSheet('menu'); }, []);
  const resume = useCallback(() => setSheet(null), []);
  useEffect(() => {
    const sub = AppState.addEventListener('change', st => { if (st !== 'active') { persist(); if (sheetRef.current === null) setSheet('menu'); } });
    return () => sub.remove();
  }, [persist]);
  const exitMatch = useCallback(() => { persist(); sched.current.reset(); live.current.onExit(); }, [persist]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const s = sheetRef.current;
      if (s === 'result') { exitMatch(); return true; }
      if (s === 'restore') { live.current.onExit(); return true; }
      if (s === 'menu') { resume(); return true; }
      if (s !== null) { setSheet('menu'); return true; }
      pause(); return true;
    });
    return () => sub.remove();
  }, [exitMatch, pause, resume]);

  const restart = () => { clearSave(); startGame({ challenge: progressive ? level.current : undefined }); };
  const nextChallenge = () => startGame({ challenge: Math.min(CHALLENGE_COUNT, level.current + 1) });
  const toResults = () => {
    const e = engineRef.current; if (!e) { live.current.onExit(); return; }
    const o = e.outcome();
    const winner: 'p1' | 'p2' | 'draw' = o?.winner === 0 ? 'p1' : o?.winner === 1 ? 'p2' : o?.winner === 'draw' ? 'draw' : 'p2';
    const att = e.attemptsBy[0];
    const summary: MatchSummary = {
      winner, scores: [e.scores[0], e.scores[1]], roundsWon: [winner === 'p1' ? 1 : 0, winner === 'p2' ? 1 : 0], roundCount: 1,
      durationSec: Math.max(1, Math.round((Date.now() - startedAt.current) / 1000)), reason: o?.reason === 'timeout' ? 'time' : 'score',
      stats: { pairs: e.scores[0], attempts: att, accuracy: att > 0 ? e.scores[0] / att : 0, longestStreak: e.longest[0], timeSec: Math.round(e.clockMs / 100) / 10 },
    };
    if (reported.current) return;
    reported.current = true;
    if (live.current.onFinish) live.current.onFinish(winner, summary); else live.current.onExit();
  };

  // ---- render ----
  const e = engineRef.current;
  const timeLeft = e?.timeLeftMs ?? null;
  const timeLabel = !e || versus ? null : timeLeft !== null ? formatClock(timeLeft) : formatClock(e.clockMs);
  const badge = progressive ? `Level ${level.current}/${CHALLENGE_COUNT}` : versus ? BOARDS[settings.board].label : `${MODE_LABEL[settings.mode]}`;
  const status = vsAi && e?.current === 1 ? 'Thinking' : 'Your turn';
  const result = (() => {
    const o = e?.outcome(); if (!e || !o) return { title: '', line: '' };
    if (versus) {
      const t = o.winner === 'draw' ? 'It is a draw' : vsAi ? (o.winner === 0 ? 'You win!' : 'Computer wins') : `${names[o.winner === 0 ? 0 : 1]} wins!`;
      return { title: t, line: `${names[0]} ${e.scores[0]} - ${e.scores[1]} ${names[1]}` };
    }
    return { title: o.completed ? (progressive ? `Level ${level.current} cleared!` : 'Board cleared!') : o.reason === 'timeout' ? "Time's up" : 'Out of tries', line: resultNote || `${e.scores[0]} of ${e.pairs} pairs` };
  })();
  const att = e?.attemptsBy[0] ?? 0;
  const accuracy = e && att > 0 ? Math.round((e.scores[0] / att) * 100) : 0;
  const hasNext = progressive && !!e?.outcome()?.completed && level.current < CHALLENGE_COUNT;
  const best = e && !versus ? records[`memory.${settings.mode}.${progressive ? challengeAt(level.current).board : settings.board}.time`] : undefined;

  return (
    <View style={[s.root, { backgroundColor: env.board }]} testID="mm-screen">
      <MemoryBoard ref={board} testID="mm-board" rows={grid.rows} cols={grid.cols} faces={faces} collection={collection} env={env} lowQuality={lowQuality} reduceMotion={reduceMotion}
        insetTop={hudH} insetBottom={Math.max(insets.bottom, 6) + 6} disabled={sheet !== null} onTap={onTap} />
      <View style={[s.hud, { paddingTop: insets.top + 4 }]} pointerEvents="box-none" onLayout={ev => setHudH(Math.ceil(ev.nativeEvent.layout.height) + 2)}>
        <MemoryHUD versus={versus} names={names} colors={colors} scores={e ? [e.scores[0], e.scores[1]] : [0, 0]} current={e?.current ?? 0} status={status}
          pairsLeft={e ? e.remainingPairs : 0} attempts={e?.attempts ?? 0} movesLeft={e?.movesLeft ?? null} timeLabel={timeLabel} timeUrgent={timeLeft !== null && timeLeft < 10000}
          streak={e ? e.streak[e.current] : 0} badge={badge} onPause={pause} />
        {progressive && e ? <Text style={s.challenge} numberOfLines={1} testID="mm-challenge">{CHALLENGES[level.current - 1].title}: {describeChallenge(CHALLENGES[level.current - 1])}</Text> : null}
      </View>
      {toast ? <View style={s.toast} pointerEvents="none" testID="mm-toast"><Text style={s.toastText}>{toast}</Text></View> : null}
      {countdown ? <Countdown label={countdown} /> : null}
      {phaseUi === 'preview' && sheet === null ? (
        <View style={[s.bottom, { bottom: Math.max(insets.bottom, 6) + 6 }]} pointerEvents="box-none">
          <View style={s.previewTag} pointerEvents="none"><Text style={s.previewText} testID="mm-preview-note">{`Memorise the cards: ${Math.max(0, Math.ceil((e?.previewLeftMs ?? 0) / 1000))}s`}</Text></View>
          <Pill testID="mm-skip-preview" label="I am ready" primary onPress={() => { const eng = engineRef.current; if (!eng || eng.phase !== 'preview') return; eng.endPreview(); eng.cards.forEach((_, i) => board.current?.flip(i, false, undefined, i * 25)); setPhaseUi('playing'); persist(); bump(); }} />
        </View>
      ) : null}

      {sheet === 'menu' ? (
        <Sheet title="Paused" testID="mm-menu-sheet">
          <Pill testID="mm-resume" label="Resume" primary onPress={resume} />
          <Pill testID="mm-restart" label="Restart" onPress={restart} />
          <Pill testID="mm-rules" label="Rules" onPress={() => setSheet('rules')} />
          <Pill testID="mm-quit" label="Quit" onPress={() => setSheet('quit')} />
        </Sheet>
      ) : null}
      {sheet === 'rules' ? (
        <Sheet title="How to play" testID="mm-rules-sheet">
          <ScrollView style={s.rulesScroll}>{RULES.map((r, i) => <Text key={i} style={s.body}>{`${i + 1}. ${r}`}</Text>)}</ScrollView>
          <Pill testID="mm-rules-back" label="Back" primary onPress={() => setSheet('menu')} />
        </Sheet>
      ) : null}
      {sheet === 'quit' ? (
        <Sheet title="Leave this game?" testID="mm-quit-sheet">
          <Text style={s.body}>Your progress is saved so you can continue it next time.</Text>
          <Pill testID="mm-quit-yes" label="Leave" primary onPress={exitMatch} />
          <Pill testID="mm-quit-no" label="Keep playing" onPress={() => setSheet('menu')} />
        </Sheet>
      ) : null}
      {sheet === 'restore' ? (
        <Sheet title="Continue your game?" testID="mm-restore-sheet">
          <Text style={s.body}>You left a game unfinished.</Text>
          <Pill testID="mm-restore-yes" label="Continue" primary onPress={acceptRestore} />
          <Pill testID="mm-restore-no" label="New game" onPress={declineRestore} />
        </Sheet>
      ) : null}
      {sheet === 'result' && e ? (
        <Sheet title={result.title} testID="mm-result">
          <Text style={s.body} testID="mm-result-line">{result.line}</Text>
          <View style={s.stats}>
            <ResultStat label="Pairs" value={`${e.scores[0]}`} id="pairs" />
            <ResultStat label="Tries" value={`${att}`} id="attempts" />
            <ResultStat label="Accuracy" value={`${accuracy}%`} id="accuracy" />
            <ResultStat label="Time" value={formatClock(e.clockMs)} id="time" />
            <ResultStat label="Best streak" value={`${e.longest[0]}`} id="streak" />
          </View>
          {recordFlags.time || recordFlags.attempts ? <Text style={s.record} testID="mm-record">{recordFlags.time && recordFlags.attempts ? 'New records: time and tries!' : recordFlags.time ? 'New best time!' : 'New fewest tries!'}</Text>
            : best !== undefined && !versus && e.outcome()?.completed ? <Text style={s.body}>{`Best time ${formatClock(best * 1000)}`}</Text> : null}
          <Pill testID="mm-result-again" label={progressive && !e.outcome()?.completed ? 'Retry level' : 'Play again'} primary={!hasNext} onPress={restart} />
          {hasNext ? <Pill testID="mm-result-next" label="Next challenge" primary onPress={nextChallenge} /> : null}
          <Pill testID="mm-result-done" label="Results and stats" onPress={toResults} />
          <Pill testID="mm-result-exit" label="Choose another game" onPress={exitMatch} />
        </Sheet>
      ) : null}
    </View>
  );
}

function ResultStat({ label, value, id }: { label: string; value: string; id: string }) {
  return (
    <View style={s.rs} testID={`mm-result-${id}`} accessibilityLabel={`${label} ${value}`}>
      <Text style={s.rsValue}>{value}</Text>
      <Text style={s.rsLabel}>{label}</Text>
    </View>
  );
}

function Countdown({ label }: { label: string }) {
  const scale = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    scale.setValue(0.4);
    Animated.timing(scale, { toValue: 1, duration: 320, easing: Easing.out(Easing.back(2)), useNativeDriver: true }).start();
  }, [label, scale]);
  return (
    <View style={s.countWrap} pointerEvents="none" testID="mm-countdown">
      <Animated.Text style={[s.countText, { transform: [{ scale }] }]}>{label}</Animated.Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  hud: { position: 'absolute', top: 0, left: 0, right: 0 },
  challenge: { color: UI.text, fontSize: 11, fontWeight: '800', textAlign: 'center', marginTop: 4, textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 3 },
  toast: { position: 'absolute', alignSelf: 'center', top: '46%', backgroundColor: 'rgba(23,18,33,0.92)', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 9, borderWidth: 2, borderColor: UI.accent },
  toastText: { color: UI.text, fontWeight: '900', fontSize: 15 },
  countWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  countText: { color: '#FFFFFF', fontSize: 92, fontWeight: '900', textShadowColor: 'rgba(0,0,0,0.75)', textShadowRadius: 12, textShadowOffset: { width: 0, height: 4 } },
  bottom: { position: 'absolute', left: 24, right: 24, alignItems: 'center' },
  previewTag: { backgroundColor: 'rgba(23,18,33,0.9)', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 6 },
  previewText: { color: UI.text, fontWeight: '800', fontSize: 13 },
  rulesScroll: { maxHeight: 260 },
  body: { color: UI.muted, fontSize: 14, lineHeight: 20, marginBottom: 8 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  rs: { backgroundColor: UI.card2, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, minWidth: 64, alignItems: 'center' },
  rsValue: { color: UI.text, fontWeight: '900', fontSize: 18 },
  rsLabel: { color: UI.muted, fontWeight: '700', fontSize: 10 },
  record: { color: UI.accent, fontWeight: '900', fontSize: 15, marginBottom: 6 },
});
