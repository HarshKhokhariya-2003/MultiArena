import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { AppState, BackHandler, ScrollView, StyleSheet, Text, Vibration, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { GameScreenProps, MatchSummary } from '../registry/gameTypes';
import { getSoundEngine } from '../shared/audio/SoundEngine';
import type { SoundId } from '../shared/audio/SoundIds';
import { SeededRandom } from '../shared/ai/SeededRandom';
import { IconButton, Pill, Sheet, UI } from '../shared/premiumBoard/MatchUi';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { useSportsStore } from '../../stores/useSportsStore';
import { ChipButton, NudgeButton, PowerControl } from '../pool/components/PoolControls';
import { fieldFor, planStroke, type CancelToken } from './GolfAI';
import { GolfSim, newBall, type GolfShot } from './GolfPhysics';
import { findBall, findPutter } from './GolfRender';
import { MAX_PLAYOFFS, SCORE_TERMS, holeScore, matchDecided, matchTally, total } from './GolfRules';
import { GOLF_LEVEL_LABEL, freshGolfStats, makeGolfSave, parseGolfOptions, predictPath, restoreGolf, type Assist, type GolfStats } from './GolfSupport';
import type { GolfBall, GolfEvent, Pt } from './GolfTypes';
import { COURSES, findCourse } from './courses/CourseRegistry';
import { waypoint } from './physics/NavField';
import { GolfView } from './components/GolfView';
import { CoursePreview } from './components/CoursePreview';

type Phase = 'select' | 'aiming' | 'striking' | 'rolling' | 'thinking' | 'between' | 'over';
const ASSISTS: Assist[] = ['off', 'short', 'full'];
const ASSIST_LABEL: Record<Assist, string> = { off: 'Off', short: 'Short', full: 'Full' };
const P_COL = ['#3BA3FF', '#FF6B5E'];
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const clampPow = (v: number) => Math.max(0, Math.min(1, v));
const sgn = (n: number) => (n > 0 ? `+${n}` : `${n}`);

export default function MiniGolfScreen(props: GameScreenProps) {
  const { mode, difficulty, options, player1, player2, onExit, onFinish } = props;
  const settings = useMemo(() => parseGolfOptions(options, difficulty), [options, difficulty]);
  const insets = useSafeAreaInsets();
  const sfx = useSettingsStore(s => s.sound); const haptics = useSettingsStore(s => s.haptics); const quality = useSettingsStore(s => s.graphicsQuality);
  const ai = mode === 'ai';
  const names: [string, string] = [player1.name, ai ? 'Computer' : player2.name];
  const design = useMemo(() => findBall(settings.ball), [settings.ball]);
  const putter = useMemo(() => findPutter(settings.putter), [settings.putter]);
  const [, bump] = useReducer((x: number) => x + 1, 0);

  const [courseId, setCourseId] = useState(settings.course);
  const course = findCourse(courseId);
  const holeList = useRef<number[]>(Array.from({ length: settings.holes }, (_, i) => i));
  const sig = `${mode}|${settings.format}|${settings.holes}|${settings.level}`;
  const [phase, setPhaseState] = useState<Phase>('select'); const phaseRef = useRef<Phase>('select');
  const setPhase = (p: Phase) => { phaseRef.current = p; setPhaseState(p); };
  const [sheet, setSheet] = useState<null | 'menu' | 'quit' | 'restore' | 'hole' | 'match'>(null);
  const [paused, setPaused] = useState(false);
  const [toast, setToast] = useState<{ text: string; bad?: boolean } | null>(null);

  const holeIdx = useRef(0); const current = useRef<0 | 1>(0);
  const playoff = useRef(0); const poScores = useRef<Array<[number, number]>>([]);
  const scores = useRef<Array<Array<number | null>>>([[], []]);
  const curStrokes = useRef(0); const curPens = useRef(0); const penList = useRef<number[][]>([[], []]);
  const ball = useRef<GolfBall>(newBall({ x: 0, y: 0 })); const clock = useRef(0);
  const [sim, setSim] = useState<GolfSim | null>(null);
  const [strokeKey, setStrokeKey] = useState(0);
  const stats = useRef<GolfStats>(freshGolfStats()); const startedAt = useRef(Date.now());
  const session = useRef(0); const aiToken = useRef<CancelToken | null>(null); const finished = useRef(false);
  const [aim, setAim] = useState({ visible: false, angle: -Math.PI / 2, pull: 0 }); const aimRef = useRef(aim);
  const [guide, setGuide] = useState<Pt[]>([]); const lastGuide = useRef(0);
  const [assist, setAssist] = useState<Assist>(settings.assist); const [zoom, setZoom] = useState(false);
  const [control, setControl] = useState(settings.control);
  const [selected, setSelected] = useState(settings.course);
  const anchor = useRef<{ x: number; y: number } | null>(null);
  const [lastWinner, setLastWinner] = useState<0 | 1 | 2>(0);

  const holeNow = () => { const i = playoff.current > 0 ? holeList.current[(playoff.current - 1) % holeList.current.length] : holeList.current[holeIdx.current]; return course.holes[i ?? 0]; };
  const play = useCallback((id: SoundId, vol = 1) => { if (sfx) getSoundEngine().play(id, vol); }, [sfx]);
  const buzz = useCallback((ms: number) => { if (haptics) Vibration.vibrate(ms); }, [haptics]);
  const say = useCallback((text: string, bad = false, ms = 1700) => { setToast({ text, bad }); const s = session.current; setTimeout(() => { if (session.current === s) setToast(null); }, ms); }, []);
  const humanTurn = !(ai && current.current === 1);
  const frozen = paused || sheet !== null || phase === 'select';

  const persist = useCallback(() => {
    if (finished.current || playoff.current > 0 || phaseRef.current === 'over' || phaseRef.current === 'select') return;
    const st = { ...stats.current } as unknown as Record<string, number>; st.curStrokes = curStrokes.current; st.curPens = curPens.current;
    useSportsStore.getState().saveGolf(makeGolfSave(sig, {
      courseId, holes: holeList.current, holeIndex: holeIdx.current, current: current.current,
      balls: [{ x: ball.current.x, y: ball.current.y }, { x: ball.current.x, y: ball.current.y }],
      strokes: scores.current.map(r => r.filter((v): v is number => v !== null)), penalties: penList.current, holed: [scores.current[0][holeIdx.current] != null, scores.current[1][holeIdx.current] != null], stats: st, simTime: clock.current,
    }));
  }, [courseId, sig]);

  // ---- aiming helpers ----
  const refreshGuide = useCallback((a: { angle: number; pull: number }, force = false) => {
    const now = Date.now(); if (!force && now - lastGuide.current < 60) return; lastGuide.current = now;
    if (assist === 'off' || a.pull < 0.03) { setGuide([]); return; }
    setGuide(predictPath({ hole: holeNow() }, ball.current, clock.current, { angle: a.angle, power: a.pull }, assist));
  }, [assist, course, holeIdx]); // eslint-disable-line react-hooks/exhaustive-deps
  const setAimState = (a: { visible: boolean; angle: number; pull: number }, force = false) => { aimRef.current = a; setAim(a); refreshGuide(a, force); };
  const defaultAngle = (): number => { const h = holeNow(); const w = waypoint(fieldFor(h), ball.current.x, ball.current.y, ball.current.level, 70); return Math.atan2(w.y - ball.current.y, w.x - ball.current.x); };

  // ---- flow ----
  const startPlayerHole = useCallback((p: 0 | 1) => {
    current.current = p; const h = holeNow(); ball.current = newBall(h.start); clock.current = 0; curStrokes.current = 0; curPens.current = 0; setSim(null); setStrokeKey(k => k + 1);
    beginTurn(); bump();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function beginTurn() {
    const my = ++session.current;
    anchor.current = null;
    if (ai && current.current === 1) { setPhase('thinking'); setAimState({ visible: true, angle: defaultAngle(), pull: 0 }, true); setGuide([]); void aiTurn(my); return; }
    setPhase('aiming'); setAimState({ visible: true, angle: defaultAngle(), pull: 0 }, true); persist();
  }

  async function aiTurn(my: number) {
    const h = holeNow(); const token: CancelToken = { cancelled: false }; aiToken.current = token;
    const plan = await planStroke(h, ball.current, clock.current, settings.level, new SeededRandom(h.number * 101 + curStrokes.current * 7 + Math.floor(clock.current * 10) + 3), token);
    if (!plan || session.current !== my) return;
    while (paused) await wait(120);
    const a = plan.shot.angle;
    setAimState({ visible: true, angle: a, pull: 0 }, true);
    const steps = 9;
    for (let i = 1; i <= steps; i++) { await wait(55); if (session.current !== my) return; setAimState({ visible: true, angle: a, pull: (plan.shot.power * i) / steps }); }
    await wait(180); if (session.current !== my) return;
    stroke(plan.shot);
  }

  function stroke(shot: GolfShot) {
    const h = holeNow(); setPhase('striking'); setAimState({ visible: true, angle: shot.angle, pull: 0 }, true); setGuide([]);
    play('glPutt', 0.35 + 0.65 * shot.power); buzz(10 + Math.round(shot.power * 14));
    curStrokes.current++; if (current.current === 0 || !ai) { stats.current.strokes += current.current === 0 ? 1 : 0; stats.current.putts += current.current === 0 ? 1 : 0; }
    const my = session.current;
    setTimeout(() => {
      if (session.current !== my) return;
      const s = new GolfSim(h, ball.current, clock.current); s.putt(shot); setSim(s); setPhase('rolling'); setAimState({ visible: false, angle: shot.angle, pull: 0 }, true);
    }, 70);
  }

  const onEvents = useCallback((ev: GolfEvent[]) => {
    for (const e of ev) {
      if (e.type === 'wall') play((['glWallA', 'glWallB'] as const)[Math.floor(e.x + e.y) % 2], Math.min(1, 0.2 + e.speed / 360));
      else if (e.type === 'bumper') { play('glBumper', 0.9); buzz(12); }
      else if (e.type === 'blade') play('glWallB', 0.7);
      else if (e.type === 'sand') play('glSand', 0.6);
      else if (e.type === 'splash') { play('glSplash', 1); buzz(30); }
      else if (e.type === 'hole') { play('glHole', 1); buzz(30); }
      else if (e.type === 'lip') play('glLip', 0.8);
      else if (e.type === 'launch') play('glWhoosh', 0.8);
      else if (e.type === 'land') play('glWallA', Math.min(0.8, e.speed / 400));
    }
  }, [play, buzz]);

  const onDone = useCallback(() => {
    const s = sim; if (!s) return; const h = holeNow(); const p = current.current;
    clock.current = s.t;
    if (s.outcome === 'holed') { finishPlayer(p, curStrokes.current + curPens.current * h.penalty, false); return; }
    if (s.outcome === 'water' || s.outcome === 'oob') {
      curPens.current++; stats.current.penalties += p === 0 ? 1 : 0; ball.current = newBall(s.strokeStart, 0);
      say(s.outcome === 'water' ? `Splash! +${h.penalty} stroke` : `Out of bounds! +${h.penalty} stroke`, true);
    } else ball.current = { ...s.ball, vx: 0, vy: 0, vz: 0 };
    setSim(null); setStrokeKey(k => k + 1);
    if (curStrokes.current + curPens.current * h.penalty >= h.maxStrokes) { say('Pick up: stroke limit reached', true); finishPlayer(p, h.maxStrokes, true); return; }
    beginTurn(); bump();
  }, [sim]); // eslint-disable-line react-hooks/exhaustive-deps

  function finishPlayer(p: 0 | 1, strokes: number, pickedUp: boolean) {
    const h = holeNow(); const sc = pickedUp ? holeScore(h, strokes, 0, true) : strokes; setSim(null); setStrokeKey(k => k + 1);
    const term = SCORE_TERMS(curStrokes.current, h.par); const under = curStrokes.current - h.par;
    if (playoff.current > 0) { const e = poScores.current[playoff.current - 1] ?? [0, 0]; e[p] = sc; poScores.current[playoff.current - 1] = e; }
    else { scores.current[p][holeIdx.current] = sc; penList.current[p][holeIdx.current] = curPens.current; }
    if (p === 0 && !pickedUp) { stats.current.holesDone++; if (curStrokes.current === 1) stats.current.holesInOne++; else if (under <= -2) stats.current.eagles++; else if (under === -1) stats.current.birdies++; else if (under === 0) stats.current.pars++; }
    if (!pickedUp) { say(`${names[p]}: ${term} (${sc})`); play(curStrokes.current === 1 ? 'glAce' : under <= -2 ? 'glEagle' : under === -1 ? 'glBirdie' : 'glHole', 0.9); }
    setPhase('between');
    const my = ++session.current;
    setTimeout(() => {
      if (session.current !== my) return;
      if (p === 0) startPlayerHole(1); else endHole();
    }, 1500);
  }

  function tally() { const n = holeList.current.length; const a = scores.current[0].slice(0, n); const b = scores.current[1].slice(0, n); return { a, b, t: matchTally(a, b), done: Math.min(a.filter(v => v != null).length, b.filter(v => v != null).length) }; }

  function endHole() {
    const n = holeList.current.length; const { t, done } = tally();
    if (playoff.current > 0) {
      const e = poScores.current[playoff.current - 1]; const w = e[0] < e[1] ? 1 : e[1] < e[0] ? 2 : 0;
      if (w !== 0 || playoff.current >= MAX_PLAYOFFS) { settle(w); return; }
      setLastWinner(0); setSheet('hole'); setPaused(true); return;
    }
    const left = n - done;
    if (settings.format === 'match') { const d = matchDecided(t, left); if (d !== 0) { settle(d); return; } }
    if (left <= 0) {
      const sa = total(scores.current[0]); const sb = total(scores.current[1]);
      const w = settings.format === 'match' ? (t.p1 > t.p2 ? 1 : t.p2 > t.p1 ? 2 : 0) : sa < sb ? 1 : sb < sa ? 2 : 0;
      if (w === 0) { setLastWinner(0); setSheet('hole'); setPaused(true); return; }
      settle(w); return;
    }
    setSheet('hole'); setPaused(true);
  }
  const nextHole = () => {
    setSheet(null); setPaused(false);
    if (playoff.current > 0 || (() => { const { a, b } = tally(); return holeIdx.current + 1 >= holeList.current.length && a.every(v => v != null) && b.every(v => v != null); })()) { playoff.current++; stats.current.holesDone += 0; setToast({ text: `Playoff hole ${playoff.current}` }); startPlayerHole(0); return; }
    holeIdx.current++; startPlayerHole(0);
  };
  function settle(w: 0 | 1 | 2) {
    finished.current = true; setLastWinner(w); useSportsStore.getState().saveGolf(null); setPhase('over');
    const n = holeList.current.length; const t1 = total(scores.current[0].slice(0, n));
    const hs: Array<[number, number]> = []; scores.current[0].slice(0, n).forEach((v, i) => { if (v != null) hs.push([holeList.current[i] + 1, v]); });
    useSportsStore.getState().recordGolf(courseId, n, t1, hs);
    play(w === 1 || !ai ? 'win' : 'lose' as SoundId); if (stats.current.holesDone >= n) play('glCourse', 0.8);
    setSheet('match'); setPaused(true);
  }

  // ---- input ----
  const onPointer = useCallback((kind: 'down' | 'move' | 'up', wx: number, wy: number, px: number, py: number) => {
    if (phaseRef.current !== 'aiming') return;
    const a = aimRef.current;
    if (control === 'slider') {
      if (kind !== 'up') setAimState({ visible: true, angle: Math.atan2(wy - ball.current.y, wx - ball.current.x), pull: a.pull });
      return;
    }
    if (kind === 'down') { anchor.current = { x: px, y: py }; return; }
    if (!anchor.current) return;
    const vx = px - anchor.current.x; const vy = py - anchor.current.y; const dist = Math.hypot(vx, vy);
    const power = clampPow((dist - 6) / 150); const angle = dist > 6 ? Math.atan2(-vy, -vx) : a.angle;
    if (kind === 'move') setAimState({ visible: true, angle, pull: power });
    else { anchor.current = null; if (power >= 0.05) { setAimState({ visible: true, angle, pull: power }, true); stroke({ angle, power }); } else setAimState({ visible: true, angle: a.angle, pull: 0 }, true); }
  }, [control, assist]); // eslint-disable-line react-hooks/exhaustive-deps
  const nudge = (d: number) => { const a = aimRef.current; setAimState({ ...a, angle: a.angle + (d * Math.PI) / 360 }, true); };
  const onPower = (v: number) => setAimState({ ...aimRef.current, pull: v });
  const onRelease = (v: number) => { const a = aimRef.current; if (v >= 0.04) stroke({ angle: a.angle, power: v }); else setAimState({ ...a, pull: 0 }, true); };

  // ---- lifecycle ----
  const begin = (id: string) => {
    const c = findCourse(id); setCourseId(c.id); holeList.current = Array.from({ length: settings.holes }, (_, i) => i); void c;
    scores.current = [[], []]; penList.current = [[], []]; holeIdx.current = 0; playoff.current = 0; poScores.current = []; stats.current = freshGolfStats(); startedAt.current = Date.now(); finished.current = false;
    setSheet(null); setPaused(false); setTimeout(() => startPlayerHole(0), 0);
  };
  const teeOff = () => {
    setCourseId(selected); holeList.current = Array.from({ length: settings.holes }, (_, i) => i);
    scores.current = [[], []]; penList.current = [[], []]; holeIdx.current = 0; playoff.current = 0; poScores.current = []; stats.current = freshGolfStats(); startedAt.current = Date.now(); finished.current = false;
    setSheet(null); setPaused(false); setTimeout(() => startPlayerHole(0), 0);
  };
  useEffect(() => {
    const saved = useSportsStore.getState().golf;
    if (saved && saved.sig === sig && restoreGolf(saved)) { setSheet('restore'); setPaused(true); }
    else if (saved) useSportsStore.getState().saveGolf(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const acceptRestore = () => {
    const saved = useSportsStore.getState().golf; const r = saved ? restoreGolf(saved) : null; if (!r) { useSportsStore.getState().saveGolf(null); setSheet(null); setPaused(false); return; }
    setCourseId(r.courseId); setSelected(r.courseId); holeList.current = r.holes; holeIdx.current = r.holeIndex; current.current = r.current; playoff.current = 0;
    scores.current = r.strokes.map(row => row.slice()); penList.current = r.penalties.map(row => row.slice());
    const st = r.stats; stats.current = { ...freshGolfStats(), ...st } as GolfStats; curStrokes.current = st.curStrokes ?? 0; curPens.current = st.curPens ?? 0;
    ball.current = newBall(r.balls[0]); clock.current = r.simTime; setSim(null); setSheet(null); setPaused(false); finished.current = false; setStrokeKey(k => k + 1);
    setTimeout(() => { beginTurn(); bump(); }, 0);
  };
  const declineRestore = () => { useSportsStore.getState().saveGolf(null); setSheet(null); setPaused(false); setPhase('select'); };

  const pause = useCallback(() => { setPaused(true); }, []);
  const resume = useCallback(() => { setPaused(false); setSheet(null); }, []);
  useEffect(() => { const sub = AppState.addEventListener('change', st => { if (st !== 'active') { setPaused(true); setSheet(p => p ?? (phaseRef.current === 'select' ? null : 'menu')); persist(); } }); return () => sub.remove(); }, [persist]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (phaseRef.current === 'select') { onExit(); return true; }
      if (sheet !== null) { if (sheet === 'menu') resume(); else setSheet('menu'); return true; }
      pause(); setSheet('menu'); return true;
    });
    return () => sub.remove();
  }, [sheet, pause, resume, onExit]);
  useEffect(() => () => { session.current++; if (aiToken.current) aiToken.current.cancelled = true; }, []);
  useEffect(() => { if (phase === 'aiming') refreshGuide(aimRef.current, true); }, [assist]); // eslint-disable-line react-hooks/exhaustive-deps

  const exitMatch = () => { session.current++; if (aiToken.current) aiToken.current.cancelled = true; persist(); onExit(); };
  const finishToResults = () => {
    const n = holeList.current.length; const { t } = tally(); const w = lastWinner === 1 ? 'p1' : lastWinner === 2 ? 'p2' : 'draw'; const st = stats.current;
    const summary: MatchSummary = {
      winner: w, scores: [t.p1, t.p2], roundsWon: [t.p1, t.p2], roundCount: n, durationSec: Math.round((Date.now() - startedAt.current) / 1000), reason: 'rounds',
      stats: { strokes: st.strokes, holesInOne: st.holesInOne, eagles: st.eagles, birdies: st.birdies, pars: st.pars, penalties: st.penalties, holesCompleted: st.holesDone },
    };
    useSportsStore.getState().saveGolf(null);
    if (onFinish) onFinish(w, summary); else onExit();
  };
  const idx = COURSES.findIndex(c => c.id === courseId);
  const nextCourse = () => { const nc = COURSES[(idx + 1) % COURSES.length]; setSelected(nc.id); setCourseId(nc.id); setSheet(null); setPaused(false); finished.current = false; scores.current = [[], []]; penList.current = [[], []]; holeIdx.current = 0; playoff.current = 0; poScores.current = []; stats.current = freshGolfStats(); startedAt.current = Date.now(); setTimeout(() => startPlayerHole(0), 0); };
  const restart = () => { useSportsStore.getState().saveGolf(null); begin(courseId); };

  // ---- render ----
  const h = phase === 'select' ? course.holes[0] : holeNow();
  const nHoles = holeList.current.length;
  const interactive = !frozen && humanTurn && phase === 'aiming';
  const progress = useSportsStore(s => s.progress);
  const bestKey = (id: string) => `${id}:${settings.holes}`;
  const chip = (p: 0 | 1) => {
    const active = current.current === p && phase !== 'over' && phase !== 'select';
    const done = scores.current[p].filter((v): v is number => v != null);
    const now = active && scores.current[p][holeIdx.current] == null ? curStrokes.current + curPens.current * h.penalty : 0;
    return (
      <View style={[styles.player, active && styles.playerOn, p === 1 && { flexDirection: 'row-reverse' }]} testID={`golf-player-${p + 1}`} accessibilityLabel={`${names[p]}${active ? ', your turn' : ''}, total ${total(done) + now}`}>
        <View style={[styles.dot, { backgroundColor: P_COL[p] }]} />
        <View style={{ flex: 1, paddingHorizontal: 6 }}>
          <Text style={styles.pname} numberOfLines={1}>{names[p]}</Text>
          <Text style={styles.pmeta}>{active ? `Strokes ${now}` : 'Waiting'} · Total {total(done) + now}</Text>
        </View>
      </View>
    );
  };
  const result = (w: 0 | 1 | 2) => (w === 0 ? 'It is a tie' : ai ? (w === 1 ? 'You win!' : 'You lose') : `${names[w - 1]} wins!`);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 4, paddingBottom: Math.max(insets.bottom, 6) }]} testID="golf-screen">
      {phase === 'select' ? (
        <View style={styles.flex}>
          <View style={styles.selTop}>
            <IconButton testID="golf-back" label="Back" glyph="←" onPress={onExit} />
            <View style={{ flex: 1 }}>
              <Text style={styles.selTitle}>Choose a course</Text>
              <Text style={styles.selSub}>{settings.holes} holes · {settings.format === 'match' ? 'Match play' : 'Stroke play'}{ai ? ` · vs ${GOLF_LEVEL_LABEL[settings.level]}` : ''}</Text>
            </View>
          </View>
          <ScrollView contentContainerStyle={styles.grid} testID="golf-course-list">
            {COURSES.map(c => {
              const best = progress.best[bestKey(c.id)]; const done = progress.completed[c.id] ?? 0; const on = selected === c.id;
              return (
                <View key={c.id} style={[styles.card, on && styles.cardOn]} testID={`golf-course-${c.id}`} accessibilityRole="button" accessibilityState={{ selected: on }}
                  accessibilityLabel={`${c.name}, ${c.difficulty}${best !== undefined ? `, best ${best}` : ''}`} onStartShouldSetResponder={() => true} onResponderRelease={() => setSelected(c.id)}>
                  <View style={styles.thumb} pointerEvents="none"><CoursePreview course={c} w={120} h={150} /></View>
                  <Text style={styles.cName} numberOfLines={1}>{c.name}</Text>
                  <Text style={styles.cMeta}>{c.difficulty} · Par {c.holes.slice(0, settings.holes).reduce((a, x) => a + x.par, 0)}</Text>
                  <Text style={styles.cMeta}>{best !== undefined ? `Best ${best}` : 'No score yet'}{done > 0 ? ` · ${done}×` : ''}</Text>
                </View>
              );
            })}
          </ScrollView>
          <View style={styles.selBottom}>
            <Text style={styles.selSub} numberOfLines={1}>{findCourse(selected).blurb}</Text>
            <Pill testID="golf-tee-off" label={`Tee off: ${findCourse(selected).name}`} primary onPress={teeOff} />
          </View>
        </View>
      ) : (
        <>
          <View style={styles.top}>
            <IconButton testID="golf-menu" label="Menu" glyph="☰" onPress={() => { pause(); setSheet('menu'); }} />
            {chip(0)}
            <View style={styles.center}>
              <Text style={styles.score} testID="golf-hole">{playoff.current > 0 ? `PO ${playoff.current}` : `${Math.min(holeIdx.current + 1, nHoles)}/${nHoles}`}</Text>
              <Text style={styles.cmeta}>Par {h.par}</Text>
            </View>
            {chip(1)}
          </View>
          <Text style={styles.holeName} numberOfLines={1}>{course.name} · {h.name}</Text>
          <View style={styles.flex}>
            <GolfView testID="golf-view" hole={h} theme={course.theme} design={design} putter={putter} ball={ball.current} sim={sim} clock={clock.current} lowQuality={quality === 'low'}
              aim={aim} guide={guide} guideColor="#FFFFFF" zoom={zoom} interactive={interactive} frozen={frozen} strokeKey={strokeKey} onPointer={onPointer} onEvents={onEvents} onDone={onDone} />
            {toast ? <View style={[styles.toast, toast.bad && { backgroundColor: UI.bad }]} pointerEvents="none" testID="golf-toast"><Text style={styles.toastText}>{toast.text}</Text></View> : null}
            {phase === 'thinking' ? <View style={styles.think} pointerEvents="none"><Text style={styles.thinkText}>Computer is lining up a putt…</Text></View> : null}
            {phase === 'aiming' && humanTurn && aim.pull === 0 && curStrokes.current === 0 && control === 'drag' ? <View style={styles.think} pointerEvents="none"><Text style={styles.thinkText}>Drag back from anywhere, release to putt</Text></View> : null}
          </View>
          <View style={styles.controls}>
            <View style={styles.chips}>
              <ChipButton testID="golf-assist" label={`Guide: ${ASSIST_LABEL[assist]}`} glyph="◎" active={assist !== 'off'} onPress={() => setAssist(ASSISTS[(ASSISTS.indexOf(assist) + 1) % ASSISTS.length])} />
              <ChipButton testID="golf-zoom" label="Zoom" glyph="⊕" active={zoom} onPress={() => setZoom(v => !v)} />
              <ChipButton testID="golf-control" label={control === 'drag' ? 'Drag' : 'Slider'} glyph="☝" onPress={() => setControl(v => (v === 'drag' ? 'slider' : 'drag'))} />
              <NudgeButton dir={-1} onNudge={nudge} testID="golf-nudge-left" disabled={!interactive} />
              <NudgeButton dir={1} onNudge={nudge} testID="golf-nudge-right" disabled={!interactive} />
            </View>
            {control === 'slider' ? <View style={styles.powerRow}><PowerControl testID="golf-power" value={aim.pull} enabled={interactive} onChange={onPower} onRelease={onRelease} /></View> : null}
          </View>
        </>
      )}

      {sheet === 'menu' ? (
        <Sheet title="Paused" testID="golf-menu-sheet">
          <Pill testID="golf-resume" label="Resume" primary onPress={resume} />
          <Pill testID="golf-restart" label="Restart course" onPress={restart} />
          <Pill testID="golf-courses" label="Choose another course" onPress={() => { session.current++; useSportsStore.getState().saveGolf(null); setSheet(null); setPaused(false); setSim(null); setPhase('select'); }} />
          <Pill testID="golf-quit" label="Leave match" onPress={() => setSheet('quit')} />
        </Sheet>
      ) : null}
      {sheet === 'quit' ? (
        <Sheet title="Leave this match?" testID="golf-quit-sheet">
          <Text style={styles.body}>Your progress is saved so you can continue it next time.</Text>
          <Pill testID="golf-quit-yes" label="Leave" primary onPress={exitMatch} />
          <Pill testID="golf-quit-no" label="Keep playing" onPress={() => setSheet('menu')} />
        </Sheet>
      ) : null}
      {sheet === 'restore' ? (
        <Sheet title="Continue your round?" testID="golf-restore-sheet">
          <Text style={styles.body}>You left a round unfinished.</Text>
          <Pill testID="golf-restore-yes" label="Continue" primary onPress={acceptRestore} />
          <Pill testID="golf-restore-no" label="New round" onPress={declineRestore} />
        </Sheet>
      ) : null}
      {sheet === 'hole' ? (
        <Sheet title={playoff.current > 0 ? 'Still level' : `Hole ${holeIdx.current + 1} complete`} testID="golf-hole-sheet">
          <Scorecard holes={holeList.current.map(i => course.holes[i])} scores={scores.current} names={names} />
          {playoff.current > 0 || (scores.current[0].length >= nHoles && scores.current[1].length >= nHoles) ? <Text style={styles.body}>Level after {nHoles} holes: sudden-death playoff hole.</Text> : null}
          <Pill testID="golf-next-hole" label={playoff.current > 0 || holeIdx.current + 1 >= nHoles ? 'Play playoff hole' : 'Next hole'} primary onPress={nextHole} />
        </Sheet>
      ) : null}
      {sheet === 'match' ? (
        <Sheet title={result(lastWinner)} testID="golf-result">
          <Scorecard holes={holeList.current.map(i => course.holes[i])} scores={scores.current} names={names} />
          <Text style={styles.body} testID="golf-result-line">{stats.current.strokes} strokes · {stats.current.birdies + stats.current.eagles + stats.current.holesInOne} under par · {stats.current.penalties} penalties</Text>
          <Pill testID="golf-result-again" label="Play again" primary onPress={restart} />
          {idx < COURSES.length - 1 ? <Pill testID="golf-result-next" label={`Next course: ${COURSES[idx + 1].name}`} onPress={nextCourse} /> : null}
          <Pill testID="golf-result-courses" label="Choose another course" onPress={() => { setSheet(null); setPaused(false); setPhase('select'); }} />
          <Pill testID="golf-result-done" label="Results & other games" onPress={finishToResults} />
        </Sheet>
      ) : null}
    </View>
  );
}

