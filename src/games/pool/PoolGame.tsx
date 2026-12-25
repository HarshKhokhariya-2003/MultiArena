import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { AppState, BackHandler, StyleSheet, Text, Vibration, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { GameScreenProps, MatchSummary } from '../registry/gameTypes';
import { getSoundEngine } from '../shared/audio/SoundEngine';
import type { SoundId } from '../shared/audio/SoundIds';
import { SeededRandom } from '../shared/ai/SeededRandom';
import { IconButton, Pill, Sheet, UI } from '../shared/premiumBoard/MatchUi';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { useSportsStore } from '../../stores/useSportsStore';
import { aiPushOutChoice, planShot, type CancelToken } from './PoolAI';
import { PoolSim, inBounds, makeBall, overlaps } from './PoolPhysics';
import { rack, spot } from './PoolRack';
import { choosePushOut, initialState, needsCall, remainingFor, resolveShot, type PoolState, type Resolution } from './PoolRules';
import { POCKETS, findTable } from './PoolTables';
import { findCue } from './PoolCues';
import { LEVEL_NAMES, freshPoolStats, makePoolSave, parsePoolOptions, restorePool, type PoolStats } from './PoolSupport';
import { predictShot, type Prediction } from './ShotPredictor';
import { FOOT_X, HEAD_X, TABLE, type Aid, type BallBody, type PoolEvent, type ShotInput } from './PoolTypes';
import { BALL_COLORS } from './PoolRender';
import { PoolView, type StrikeAnim } from './components/PoolView';
import { ChipButton, NudgeButton, PowerControl, SpinSelector } from './components/PoolControls';
import { newRecord } from './PoolPhysics';

const { R, W } = TABLE;
const MIN_POWER = 0.04;
type Phase = 'placing' | 'aiming' | 'striking' | 'rolling' | 'thinking' | 'between' | 'over';
const AIDS: Aid[] = ['off', 'short', 'standard', 'full'];
const AID_LABEL: Record<Aid, string> = { off: 'Off', short: 'Short', standard: 'Guide', full: 'Full' };
const clampAngle = (a: number): number => { let x = a % (Math.PI * 2); if (x > Math.PI) x -= Math.PI * 2; if (x < -Math.PI) x += Math.PI * 2; return x; };

function validPlacement(balls: readonly BallBody[], x: number, y: number, zone: 'any' | 'head'): boolean {
  const maxX = zone === 'head' ? HEAD_X : TABLE.L - R;
  if (x < R || x > maxX || y < R || y > W - R) return false;
  if (overlaps(balls, x, y, 0, 1)) return false;
  for (const k of POCKETS) if (Math.hypot(k.x - x, k.y - y) < k.r + 4) return false;
  return true;
}

export default function PoolScreen(props: GameScreenProps) {
  const { mode, difficulty, options, player1, player2, onExit, onFinish } = props;
  const settings = useMemo(() => parsePoolOptions(options, difficulty), [options, difficulty]);
  const sig = `${mode}|${settings.ruleset}|${settings.level}|${settings.rounds}`;
  const insets = useSafeAreaInsets();
  const sfx = useSettingsStore(s => s.sound);
  const haptics = useSettingsStore(s => s.haptics);
  const quality = useSettingsStore(s => s.graphicsQuality);
  const theme = useMemo(() => findTable(settings.table), [settings.table]);
  const cue = useMemo(() => findCue(settings.cue), [settings.cue]);
  const names: [string, string] = [player1.name, mode === 'ai' ? `Computer · ${LEVEL_NAMES[settings.level]}` : player2.name];
  const ai = mode === 'ai';
  const winsNeeded = Math.ceil(settings.rounds / 2);

  const [, bump] = useReducer((x: number) => x + 1, 0);
  const [table, setTable] = useState<BallBody[]>(() => rack(settings.ruleset, new SeededRandom(1)));
  const tableRef = useRef<BallBody[]>(table);
  const rules = useRef<PoolState>(initialState(settings.ruleset, 0));
  const [phase, setPhaseState] = useState<Phase>('aiming');
  const phaseRef = useRef<Phase>('aiming');
  const setPhase = (p: Phase) => { phaseRef.current = p; setPhaseState(p); };
  const [sim, setSim] = useState<PoolSim | null>(null);
  const [strike, setStrike] = useState<StrikeAnim | null>(null);
  const [aim, setAim] = useState({ angle: 0, pull: 0 });
  const aimRef = useRef({ angle: 0, spinX: 0, spinY: 0 });
  const [spinUi, setSpinUi] = useState({ x: 0, y: 0 });
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [placing, setPlacing] = useState<{ x: number; y: number; valid: boolean; zone: 'any' | 'head' } | null>(null);
  const [called, setCalled] = useState<number | null>(null);
  const calledRef = useRef<number | null>(null);
  const [pushOut, setPushOut] = useState(false);
  const [rackKey, setRackKey] = useState(1);
  const [aid, setAid] = useState<Aid>(settings.aid);
  const [aimLock, setAimLock] = useState(false);
  const [precision, setPrecision] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [paused, setPaused] = useState(false);
  const [sheet, setSheet] = useState<null | 'menu' | 'quit' | 'restore' | 'round' | 'match' | 'pushout'>(null);
  const [toast, setToast] = useState<{ text: string; bad: boolean } | null>(null);
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const scoresRef = useRef<[number, number]>([0, 0]);
  const roundRef = useRef(1);
  const starter = useRef<0 | 1>(0);
  const stats = useRef<PoolStats>(freshPoolStats());
  const session = useRef(0);
  const aiToken = useRef<CancelToken | null>(null);
  const resolvedFor = useRef<PoolSim | null>(null);
  const meta = useRef<{ shot: ShotInput; called: number | null; pushOut: boolean; before: PoolState; breakShot: boolean } | null>(null);
  const startedAt = useRef(Date.now());
  const seed = useRef(Date.now() >>> 0);
  const finished = useRef(false);
  const initDone = useRef(false);
  const lastPredict = useRef(0);
  const predictTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timerLeft = useRef(settings.timer);
  const [timerUi, setTimerUi] = useState(settings.timer);
  const pointer = useRef<{ lastAngle: number | null }>({ lastAngle: null });
  const rng = useRef(new SeededRandom(seed.current));
  const lastMatchWinner = useRef<0 | 1 | null>(null);

  const play = useCallback((id: SoundId, vol = 1) => { if (sfx) getSoundEngine().play(id, vol); }, [sfx]);
  const buzz = useCallback((ms: number) => { if (haptics) Vibration.vibrate(ms); }, [haptics]);
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(null), 2600); return () => clearTimeout(t); }, [toast]);

  const state = rules.current;
  const me = state.current;
  const humanTurn = !(ai && me === 1);
  const over = state.winner !== null;

  // ---------- prediction ----------
  const refreshPrediction = useCallback((power?: number) => {
    const run = () => {
      predictTimer.current = null; lastPredict.current = Date.now();
      if (phaseRef.current !== 'aiming' || aid === 'off') { setPrediction(null); return; }
      const a = aimRef.current;
      setPrediction(predictShot(tableRef.current, { angle: a.angle, power: power !== undefined && power > 0.04 ? power : 0.6, spinX: a.spinX, spinY: a.spinY }, aid));
    };
    if (Date.now() - lastPredict.current > 45) run();
    else if (!predictTimer.current) predictTimer.current = setTimeout(run, 50);
  }, [aid]);
  useEffect(() => { refreshPrediction(); }, [aid, phase, refreshPrediction]);
  useEffect(() => () => { if (predictTimer.current) clearTimeout(predictTimer.current); }, []);

  // ---------- persistence ----------
  const persist = useCallback(() => {
    if (finished.current || rules.current.winner !== null) { useSportsStore.getState().savePool(null); return; }
    if (phaseRef.current === 'rolling' || phaseRef.current === 'striking') return;
    useSportsStore.getState().savePool(makePoolSave(sig, settings.ruleset, tableRef.current, rules.current, scoresRef.current, roundRef.current, starter.current, stats.current, seed.current));
  }, [sig, settings.ruleset]);

  // ---------- turns ----------
  const cueStartPos = (): void => { const c = tableRef.current[0]; c.x = HEAD_X; c.y = W / 2; };

  const aimAtNearest = useCallback(() => {
    const t = tableRef.current; const c = t[0];
    const targets = t.filter(b => b.id !== 0 && b.status === 'live');
    const near = targets.sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
    aimRef.current.angle = near ? Math.atan2(near.y - c.y, near.x - c.x) : 0;
    setAim({ angle: aimRef.current.angle, pull: 0 });
  }, []);

  const startTimer = () => { timerLeft.current = settings.timer; setTimerUi(settings.timer); };

  const beginTurn = useCallback(() => {
    const s = rules.current; const mySession = session.current;
    if (s.winner !== null) return;
    setCalled(null); calledRef.current = null; setPushOut(false); setPlacing(null); setPrediction(null);
    startTimer();
    const cueBall = tableRef.current[0];
    const aiTurn = ai && s.current === 1;
    if (s.pushOutChoicePending) {
      if (aiTurn) { const play2 = aiPushOutChoice(tableRef.current, s, settings.level); rules.current = choosePushOut(s, play2); setToast({ text: play2 ? 'Computer plays on after the push-out' : 'Computer passes the shot back', bad: false }); bump(); setTimeout(() => { if (session.current === mySession) beginTurn(); }, 700); return; }
      setSheet('pushout'); setPaused(true); return;
    }
    if (cueBall.status !== 'live' || s.ballInHand) {
      if (s.breakPending) { cueBall.status = 'live'; cueStartPos(); }
      else if (cueBall.status !== 'live' || !validPlacement(tableRef.current, cueBall.x, cueBall.y, s.handZone)) {
        // the cue ball was pocketed: it re-enters at the head spot (or the nearest free spot) for the player to move
        cueBall.status = 'live'; cueBall.vx = cueBall.vy = cueBall.wx = cueBall.wy = cueBall.wz = 0;
        cueBall.x = HEAD_X; cueBall.y = W / 2;
        for (let i = 0; i < 40 && !validPlacement(tableRef.current, cueBall.x, cueBall.y, s.handZone); i++) cueBall.y = W / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 70;
      }
    }
    setTable(tableRef.current.slice()); 
    if (aiTurn) { runAi(); return; }
    if (s.ballInHand && !s.breakPending) {
      setPhase('placing'); setPlacing({ x: cueBall.x, y: cueBall.y, valid: validPlacement(tableRef.current, cueBall.x, cueBall.y, s.handZone), zone: s.handZone });
      setToast({ text: `${names[s.current]}: place the cue ball`, bad: false });
    } else { setPhase('aiming'); aimAtNearest(); refreshPrediction(); if (s.breakPending) setToast({ text: `${names[s.current]} to break`, bad: false }); }
    bump();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ai, settings.level]);

  const startRound = useCallback((first: 0 | 1) => {
    session.current++; if (aiToken.current) aiToken.current.cancelled = true;
    seed.current = (Date.now() + roundRef.current * 977) >>> 0; rng.current = new SeededRandom(seed.current);
    const balls = rack(settings.ruleset, rng.current);
    tableRef.current = balls; rules.current = initialState(settings.ruleset, first); resolvedFor.current = null;
    setTable(balls.slice()); setSim(null); setStrike(null); setRackKey(k => k + 1); setAim({ angle: 0, pull: 0 });
    aimRef.current = { angle: 0, spinX: 0, spinY: 0 }; setSpinUi({ x: 0, y: 0 }); setSheet(null); setPaused(false); setPhase('aiming');
    beginTurn();
  }, [settings.ruleset, beginTurn]);

  // ---------- setup ----------
  useEffect(() => {
    if (initDone.current) return;
    initDone.current = true;
    const saved = useSportsStore.getState().pool;
    if (saved && saved.sig === sig && restorePool(saved)) { setSheet('restore'); setPaused(true); }
    else { if (saved) useSportsStore.getState().savePool(null); startRound(0); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const acceptRestore = () => {
    const saved = useSportsStore.getState().pool; const r = saved ? restorePool(saved) : null;
    if (!saved || !r) { useSportsStore.getState().savePool(null); setSheet(null); setPaused(false); startRound(0); return; }
    session.current++;
    tableRef.current = r.balls; rules.current = r.state; scoresRef.current = [saved.scores[0], saved.scores[1]]; setScores(scoresRef.current);
    roundRef.current = saved.round; starter.current = saved.starter; seed.current = saved.seed;
    const st = saved.stats; stats.current = { shots: st.shots ?? 0, pocketed: st.pocketed ?? 0, fouls: st.fouls ?? 0, scratches: st.scratches ?? 0, breaks: st.breaks ?? 0, streak: st.streak ?? 0, best: st.best ?? 0, accurate: st.accurate ?? 0, total: [st.t0 ?? 0, st.t1 ?? 0] };
    setTable(r.balls.slice()); setSheet(null); setPaused(false); setRackKey(k => k + 1); beginTurn();
  };
  const declineRestore = () => { useSportsStore.getState().savePool(null); setSheet(null); setPaused(false); startRound(0); };

  // ---------- AI ----------
  function runAi(): void {
    const s = rules.current; const mySession = session.current;
    setPhase('thinking'); bump();
    const token: CancelToken = { cancelled: false }; aiToken.current = token;
    const started = Date.now();
    void planShot(tableRef.current, s, settings.level, rng.current, token).then(async plan => {
      if (!plan || token.cancelled || session.current !== mySession) return;
      const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
      await wait(Math.max(0, 650 - (Date.now() - started)));
      if (token.cancelled || session.current !== mySession) return;
      const c = tableRef.current[0];
      if (plan.place) { c.status = 'live'; c.x = plan.place.x; c.y = plan.place.y; setTable(tableRef.current.slice()); play('plPlace', 0.6); await wait(350); }
      if (token.cancelled || session.current !== mySession) return;
      // turn the cue toward the target, then draw it back, then strike
      const from = aimRef.current.angle; const delta = clampAngle(plan.angle - from);
      aimRef.current = { angle: from, spinX: plan.spinX, spinY: plan.spinY }; setSpinUi({ x: plan.spinX, y: plan.spinY });
      setPhase('thinking');
      const steps = 14;
      for (let i = 1; i <= steps; i++) { await wait(28); if (token.cancelled || session.current !== mySession) return; aimRef.current.angle = from + (delta * i) / steps; setAim({ angle: aimRef.current.angle, pull: 0 }); }
      for (let i = 1; i <= 10; i++) { await wait(32); if (token.cancelled || session.current !== mySession) return; setAim({ angle: aimRef.current.angle, pull: (plan.power * i) / 10 }); }
      await wait(120);
      if (token.cancelled || session.current !== mySession) return;
      calledRef.current = plan.called; setCalled(plan.called);
      fire({ angle: plan.angle, power: plan.power, spinX: plan.spinX, spinY: plan.spinY }, plan.called, plan.pushOut);
    });
  }

  // ---------- shooting ----------
  const fire = (shot: ShotInput, callPocket: number | null, push: boolean): void => {
    if (phaseRef.current === 'striking' || phaseRef.current === 'rolling' || rules.current.winner !== null) return;
    meta.current = { shot, called: callPocket, pushOut: push, before: rules.current, breakShot: rules.current.breakPending };
    setPhase('striking'); setPrediction(null); setPlacing(null);
    setAim({ angle: shot.angle, pull: shot.power });
    setStrike({ start: Date.now(), pull: shot.power, ms: 130 });
  };

  const onStrikeDone = useCallback(() => {
    const m = meta.current; if (!m || phaseRef.current !== 'striking') return;
    const s = new PoolSim(tableRef.current);
    s.strike(m.shot);
    play(m.breakShot ? 'plBreak' : 'plCue', 0.45 + 0.55 * m.shot.power); buzz(m.breakShot ? 35 : 12);
    setStrike(null); setSim(s); setPhase('rolling'); setAim(a => ({ angle: a.angle, pull: 0 }));
  }, [play, buzz]);

  const onSimEvents = useCallback((events: PoolEvent[]) => {
    // the loudest few impacts per frame: break shots never pile up into noise
    const top = events.slice().sort((a, b) => ('speed' in b ? b.speed : 0) - ('speed' in a ? a.speed : 0)).slice(0, 4);
    for (const e of top) {
      if (e.type === 'ball') play((['plBallA', 'plBallB', 'plBallC'] as const)[(e.a * 3 + e.b) % 3], Math.min(1, 0.2 + e.speed / 4200));
      else if (e.type === 'cushion') play((['plCushionA', 'plCushionB'] as const)[e.id % 2], Math.min(1, 0.2 + e.speed / 3500));
      else if (e.type === 'pocket') { play((['plPocketA', 'plPocketB'] as const)[e.pocket % 2], 0.9); buzz(18); }
    }
  }, [play, buzz]);

  const applyResolution = useCallback((res: Resolution, simBalls: BallBody[], shooter: 0 | 1, rec: PoolSim['record'], wasBreak: boolean) => {
    const bs = simBalls.map(b => ({ ...b }));
    for (const id of res.respotted) spot(bs, id);
    tableRef.current = bs; rules.current = res.state;
    setTable(bs.slice());
    const st = stats.current;
    if (shooter === 0 || !ai) {
      // statistics are kept for player 1 only; player 2 is the computer or the second human
    }
    if (shooter === 0) {
      st.shots++; if (res.scored.length) { st.accurate++; st.pocketed += res.scored.length; st.streak += res.scored.length; st.best = Math.max(st.best, st.streak); } else st.streak = 0;
      if (res.foul) st.fouls++; if (rec.cuePocketed) st.scratches++;
      if (wasBreak && res.breakLegal) st.breaks++;
    } else if (res.scored.length) st.total[1] += res.scored.length;
    if (shooter === 0) st.total[0] += res.scored.length;
  }, [ai]);

  const finishMatchRound = useCallback((winner: 0 | 1, text: string) => {
    if (finished.current) return;
    const sc: [number, number] = [scoresRef.current[0], scoresRef.current[1]]; sc[winner]++;
    scoresRef.current = sc; setScores(sc);
    setToast({ text, bad: false });
    useSportsStore.getState().savePool(null);
    const matchDone = sc[winner] >= winsNeeded;
    setPhase('over');
    play(matchDone ? 'win' : 'plTurn'); buzz(40);
    lastMatchWinner.current = winner;
    const mySession = session.current;
    setTimeout(() => { if (session.current !== mySession) return; if (matchDone) { finished.current = true; } setSheet(matchDone ? 'match' : 'round'); }, 1100);
  }, [winsNeeded, play, buzz]);

  const onSimDone = useCallback(() => {
    const s = sim; const m = meta.current;
    if (!s || !m || resolvedFor.current === s) return;
    resolvedFor.current = s;
    const res = resolveShot(m.before, s.record, { called: m.called, pushOut: m.pushOut });
    const shooter = m.before.current;
    applyResolution(res, s.balls, shooter, s.record, m.breakShot);
    setSim(null);
    if (res.foul) { play('plFoul'); buzz(60); setToast({ text: res.foul + (res.warning ? `. ${res.warning}` : ''), bad: true }); }
    else if (res.assigned) setToast({ text: `${names[shooter]} has ${res.assigned}`, bad: false });
    else if (res.messages.length) setToast({ text: res.messages[res.messages.length - 1], bad: false });
    else if (res.scored.length) setToast({ text: `${res.scored.length > 1 ? `${res.scored.length} balls` : 'Pocketed'}! Shoot again`, bad: false });
    if (res.state.winner !== null) { finishMatchRound(res.state.winner, res.state.reason); return; }
    if (res.state.current !== shooter && !res.foul) play('plTurn', 0.7);
    persist();
    const mySession = session.current;
    setPhase('between'); bump();
    setTimeout(() => { if (session.current === mySession && rules.current.winner === null) beginTurn(); }, res.foul ? 1100 : 750);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sim, applyResolution, finishMatchRound, persist, play, buzz, beginTurn]);

  // ---------- shot clock ----------
  useEffect(() => {
    if (settings.timer === 0) return undefined;
    const iv = setInterval(() => {
      const ph = phaseRef.current;
      if (paused || sheet !== null || (ph !== 'aiming' && ph !== 'placing') || !humanTurn) return;
      timerLeft.current -= 1; setTimerUi(timerLeft.current);
      if (timerLeft.current <= 0) {
        const before = rules.current;
        const res = resolveShot(before, (() => { const r = newRecord(); return r; })(), { called: null, pushOut: false });
        applyResolution(res, tableRef.current, before.current, newRecord(), before.breakPending);
        setPlacing(null); setPrediction(null); play('plFoul'); setToast({ text: 'Out of time: foul', bad: true });
        if (res.state.winner !== null) { finishMatchRound(res.state.winner, res.state.reason); return; }
        setPhase('between'); const s2 = session.current; setTimeout(() => { if (session.current === s2) beginTurn(); }, 900); bump();
      }
    }, 1000);
    return () => clearInterval(iv);
  }, [settings.timer, paused, sheet, humanTurn, applyResolution, finishMatchRound, beginTurn, play]);

  // ---------- touch input ----------
  const onPointer = useCallback((kind: 'down' | 'move' | 'up', x: number, y: number) => {
    const s = rules.current; const ph = phaseRef.current;
    if (paused || sheet !== null) return;
    if (!(ai && s.current === 1)) { /* human */ } else return;
    const c = tableRef.current[0];
    if (ph === 'placing') {
      if (kind === 'up') return;
      const px = Math.max(R, Math.min(s.handZone === 'head' ? HEAD_X : TABLE.L - R, x)); const py = Math.max(R, Math.min(W - R, y));
      c.x = px; c.y = py; c.status = 'live';
      setPlacing({ x: px, y: py, valid: validPlacement(tableRef.current, px, py, s.handZone), zone: s.handZone });
      return;
    }
    if (ph !== 'aiming') return;
    // tapping a pocket calls it for the 8-ball
    if (needsCall(s) && kind === 'down') {
      let best = -1; let bd = 150;
      POCKETS.forEach((k, i) => { const d = Math.hypot(k.x - x, k.y - y); if (d < bd) { bd = d; best = i; } });
      if (best >= 0) { calledRef.current = best; setCalled(best); play('plPlace', 0.5); return; }
    }
    if (aimLock) return;
    const dx = x - c.x; const dy = y - c.y;
    if (Math.hypot(dx, dy) < 38) return;
    const target = Math.atan2(dy, dx);
    if (precision) {
      const last = pointer.current.lastAngle;
      if (kind !== 'down' && last !== null) aimRef.current.angle = clampAngle(aimRef.current.angle + clampAngle(target - last) * 0.18);
      pointer.current.lastAngle = kind === 'up' ? null : target;
    } else aimRef.current.angle = target;
    setAim(a => ({ angle: aimRef.current.angle, pull: a.pull })); refreshPrediction();
  }, [ai, paused, sheet, aimLock, precision, refreshPrediction, play]);

  const confirmPlacement = () => {
    const s = rules.current; const c = tableRef.current[0];
    if (!placing || !placing.valid) return;
    c.x = placing.x; c.y = placing.y; c.status = 'live'; s.ballInHand = false;
    setPlacing(null); setPhase('aiming'); play('plPlace'); aimAtNearest(); refreshPrediction(); setTable(tableRef.current.slice());
  };
  const startRepositioning = () => {
    const s = rules.current; if (!s.ballInHand || phaseRef.current !== 'aiming') return;
    const c = tableRef.current[0]; setPhase('placing'); setPrediction(null);
    setPlacing({ x: c.x, y: c.y, valid: validPlacement(tableRef.current, c.x, c.y, s.handZone), zone: s.handZone });
  };

  const onPower = (v: number) => { if (phaseRef.current !== 'aiming') return; setAim(a => ({ angle: a.angle, pull: v })); if (v > 0.04) refreshPrediction(v); };
  const onRelease = (v: number) => {
    if (phaseRef.current !== 'aiming') return;
    if (v < MIN_POWER) { setAim(a => ({ angle: a.angle, pull: 0 })); return; }
    if (needsCall(rules.current) && calledRef.current === null) { setToast({ text: 'Tap the pocket you are calling for the 8-ball', bad: true }); setAim(a => ({ angle: a.angle, pull: 0 })); return; }
    const a = aimRef.current;
    fire({ angle: a.angle, power: v, spinX: a.spinX, spinY: a.spinY }, calledRef.current, pushOut);
  };
  const nudge = (d: number) => { if (phaseRef.current !== 'aiming') return; aimRef.current.angle = clampAngle(aimRef.current.angle + d * 0.0017453); setAim(a => ({ angle: aimRef.current.angle, pull: a.pull })); refreshPrediction(); };
  const onSpin = (sx: number, sy: number) => { aimRef.current.spinX = sx; aimRef.current.spinY = sy; setSpinUi({ x: sx, y: sy }); refreshPrediction(); };

  // ---------- lifecycle ----------
  const pause = useCallback(() => { if (finished.current || paused) return; setPaused(true); if (aiToken.current) aiToken.current.cancelled = true; persist(); }, [paused, persist]);
  const resume = useCallback(() => {
    setPaused(false); setSheet(null);
    // an AI plan that was cancelled by the pause is simply restarted at the same shot boundary
    if (phaseRef.current === 'thinking' && rules.current.winner === null) beginTurn();
  }, [beginTurn]);
  useEffect(() => { const sub = AppState.addEventListener('change', st => { if (st !== 'active') { pause(); setSheet(p => p ?? 'menu'); } }); return () => sub.remove(); }, [pause]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (sheet === 'match' || sheet === 'round') return false;
      if (sheet !== null) { if (sheet === 'menu') resume(); else setSheet('menu'); return true; }
      pause(); setSheet('menu'); return true;
    });
    return () => sub.remove();
  }, [sheet, pause, resume]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => { session.current++; if (aiToken.current) aiToken.current.cancelled = true; }, []);

  const restartMatch = () => {
    useSportsStore.getState().savePool(null);
    scoresRef.current = [0, 0]; setScores([0, 0]); roundRef.current = 1; finished.current = false; stats.current = freshPoolStats(); startedAt.current = Date.now();
    starter.current = 0; startRound(0);
  };
  const nextRound = () => { roundRef.current++; starter.current = starter.current === 0 ? 1 : 0; startRound(starter.current); };
  const exitMatch = () => { session.current++; if (aiToken.current) aiToken.current.cancelled = true; persist(); onExit(); };
  const finishToResults = () => {
    const sc = scoresRef.current; const winner: 'p1' | 'p2' | 'draw' = sc[0] === sc[1] ? 'draw' : sc[0] > sc[1] ? 'p1' : 'p2'; const st = stats.current;
    const summary: MatchSummary = {
      winner, scores: [sc[0], sc[1]], roundsWon: [sc[0], sc[1]], roundCount: roundRef.current, durationSec: Math.round((Date.now() - startedAt.current) / 1000), reason: 'rounds',
      stats: { ballsPocketed: st.pocketed, fouls: st.fouls, scratches: st.scratches, breakShots: st.breaks, longestStreak: st.best, accuracy: st.shots ? Math.round((100 * st.accurate) / st.shots) : 0, shots: st.shots },
    };
    useSportsStore.getState().savePool(null);
    if (onFinish) onFinish(winner, summary); else onExit();
  };

  // ---------- render ----------
  const frozen = paused || sheet !== null;
  const interactive = !frozen && humanTurn && (phase === 'aiming' || phase === 'placing');
  const showPush = settings.ruleset === 'nine' && state.pushOutAvailable && humanTurn && phase === 'aiming';
  const call8 = needsCall(state) && phase === 'aiming' && humanTurn;
  const matchOver = sheet === 'match';
  const chipFor = (p: 0 | 1) => {
    const rem = remainingFor(state, p);
    const group = state.ruleset === 'eight' ? state.groups[p] : null;
    const active = state.current === p && !over;
    return (
      <View style={[styles.player, active && styles.playerOn, p === 1 && { flexDirection: 'row-reverse' }]} testID={`pool-player-${p + 1}`} accessibilityLabel={`${names[p]}${active ? ', your turn' : ''}${group ? `, ${group}` : ''}`}>
        <View style={[styles.dot, { backgroundColor: p === 0 ? '#3BA3FF' : '#FF6B5E' }]} />
        <View style={{ flex: 1, paddingHorizontal: 6 }}>
          <Text style={styles.pname} numberOfLines={1}>{names[p]}</Text>
          <View style={[styles.balls, p === 1 && { justifyContent: 'flex-end' }]}>
            {state.ruleset === 'eight'
              ? (group === null ? <Text style={styles.pmeta}>{state.open ? 'Open table' : ''}</Text> : [...Array(7)].map((_, i) => { const id = (group === 'solids' ? 1 : 9) + i; return <MiniBall key={id} id={id} down={!state.onTable[id]} />; }))
              : null}
          </View>
        </View>
        {state.ruleset === 'nine' ? <Text style={styles.pmeta}>{state.fouls[p] > 0 ? `Fouls ${state.fouls[p]}` : ''}</Text> : <Text style={styles.pmeta}>{group ? `${rem.length} left` : ''}</Text>}
      </View>
    );
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 4, paddingBottom: Math.max(insets.bottom, 6) }]} testID="pool-screen">
      <View style={styles.top}>
        <IconButton testID="pool-menu" label="Menu" glyph="☰" onPress={() => { pause(); setSheet('menu'); }} />
        {chipFor(0)}
        <View style={styles.center}>
          <Text style={styles.score} testID="pool-score">{scores[0]} – {scores[1]}</Text>
          <Text style={styles.cmeta}>{settings.ruleset === 'eight' ? '8-Ball' : '9-Ball'}{settings.rounds > 1 ? ` · R${roundRef.current}` : ''}</Text>
        </View>
        {chipFor(1)}
        {settings.timer > 0 ? <View style={[styles.timer, timerUi <= 5 && { backgroundColor: UI.bad }]}><Text style={styles.timerText} testID="pool-timer">{timerUi}</Text></View> : null}
      </View>
      {settings.ruleset === 'nine' ? <View style={styles.nineRow}>{[...Array(9)].map((_, i) => <MiniBall key={i} id={i + 1} down={!state.onTable[i + 1]} />)}</View> : null}
      <View style={styles.tableWrap}>
        <PoolView testID="pool-table" balls={table} sim={sim} theme={theme} cue={cue} lowQuality={quality === 'low'} aim={{ visible: phase === 'aiming' || phase === 'striking' || phase === 'thinking', angle: aim.angle, pull: aim.pull }}
          prediction={prediction} placing={placing} zoom={zoom} calledPocket={called} strike={strike} rackKey={rackKey} interactive={interactive} frozen={frozen}
          onPointer={onPointer} onSimEvents={onSimEvents} onSimDone={onSimDone} onStrikeDone={onStrikeDone} />
        {toast ? <View style={[styles.toast, toast.bad && { backgroundColor: UI.bad }]} pointerEvents="none" testID="pool-toast"><Text style={styles.toastText}>{toast.text}</Text></View> : null}
        {phase === 'thinking' ? <View style={styles.think} pointerEvents="none"><Text style={styles.thinkText}>Computer is lining up a shot…</Text></View> : null}
        {call8 && called === null ? <View style={styles.think} pointerEvents="none"><Text style={styles.thinkText}>Call your pocket for the 8-ball: tap it</Text></View> : null}
      </View>
      <View style={styles.controls}>
        {phase === 'placing' ? (
          <View style={styles.placeRow}>
            <Text style={styles.placeText}>{placing?.valid ? 'Drag to move the cue ball' : 'Not a legal spot'}</Text>
            <Pill testID="pool-place" label="Place cue ball" primary onPress={confirmPlacement} disabled={!placing?.valid} />
          </View>
        ) : (
          <>
            <View style={styles.chips}>
              <ChipButton testID="pool-aid" label={`Aim: ${AID_LABEL[aid]}`} glyph="◎" active={aid !== 'off'} onPress={() => setAid(AIDS[(AIDS.indexOf(aid) + 1) % AIDS.length])} />
              <ChipButton testID="pool-lock" label="Lock" glyph="🔒" active={aimLock} onPress={() => setAimLock(v => !v)} />
              <ChipButton testID="pool-precision" label="Fine" glyph="⌖" active={precision} onPress={() => setPrecision(v => !v)} />
              <ChipButton testID="pool-zoom" label="Zoom" glyph="⊕" active={zoom} onPress={() => setZoom(v => !v)} />
              {state.ballInHand && state.breakPending ? <ChipButton testID="pool-move" label="Move" glyph="✥" onPress={startRepositioning} /> : null}
              {showPush ? <ChipButton testID="pool-push" label="Push out" glyph="⇥" active={pushOut} onPress={() => setPushOut(v => !v)} /> : null}
              <NudgeButton dir={-1} onNudge={nudge} testID="pool-nudge-left" disabled={!interactive} />
              <NudgeButton dir={1} onNudge={nudge} testID="pool-nudge-right" disabled={!interactive} />
            </View>
            <View style={styles.row}>
              <SpinSelector testID="pool-spin" x={spinUi.x} y={spinUi.y} onChange={onSpin} size={78} />
              <PowerControl testID="pool-power" value={aim.pull} enabled={interactive && phase === 'aiming'} onChange={onPower} onRelease={onRelease} />
            </View>
          </>
        )}
      </View>

      {sheet === 'menu' ? (
        <Sheet title="Paused" testID="pool-menu-sheet">
          <Pill testID="pool-resume" label="Resume" primary onPress={resume} />
          <Pill testID="pool-restart" label="Restart match" onPress={restartMatch} />
          <Pill testID="pool-quit" label="Leave match" onPress={() => setSheet('quit')} />
        </Sheet>
      ) : null}
      {sheet === 'quit' ? (
        <Sheet title="Leave this match?" testID="pool-quit-sheet">
          <Text style={styles.body}>Your table is saved, so you can continue it later with the same settings.</Text>
          <Pill testID="pool-quit-yes" label="Leave" primary onPress={exitMatch} />
          <Pill testID="pool-quit-no" label="Keep playing" onPress={() => setSheet('menu')} />
        </Sheet>
      ) : null}
      {sheet === 'restore' ? (
        <Sheet title="Continue your match?" testID="pool-restore-sheet">
          <Text style={styles.body}>You left a pool match unfinished. Pick up where you stopped, or start a new one.</Text>
          <Pill testID="pool-restore-yes" label="Continue" primary onPress={acceptRestore} />
          <Pill testID="pool-restore-no" label="New match" onPress={declineRestore} />
        </Sheet>
      ) : null}
      {sheet === 'pushout' ? (
        <Sheet title="Push-out played" testID="pool-pushout-sheet">
          <Text style={styles.body}>{names[state.pushOutChoicePending ? state.current : 0]}: play from this layout, or hand the shot back?</Text>
          <Pill testID="pool-pushout-play" label="Play from here" primary onPress={() => { rules.current = choosePushOut(rules.current, true); setSheet(null); setPaused(false); beginTurn(); }} />
          <Pill testID="pool-pushout-pass" label="Hand it back" onPress={() => { rules.current = choosePushOut(rules.current, false); setSheet(null); setPaused(false); beginTurn(); }} />
        </Sheet>
      ) : null}
      {sheet === 'round' ? (
        <Sheet title={`${names[lastMatchWinner.current ?? 0]} wins the rack`} testID="pool-round-sheet">
          <Text style={styles.body}>{scores[0]} – {scores[1]}. First to {winsNeeded} wins the match.</Text>
          <Pill testID="pool-next-round" label="Next rack" primary onPress={nextRound} />
        </Sheet>
      ) : null}
      {matchOver ? (
        <Sheet title={ai ? (lastMatchWinner.current === 0 ? 'You win!' : 'You lose') : `${names[lastMatchWinner.current ?? 0]} wins!`} testID="pool-result">
          <Text style={styles.body} testID="pool-result-line">{scores[0]} – {scores[1]} · {stats.current.pocketed} balls pocketed · {stats.current.fouls} fouls · {stats.current.shots ? Math.round((100 * stats.current.accurate) / stats.current.shots) : 0}% accuracy</Text>
          <Pill testID="pool-result-again" label="Play again" primary onPress={restartMatch} />
          <Pill testID="pool-result-settings" label="Change settings" onPress={exitMatch} />
          <Pill testID="pool-result-done" label="Results & other games" onPress={finishToResults} />
        </Sheet>
      ) : null}
    </View>
  );
}

