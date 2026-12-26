import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { AppState, BackHandler, Pressable, ScrollView, StyleSheet, Text, Vibration, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { Canvas, PaintStyle, Picture, Skia, createPicture } from '@shopify/react-native-skia';
import type { GameScreenProps, MatchSummary } from '../registry/gameTypes';
import { getSoundEngine } from '../shared/audio/SoundEngine';
import type { SoundId } from '../shared/audio/SoundIds';
import { Pill, Sheet, UI } from '../shared/premiumBoard/MatchUi';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { useCasualStore } from '../../stores/useCasualStore';
import { AI_LEVEL_NOTE } from './RPSAI';
import { RPSEngine, type RoundResult } from './RPSEngine';
import { CHOICE_LABEL, outcome as outcomeOf, tallyHistory, verbText, type Choice } from './RPSRules';
import { RPS_SAVE_KEY, buildSummary, configSignature, makeRPSSave, parseRPSOptions, restoreRPS } from './RPSSupport';
import type { AnimEvent } from './components/BattleAnimator';
import { BattleView, type BattleHandle } from './components/BattleView';
import { ChoiceStrip } from './components/ChoiceStrip';
import { ENV_LABEL } from './components/EnvArt';
import { HAND_STYLES, TEAM } from './components/HandArt';
import { HandIcon } from './components/HandIcon';
import { RulesChart, VerbList } from './components/RulesChart';

type SheetId = null | 'menu' | 'rules' | 'restore' | 'results';
type Banner = { title: string; sub: string; tone: 'win' | 'lose' | 'draw' };
const newSeed = (): number => (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;

export default function RockPaperScissorsScreen(props: GameScreenProps) {
  const { mode, difficulty, options, player1, player2, onExit, onFinish } = props;
  const settings = useMemo(() => parseRPSOptions(options, difficulty), [options, difficulty]);
  const insets = useSafeAreaInsets();
  const { width: winW, height: winH } = useWindowDimensions();
  const sfx = useSettingsStore(s => s.sound); const haptics = useSettingsStore(s => s.haptics);
  const quality = useSettingsStore(s => s.graphicsQuality); const lowEffects = useSettingsStore(s => s.lowEffects); const reduceMotion = useSettingsStore(s => s.reduceMotion);
  const ai = mode === 'ai';
  const opposing = !ai && settings.select === 'opposing';
  const p1Name = player1.name; const p2Name = ai ? 'Computer' : player2.name;
  const names = useMemo<[string, string]>(() => [p1Name, p2Name], [p1Name, p2Name]);
  const motion = settings.motion === 'quick' || reduceMotion ? 'quick' : 'full';
  const low = quality === 'low' || lowEffects;
  const particles = low ? 6 : quality === 'high' ? 16 : 10;
  const sig = configSignature(mode, settings);
  const [, bump] = useReducer((x: number) => x + 1, 0);

  const makeEngine = useCallback((history: ReadonlyArray<{ p1: Choice; p2: Choice }> = []) => new RPSEngine({
    variant: settings.variant, bestOf: settings.bestOf, mode, select: settings.select, level: settings.level, timerMs: settings.timerSec * 1000, seed: newSeed(),
  }, history), [settings, mode]);
  const engineRef = useRef<RPSEngine | null>(null);
  if (!engineRef.current) engineRef.current = makeEngine();
  const eng = engineRef.current;

  const pendingRestore = useRef(restoreRPS(useCasualStore.getState().saves[RPS_SAVE_KEY], sig, settings.variant, settings.bestOf));
  const [sheet, setSheet] = useState<SheetId>(pendingRestore.current ? 'restore' : null);
  const sheetRef = useRef<SheetId>(sheet); sheetRef.current = sheet;
  const [bgPaused, setBgPaused] = useState(false);
  const [selected, setSelected] = useState<[Choice | null, Choice | null]>([null, null]);
  const [word, setWord] = useState('');
  const [banner, setBanner] = useState<Banner | null>(null);
  const [note, setNote] = useState('');
  const [showNext, setShowNext] = useState(false);
  const [remain, setRemain] = useState(0);
  const [record, setRecordFlag] = useState(false);
  const battle = useRef<BattleHandle>(null);
  const session = useRef(0); const finished = useRef(false); const startedAt = useRef(Date.now());
  const matchPending = useRef<'p1' | 'p2' | null>(null);
  const frozen = sheet !== null || bgPaused;
  const frozenRef = useRef(frozen); frozenRef.current = frozen;

  const play = useCallback((id: SoundId, vol = 1) => { if (sfx) getSoundEngine().play(id, vol); }, [sfx]);
  const buzz = useCallback((ms: number) => { if (haptics) Vibration.vibrate(ms); }, [haptics]);
  const later = useCallback((ms: number, fn: () => void) => { const s = session.current; setTimeout(() => { if (session.current === s) fn(); }, ms); }, []);

  const persist = useCallback(() => {
    const e = engineRef.current!;
    if (finished.current || e.finished || matchPending.current || e.history.length === 0) { useCasualStore.getState().setSave(RPS_SAVE_KEY, null); return; }
    useCasualStore.getState().setSave(RPS_SAVE_KEY, makeRPSSave(sig, e.history));
  }, [sig]);

  // ---- round flow ----
  const startCountdown = useCallback(() => {
    const e = engineRef.current!;
    if (!e.beginCountdown()) return;
    setWord(motion === 'quick' ? '' : 'Ready'); setSelected([null, null]);
    battle.current?.startCountdown(); bump();
  }, [motion]);

  const afterLock = useCallback(() => {
    const e = engineRef.current!;
    if (e.phase === 'locked') later(320, startCountdown);
    bump();
  }, [later, startCountdown]);

  const lockPlayer = useCallback((p: 0 | 1) => {
    const e = engineRef.current!; const c = selected[p];
    if (!c || frozenRef.current) return;
    if (!e.lock(p, c)) return;
    play('rpLock'); buzz(12);
    if (e.phase === 'pass') setSelected([null, null]);
    afterLock();
  }, [selected, play, buzz, afterLock]);

  const pick = useCallback((p: 0 | 1, c: Choice) => { if (frozenRef.current) return; play('rpSelect'); setSelected(s => (p === 0 ? [c, s[1]] : [s[0], c])); }, [play]);

  const acknowledgePass = useCallback(() => {
    const e = engineRef.current!;
    if (e.acknowledgePass(Date.now())) { setSelected([null, null]); bump(); }
  }, []);

  const resolveRound = useCallback((): RoundResult | null => {
    const e = engineRef.current!;
    const res = e.resolve(e.roundId);
    if (!res) return null;
    const verb = verbText(res.p1, res.p2) ?? '';
    const winner: -1 | 0 | 1 = res.outcome === 'win' ? 0 : res.outcome === 'lose' ? 1 : -1;
    if (winner < 0) setBanner({ title: 'Draw', sub: 'Same hand. The round is replayed.', tone: 'draw' });
    else {
      const title = ai ? (winner === 0 ? 'You win the round!' : 'Computer wins the round') : `${names[winner as 0 | 1]} wins the round!`;
      setBanner({ title, sub: verb, tone: ai && winner === 1 ? 'lose' : 'win' });
      if (!ai || winner === 0) play('rpRoundWin');
    }
    setNote(winner === 0 && e.streak >= 3 ? `${e.streak} wins in a row!` : '');
    if (res.matchWinner) matchPending.current = res.matchWinner;
    bump();
    return res;
  }, [ai, names, play]);

  const showResults = useCallback(() => {
    const e = engineRef.current!;
    finished.current = false;
    useCasualStore.getState().setSave(RPS_SAVE_KEY, null);
    const longest = e.longestStreak;
    if (longest > 0) setRecordFlag(useCasualStore.getState().setRecord(`rps.${settings.variant}.longestStreak`, longest, false));
    setSheet('results'); bump();
  }, [settings.variant]);

  const beginVictory = useCallback(() => {
    const e = engineRef.current!;
    const w = e.result?.winner ?? 'draw';
    setWord(''); setShowNext(false);
    useCasualStore.getState().setSave(RPS_SAVE_KEY, null);
    battle.current?.victory(w === 'p1' ? 1 : w === 'p2' ? 2 : 0);
    play('rpMatchWin'); buzz(40);
    later(650, () => play(ai && w === 'p2' ? 'lose' : 'win', 0.8));
    later(motion === 'quick' ? 700 : 2100, showResults);
  }, [ai, later, motion, play, buzz, showResults]);

  const roundDone = useCallback(() => {
    const e = engineRef.current!;
    if (matchPending.current) { e.next(Date.now()); matchPending.current = null; beginVictory(); return; }
    setShowNext(true); persist(); bump();
  }, [beginVictory, persist]);

  const evRef = useRef<(a: AnimEvent) => void>(() => undefined);
  evRef.current = (a: AnimEvent) => {
    const e = engineRef.current!;
    switch (a) {
      case 'beat1': play('rpBeat'); buzz(8); if (motion === 'full') setWord('Rock...'); break;
      case 'beat2': play('rpBeat'); buzz(8); setWord('Paper...'); break;
      case 'beat3': play('rpBeat'); buzz(8); setWord('Scissors...'); break;
      case 'shoot': {
        setWord('Shoot!'); play('rpBeat', 1);
        const r = e.reveal(e.roundId);
        if (r) battle.current?.reveal({ p1: r.p1, p2: r.p2, outcome: outcomeOf(r.p1, r.p2) });
        break;
      }
      case 'reveal': play('rpReveal'); buzz(14); setWord(''); break;
      case 'impact': {
        const r = e.lastReveal; if (!r) break;
        const o = outcomeOf(r.p1, r.p2); const kind = o === 'draw' ? 'draw' : o === 'win' ? r.p1 : r.p2;
        play(kind === 'draw' ? 'rpDraw' : kind === 'rock' ? 'rpRock' : kind === 'paper' || kind === 'spock' ? 'rpPaper' : 'rpScissors'); buzz(o === 'draw' ? 10 : 26);
        break;
      }
      case 'outcome': resolveRound(); break;
      case 'done': roundDone(); break;
    }
  };
  const onAnim = useCallback((a: AnimEvent) => evRef.current(a), []);

  const nextRound = useCallback(() => {
    const e = engineRef.current!;
    if (e.phase !== 'outcome') return;
    e.next(Date.now());
    setShowNext(false); setBanner(null); setNote(''); setWord(''); setSelected([null, null]);
    battle.current?.idle(); bump();
  }, []);

  // ---- selection timer ----
  useEffect(() => {
    const id = setInterval(() => {
      const e = engineRef.current!;
      if (frozenRef.current || !e.timerActive) { return; }
      const now = Date.now();
      const ev = e.tick(now);
      const left = Math.ceil(e.remainingMs(now) / 100) / 10;
      setRemain(prev => (prev === left ? prev : left));
      if (ev.length) {
        setNote(ev.length > 1 ? 'Time is up: hands were chosen for both players' : `Time is up: a hand was chosen for ${names[ev[0].player]}`);
        play('rpLock'); buzz(20); setSelected([null, null]); afterLock();
      }
    }, 100);
    return () => clearInterval(id);
  }, [names, play, buzz, afterLock]);
  useEffect(() => { if (!pendingRestore.current) eng.startTimer(Date.now()); }, [eng]);

  // ---- menu, pause, lifecycle ----
  const openMenu = useCallback(() => { engineRef.current!.pauseTimer(Date.now()); setSheet('menu'); }, []);
  const resume = useCallback(() => { setSheet(null); setBgPaused(false); engineRef.current!.resumeTimer(Date.now()); }, []);
  const quit = useCallback(() => { session.current++; persist(); onExit(); }, [persist, onExit]);
  const resetUi = useCallback(() => { setSelected([null, null]); setWord(''); setBanner(null); setNote(''); setShowNext(false); setRecordFlag(false); matchPending.current = null; finished.current = false; startedAt.current = Date.now(); }, []);
  const restart = useCallback(() => {
    session.current++; useCasualStore.getState().setSave(RPS_SAVE_KEY, null);
    const e = engineRef.current!; e.restart(newSeed()); e.startTimer(Date.now());
    battle.current?.idle(); resetUi(); setSheet(null); setBgPaused(false); bump();
  }, [resetUi]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', st => {
      if (st !== 'active') { engineRef.current!.pauseTimer(Date.now()); setBgPaused(true); setSheet(p => p ?? 'menu'); persist(); }
    });
    return () => sub.remove();
  }, [persist]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const s = sheetRef.current;
      if (s === 'menu') resume(); else if (s === 'rules') setSheet('menu'); else if (s === 'restore' || s === 'results') quit(); else openMenu();
      return true;
    });
    return () => sub.remove();
  }, [openMenu, resume, quit]);
  useEffect(() => () => { session.current++; }, []);

  const acceptRestore = () => {
    const hist = restoreRPS(useCasualStore.getState().saves[RPS_SAVE_KEY], sig, settings.variant, settings.bestOf);
    pendingRestore.current = null;
    if (!hist) { useCasualStore.getState().setSave(RPS_SAVE_KEY, null); } else engineRef.current = makeEngine(hist);
    engineRef.current!.startTimer(Date.now()); resetUi(); setSheet(null); bump();
  };
  const declineRestore = () => { pendingRestore.current = null; useCasualStore.getState().setSave(RPS_SAVE_KEY, null); engineRef.current!.startTimer(Date.now()); setSheet(null); };

  const endEarly = () => {
    session.current++; battle.current?.idle(); engineRef.current!.endMatch(); setShowNext(false); matchPending.current = null; setBanner(null); setWord('');
    showResults();
  };
  const finishToHost = () => {
    if (finished.current) return; finished.current = true;
    const e = engineRef.current!; const r = e.result ?? e.endMatch();
    const summary: MatchSummary = buildSummary(e.history, r.winner, Math.round((Date.now() - startedAt.current) / 1000), r.reason);
    useCasualStore.getState().setSave(RPS_SAVE_KEY, null);
    if (onFinish) onFinish(r.winner, summary); else onExit();
  };

  // ---- derived view state ----
  const phase = eng.phase;
  const locked = eng.locked;
  const tally = tallyHistory(eng.history);
  const choices = eng.choices;
  const picker = eng.picker;
  const iconSize = Math.max(38, Math.min(64, Math.floor((Math.min(winW, 520) - 16) / choices.length) - 18));
  const roundActive = phase === 'choosing-p1' || phase === 'choosing-p2' || phase === 'choosing-both';
  const stripPlayer: 0 | 1 = phase === 'choosing-p2' ? 1 : 0;
  const status = (p: 0 | 1): string => (locked[p] ? 'Locked' : roundActive || phase === 'pass' ? 'Choosing' : '');
  const winnerText = (w: 'p1' | 'p2' | 'draw'): string => (w === 'draw' ? 'It is a draw' : ai ? (w === 'p1' ? 'You win!' : 'Computer wins') : `${names[w === 'p1' ? 0 : 1]} wins!`);

  const stripFor = (p: 0 | 1, flipped: boolean) => (
    <ChoiceStrip player={p} choices={choices} set={settings.hands} selected={selected[p]} locked={locked[p]} iconSize={iconSize} flipped={flipped}
      disabled={frozen || !roundActive || (!opposing && stripPlayer !== p) || (opposing ? false : picker !== p && !locked[p])}
      showSelection={!opposing || !locked[p] ? true : false}
      caption={opposing || !ai ? (locked[p] ? `${names[p]}: locked` : `${names[p]}: choose your hand`) : locked[p] ? 'Locked in' : 'Choose your hand'}
      onSelect={c => pick(p, c)} onLock={() => lockPlayer(p)} />
  );

  const chip = (p: 0 | 1) => (
    <PlayerChip key={p} n={p} name={names[p]} score={tally[p === 0 ? 'p1' : 'p2']} status={status(p)} streak={p === 0 ? eng.streak : 0} color={TEAM[p]} />
  );
  const centerTexts = (rot: boolean) => (
    <View style={[styles.centerOverlay, rot && { transform: [{ rotate: '180deg' }], top: undefined, bottom: undefined }]} pointerEvents="none">
      {word ? <Text style={styles.word} testID={rot ? undefined : 'rps-word'}>{word}</Text> : null}
      {banner ? (
        <View style={[styles.banner, banner.tone === 'win' && { borderColor: UI.good }, banner.tone === 'lose' && { borderColor: UI.bad }]} testID={rot ? undefined : 'rps-banner'}>
          <Text style={styles.bannerTitle}>{banner.title}</Text>
          <Text style={styles.bannerSub}>{banner.sub}</Text>
          {note ? <Text style={styles.bannerNote}>{note}</Text> : null}
        </View>
      ) : note ? <Text style={styles.note}>{note}</Text> : null}
    </View>
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top + 4, paddingBottom: Math.max(insets.bottom, 6) }]} testID="rps-screen">
      {opposing ? stripFor(1, true) : null}
      <View style={styles.hud}>
        <Pressable testID="rps-menu" accessibilityRole="button" accessibilityLabel="Pause menu" onPress={openMenu} hitSlop={6} style={({ pressed }) => [styles.pauseBtn, pressed && styles.pausedDown]}>
          <View style={styles.pauseBar} /><View style={styles.pauseBar} />
        </Pressable>
        {chip(0)}
        <View style={styles.mid} testID="rps-round">
          {eng.timerActive && settings.timerSec > 0 ? <TimerRing fraction={Math.min(1, remain / settings.timerSec)} text={remain.toFixed(1)} /> : (
            <>
              <Text style={styles.round}>Round {eng.roundNumber}</Text>
              <Text style={styles.sub}>{settings.bestOf === 0 ? 'Endless' : `Best of ${settings.bestOf}`}</Text>
            </>
          )}
        </View>
        {chip(1)}
      </View>
      <View style={styles.battle} testID="rps-battle">
        <BattleView ref={battle} env={settings.env} set={settings.hands} motion={motion} low={low} particles={particles} paused={frozen} onEvent={onAnim} testID="rps-arena" />
        {centerTexts(false)}
        {opposing && (word || banner) ? <View style={styles.flipTop} pointerEvents="none">{centerTexts(true)}</View> : null}
        {showNext && !frozen ? (
          <View style={styles.nextWrap}>
            <Pill testID="rps-next" label="Next round" primary onPress={nextRound} />
          </View>
        ) : null}
      </View>
      {!opposing ? stripFor(ai ? 0 : stripPlayer, false) : stripFor(0, false)}

      {phase === 'pass' && sheet === null ? (
        <View style={styles.pass} testID="rps-pass" accessibilityViewIsModal>
          <Text style={styles.passTitle}>Pass the device to {names[1]}</Text>
          <Text style={styles.passBody}>{names[0]} has locked in. Nothing is shown until you have both chosen.</Text>
          <Pill testID="rps-pass-ready" label={`I am ${names[1]}: ready`} primary onPress={acknowledgePass} />
          <Pill testID="rps-pass-menu" label="Menu" onPress={openMenu} />
        </View>
      ) : null}

      {sheet === 'menu' ? (
        <Sheet title="Paused" testID="rps-menu-sheet">
          <Pill testID="rps-resume" label="Resume" primary onPress={resume} />
          <Pill testID="rps-restart" label="Restart match" onPress={restart} />
          <Pill testID="rps-rules" label="Rules" onPress={() => setSheet('rules')} />
          {settings.bestOf === 0 ? <Pill testID="rps-end" label="End match and show results" onPress={endEarly} /> : null}
          <Pill testID="rps-quit" label="Quit" onPress={quit} />
        </Sheet>
      ) : null}
      {sheet === 'rules' ? (
        <Sheet title={settings.variant === 'advanced' ? 'Rules: Lizard Spock' : 'Rules'} testID="rps-rules-sheet">
          <ScrollView style={{ maxHeight: Math.max(240, winH * 0.62) }} contentContainerStyle={styles.rulesBody}>
            <Text style={styles.body}>Pick a hand and lock it in. Both hands reveal together. A draw scores nothing and the round is replayed. {settings.bestOf === 0 ? 'Endless: play until you quit from the menu; whoever leads wins.' : `First to ${Math.ceil(settings.bestOf / 2)} round wins takes the match.`}</Text>
            <RulesChart variant={settings.variant} set={settings.hands} size={Math.min(300, winW - 90)} />
            <VerbList variant={settings.variant} />
            <Text style={styles.body}>{ai ? `The computer picks before the reveal using only finished rounds, and never sees your choice. ${AI_LEVEL_NOTE[settings.level]}` : 'Choices are locked and can never be changed.'}</Text>
            {!ai ? <Text style={styles.body}>Privacy note: on one screen nobody can fully prevent a player from watching the other&apos;s touches. Private turns hide the screen while you pass the device; opposing sides rely on players not looking.</Text> : null}
            <Text style={styles.meta}>{HAND_STYLES[settings.hands].label} · {ENV_LABEL[settings.env]}</Text>
          </ScrollView>
          <Pill testID="rps-rules-back" label="Back" primary onPress={() => setSheet('menu')} />
        </Sheet>
      ) : null}
      {sheet === 'restore' ? (
        <Sheet title="Continue your match?" testID="rps-restore-sheet">
          <Text style={styles.body}>You left a match unfinished after {(pendingRestore.current ?? []).length} rounds.</Text>
          <Pill testID="rps-restore-yes" label="Continue" primary onPress={acceptRestore} />
          <Pill testID="rps-restore-no" label="New match" onPress={declineRestore} />
        </Sheet>
      ) : null}
      {sheet === 'results' ? (
        <Sheet title={winnerText(eng.result?.winner ?? 'draw')} testID="rps-results">
          <ScrollView style={{ maxHeight: Math.max(260, winH * 0.66) }} contentContainerStyle={styles.resultsBody}>
            <Text style={styles.finalScore} testID="rps-final-score">{tally.p1} - {tally.p2}</Text>
            <Text style={styles.meta}>{names[0]} vs {names[1]} · {tally.decisive} rounds · {tally.draws} draws</Text>
            <Text style={styles.meta}>Longest winning streak {tally.longestStreak}{record ? ' · New record!' : ''}</Text>
            <Text style={styles.sectionTitle}>Hands played</Text>
            <View style={styles.breakdown}>
              {choices.map(c => {
                const a = eng.history.filter(r => r.p1 === c).length; const b = eng.history.filter(r => r.p2 === c).length;
                return (
                  <View key={c} style={styles.bdItem} testID={`rps-count-${c}`}>
                    <HandIcon set={settings.hands} pose={c} team={0} size={34} />
                    <Text style={styles.bdText}>{a}{ai ? '' : ` / ${b}`}</Text>
                    <Text style={styles.bdLabel}>{CHOICE_LABEL[c]}</Text>
                  </View>
                );
              })}
            </View>
            <Text style={styles.sectionTitle}>Rounds</Text>
            {eng.history.length > 12 ? <Text style={styles.meta}>Showing the last 12 of {eng.history.length}</Text> : null}
            {eng.history.slice(-12).map((r, i, arr) => {
              const o = outcomeOf(r.p1, r.p2); const no = eng.history.length - arr.length + i + 1;
              return (
                <View key={no} style={styles.histRow} testID={`rps-hist-${no}`}>
                  <Text style={styles.histNo}>{no}</Text>
                  <HandIcon set={settings.hands} pose={r.p1} team={0} size={30} />
                  <Text style={styles.vs}>vs</Text>
                  <HandIcon set={settings.hands} pose={r.p2} team={1} size={30} />
                  <Text style={[styles.histRes, { color: o === 'win' ? TEAM[0] : o === 'lose' ? TEAM[1] : UI.muted }]}>{o === 'draw' ? 'Draw' : `${names[o === 'win' ? 0 : 1].split(' ')[0]} wins`}</Text>
                </View>
              );
            })}
          </ScrollView>
          <Pill testID="rps-result-finish" label="Finish and save results" primary onPress={finishToHost} />
          <Pill testID="rps-result-again" label="Play again" onPress={restart} />
          <Pill testID="rps-result-settings" label="Change settings" onPress={() => { session.current++; onExit(); }} />
          <Pill testID="rps-result-home" label="Choose another game" onPress={() => { session.current++; onExit(); }} />
        </Sheet>
      ) : null}
    </View>
  );
}