function Scorecard({ holes, scores, names }: { holes: Array<{ number: number; par: number }>; scores: Array<Array<number | null>>; names: [string, string] }) {
  const cell = (t: string, k: string | number, o?: { bold?: boolean; color?: string }) => <Text key={k} style={[styles.sc, o?.bold && { fontWeight: '900' }, o?.color ? { color: o.color } : null]}>{t}</Text>;
  const colorFor = (v: number | null, par: number) => (v == null ? UI.muted : v < par ? UI.good : v > par ? UI.bad : UI.text);
  return (
    <View style={styles.card2} testID="golf-scorecard">
      <View style={styles.scRow}><Text style={[styles.sc, styles.scName]}>Hole</Text>{holes.map((x, i) => cell(`${i + 1}`, i, { bold: true }))}{cell('Tot', 't', { bold: true })}</View>
      <View style={styles.scRow}><Text style={[styles.sc, styles.scName]}>Par</Text>{holes.map((x, i) => cell(`${x.par}`, i))}{cell(`${holes.reduce((a, x) => a + x.par, 0)}`, 't')}</View>
      {[0, 1].map(p => (
        <View style={styles.scRow} key={p}>
          <Text style={[styles.sc, styles.scName, { color: P_COL[p] }]} numberOfLines={1}>{names[p].split(' ·')[0]}</Text>
          {holes.map((x, i) => cell(scores[p][i] == null ? '–' : `${scores[p][i]}`, i, { color: colorFor(scores[p][i] ?? null, x.par) }))}
          {cell(`${total(scores[p])}${scores[p].some(v => v != null) ? ` (${sgn(scores[p].reduce<number>((a, v, i) => a + (v == null ? 0 : v - holes[i].par), 0))})` : ''}`, 't', { bold: true })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: UI.bg }, flex: { flex: 1 },
  selTop: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingBottom: 6 },
  selTitle: { color: UI.text, fontWeight: '900', fontSize: 20 }, selSub: { color: UI.muted, fontSize: 12, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, padding: 10, justifyContent: 'center' },
  card: { width: 150, backgroundColor: UI.card, borderRadius: 16, borderWidth: 2, borderColor: UI.ink, padding: 8, alignItems: 'center' },
  cardOn: { borderColor: UI.accent, backgroundColor: UI.card2 },
  thumb: { width: 120, height: 150, borderRadius: 10, overflow: 'hidden', marginBottom: 6 },
  cName: { color: UI.text, fontWeight: '900', fontSize: 13 }, cMeta: { color: UI.muted, fontSize: 10, fontWeight: '700' },
  selBottom: { paddingHorizontal: 12, paddingTop: 6, gap: 6 },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 6, minHeight: 56 },
  player: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: UI.card, borderRadius: 14, paddingHorizontal: 8, paddingVertical: 5, borderWidth: 2, borderColor: UI.ink, minHeight: 50 },
  playerOn: { borderColor: UI.accent, backgroundColor: UI.card2 }, dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: UI.ink },
  pname: { color: UI.text, fontWeight: '800', fontSize: 12 }, pmeta: { color: UI.muted, fontSize: 10, fontWeight: '700' },
  center: { alignItems: 'center', minWidth: 50 }, score: { color: UI.text, fontSize: 18, fontWeight: '900' }, cmeta: { color: UI.muted, fontSize: 10, fontWeight: '800' },
  holeName: { color: UI.muted, fontSize: 11, fontWeight: '800', textAlign: 'center', paddingBottom: 2 },
  toast: { position: 'absolute', top: 10, alignSelf: 'center', maxWidth: '90%', backgroundColor: UI.card2, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 2, borderColor: UI.ink },
  toastText: { color: UI.text, fontWeight: '800', fontSize: 13, textAlign: 'center' },
  think: { position: 'absolute', bottom: 8, alignSelf: 'center', backgroundColor: 'rgba(10,7,16,0.78)', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6 },
  thinkText: { color: UI.text, fontWeight: '700', fontSize: 12 },
  controls: { paddingHorizontal: 8, paddingTop: 4, gap: 6 },
  chips: { flexDirection: 'row', gap: 5, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' },
  powerRow: { flexDirection: 'row' },
  body: { color: UI.muted, fontSize: 14, lineHeight: 20, marginBottom: 10 },
  card2: { backgroundColor: UI.card, borderRadius: 12, padding: 8, marginBottom: 10, gap: 4 },
  scRow: { flexDirection: 'row', alignItems: 'center' }, sc: { flex: 1, color: UI.text, fontSize: 12, fontWeight: '700', textAlign: 'center' }, scName: { flex: 2.2, textAlign: 'left' },
});