function MiniBall({ id, down }: { id: number; down: boolean }) {
  const stripe = id >= 9;
  const col = BALL_COLORS[id] ?? '#999';
  return (
    <View style={[styles.mini, { backgroundColor: stripe ? '#F6F1E4' : col, borderColor: down ? 'transparent' : UI.ink, opacity: down ? 0.28 : 1 }]}>
      {stripe ? <View style={[styles.miniBand, { backgroundColor: col }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: UI.bg },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 6, minHeight: 56 },
  player: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: UI.card, borderRadius: 14, paddingHorizontal: 8, paddingVertical: 5, borderWidth: 2, borderColor: UI.ink, minHeight: 50 },
  playerOn: { borderColor: UI.accent, backgroundColor: UI.card2 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: UI.ink },
  pname: { color: UI.text, fontWeight: '800', fontSize: 12 },
  pmeta: { color: UI.muted, fontSize: 10, fontWeight: '700' },
  balls: { flexDirection: 'row', gap: 2, marginTop: 2, minHeight: 12, alignItems: 'center' },
  mini: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5, overflow: 'hidden', justifyContent: 'center' },
  miniBand: { height: 5 },
  center: { alignItems: 'center', minWidth: 54 },
  score: { color: UI.text, fontSize: 20, fontWeight: '900' },
  cmeta: { color: UI.muted, fontSize: 9, fontWeight: '800' },
  timer: { width: 34, height: 34, borderRadius: 17, backgroundColor: UI.card2, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: UI.ink },
  timerText: { color: UI.text, fontWeight: '900', fontSize: 13 },
  nineRow: { flexDirection: 'row', justifyContent: 'center', gap: 5, paddingVertical: 3 },
  tableWrap: { flex: 1, marginTop: 2 },
  toast: { position: 'absolute', top: 10, alignSelf: 'center', maxWidth: '90%', backgroundColor: UI.card2, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 2, borderColor: UI.ink },
  toastText: { color: UI.text, fontWeight: '800', fontSize: 13, textAlign: 'center' },
  think: { position: 'absolute', bottom: 8, alignSelf: 'center', backgroundColor: 'rgba(10,7,16,0.78)', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6 },
  thinkText: { color: UI.text, fontWeight: '700', fontSize: 12 },
  controls: { paddingHorizontal: 8, paddingTop: 4, gap: 4 },
  chips: { flexDirection: 'row', gap: 5, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  placeRow: { gap: 6, alignItems: 'center', paddingVertical: 6 },
  placeText: { color: UI.muted, fontWeight: '700', fontSize: 13 },
  body: { color: UI.muted, fontSize: 15, lineHeight: 21, marginBottom: 12 },
});

export { makeBall, inBounds, FOOT_X };