function PlayerChip({ n, name, score, status, streak, color }: { n: 0 | 1; name: string; score: number; status: string; streak: number; color: string }) {
  const pop = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } pop.value = withSequence(withTiming(1.5, { duration: 130 }), withTiming(1, { duration: 200 })); }, [score, pop]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <View style={[styles.chip, { borderColor: color }, n === 1 && styles.chipRight]} testID={`rps-player-${n + 1}`} accessibilityLabel={`${name}, score ${score}${status ? `, ${status}` : ''}`}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <View style={[styles.chipText, n === 1 && styles.chipTextRight]}>
        <Text style={styles.pname} numberOfLines={1}>{name}</Text>
        <Text style={[styles.status, status === 'Locked' && { color: UI.good }]} testID={`rps-status-${n + 1}`}>{streak >= 2 ? `Streak ${streak}` : status || ' '}</Text>
      </View>
      <Animated.Text style={[styles.score, style]} testID={`rps-score-${n + 1}`}>{score}</Animated.Text>
    </View>
  );
}

function TimerRing({ fraction, text }: { fraction: number; text: string }) {
  const size = 50;
  const picture = useMemo(() => createPicture(c => {
    const track = Skia.Paint(); track.setAntiAlias(true); track.setStyle(PaintStyle.Stroke); track.setStrokeWidth(5); track.setColor(Skia.Color('#372B55'));
    const arc = Skia.Paint(); arc.setAntiAlias(true); arc.setStyle(PaintStyle.Stroke); arc.setStrokeWidth(5); arc.setColor(Skia.Color(fraction < 0.35 ? '#EF5148' : '#FFC53D'));
    c.drawArc(Skia.XYWHRect(4, 4, size - 8, size - 8), -90, 360, false, track);
    c.drawArc(Skia.XYWHRect(4, 4, size - 8, size - 8), -90, Math.max(1, 360 * fraction), false, arc);
  }, Skia.XYWHRect(0, 0, size, size)), [fraction]);
  return (
    <View style={styles.timerBox} testID="rps-timer" accessibilityLabel={`${text} seconds left`}>
      <Canvas style={StyleSheet.absoluteFill}><Picture picture={picture} /></Canvas>
      <Text style={styles.timerText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: UI.bg },
  hud: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, gap: 5, minHeight: 56 },
  mid: { minWidth: 58, alignItems: 'center', justifyContent: 'center' },
  round: { color: UI.text, fontSize: 14, fontWeight: '900' },
  sub: { color: UI.muted, fontSize: 10, fontWeight: '800' },
  chip: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: UI.card, borderRadius: 14, borderWidth: 2, paddingHorizontal: 6, paddingVertical: 4, minHeight: 50 },
  dot: { width: 10, height: 34, borderRadius: 5 },
  pauseBtn: { width: 42, height: 46, borderRadius: 14, backgroundColor: UI.card, borderWidth: 2, borderColor: UI.ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  pausedDown: { transform: [{ scale: 0.95 }] },
  pauseBar: { width: 5, height: 18, borderRadius: 2, backgroundColor: UI.text },
  chipRight: { flexDirection: 'row-reverse' },
  chipText: { flex: 1, paddingHorizontal: 6, alignItems: 'flex-start' },
  chipTextRight: { alignItems: 'flex-end' },
  timerBox: { width: 50, height: 50, alignItems: 'center', justifyContent: 'center' },
  pname: { color: UI.text, fontWeight: '800', fontSize: 12 },
  status: { color: UI.muted, fontSize: 10, fontWeight: '800' },
  score: { color: UI.accent, fontSize: 24, fontWeight: '900', minWidth: 22, textAlign: 'center' },
  timerText: { color: UI.text, fontSize: 11, fontWeight: '900' },
  battle: { flex: 1, marginHorizontal: 6, marginVertical: 4, borderRadius: 18, overflow: 'hidden', borderWidth: 2, borderColor: UI.ink },
  centerOverlay: { position: 'absolute', left: 0, right: 0, top: '40%', alignItems: 'center', gap: 6 },
  flipTop: { position: 'absolute', left: 0, right: 0, top: '8%', alignItems: 'center' },
  word: { color: '#FFFFFF', fontSize: 38, fontWeight: '900', textShadowColor: 'rgba(0,0,0,0.85)', textShadowRadius: 8, textShadowOffset: { width: 0, height: 2 } },
  banner: { backgroundColor: 'rgba(10,7,16,0.84)', borderRadius: 16, borderWidth: 2, borderColor: UI.accent, paddingHorizontal: 16, paddingVertical: 8, alignItems: 'center', maxWidth: '88%' },
  bannerTitle: { color: UI.text, fontSize: 18, fontWeight: '900', textAlign: 'center' },
  bannerSub: { color: UI.accent, fontSize: 14, fontWeight: '800', textAlign: 'center' },
  bannerNote: { color: UI.good, fontSize: 12, fontWeight: '900', marginTop: 2 },
  note: { color: '#FFFFFF', backgroundColor: 'rgba(10,7,16,0.7)', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 12, fontSize: 12, fontWeight: '800', overflow: 'hidden' },
  nextWrap: { position: 'absolute', left: 40, right: 40, bottom: 8 },
  pass: { ...StyleSheet.absoluteFill, backgroundColor: UI.bg, alignItems: 'center', justifyContent: 'center', padding: 28, zIndex: 25 },
  passTitle: { color: UI.text, fontSize: 28, fontWeight: '900', textAlign: 'center', marginBottom: 8 },
  passBody: { color: UI.muted, fontSize: 15, textAlign: 'center', marginBottom: 14 },
  rulesBody: { gap: 10, paddingBottom: 6 },
  resultsBody: { gap: 8, paddingBottom: 4 },
  body: { color: UI.muted, fontSize: 14, lineHeight: 20 },
  meta: { color: UI.muted, fontSize: 12, fontWeight: '700', textAlign: 'center' },
  finalScore: { color: UI.accent, fontSize: 40, fontWeight: '900', textAlign: 'center' },
  sectionTitle: { color: UI.text, fontSize: 14, fontWeight: '900', marginTop: 4 },
  breakdown: { flexDirection: 'row', justifyContent: 'space-around', flexWrap: 'wrap' },
  bdItem: { alignItems: 'center', minWidth: 52 },
  bdText: { color: UI.text, fontSize: 16, fontWeight: '900' },
  bdLabel: { color: UI.muted, fontSize: 10, fontWeight: '700' },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: UI.card2, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  histNo: { color: UI.muted, width: 22, fontSize: 12, fontWeight: '800' },
  vs: { color: UI.muted, fontSize: 11, fontWeight: '800' },
  histRes: { flex: 1, textAlign: 'right', fontSize: 12, fontWeight: '900' },
});
