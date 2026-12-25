import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { AppState, BackHandler, Pressable, StyleSheet, Text, Vibration, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { GameScreenProps, MatchSummary } from '../registry/gameTypes';
import { getSoundEngine } from '../shared/audio/SoundEngine';
import type { SoundId } from '../shared/audio/SoundIds';
import { SeededRandom } from '../shared/ai/SeededRandom';
import { PremiumBoardView, type BoardPiece, type Ghost, type PieceDraw, type PieceMotion } from '../shared/premiumBoard/PremiumBoardView';
import { CHECKERS_BOARD_THEMES, findTheme } from '../shared/premiumBoard/BoardThemes';
import { IconButton, MoveList, Pill, PieceRow, Sheet, UI } from '../shared/premiumBoard/MatchUi';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { useStrategyStore } from '../../stores/useStrategyStore';
import { useTutorialStore } from '../../stores/useTutorialStore';
import { CHECKERS_PROFILES, hashHistoryCheckers, searchCheckers, type CancelToken } from './CheckersAI';
import { CheckersGame } from './CheckersEngine';
import { drawCheckersPiece, findCheckersPieceStyle } from './CheckersPieceArt';
import { CK_LESSONS, CK_LEVEL_NAMES, CkIds, lessonPosition, makeCkSave, parseCheckersOptions, pieceCounts, restoreCheckers, startCount } from './CheckersSupport';
import { VARIANTS, type CheckersEnd, type CheckersMove, type Side } from './CheckersTypes';

const MOVE_MS = 200;
const REASON: Record<CheckersEnd, string> = { 'no-pieces': 'All pieces captured', 'no-moves': 'No legal moves left', resignation: 'Resignation', timeout: 'Time', agreement: 'Draw by agreement', repetition: 'Threefold repetition', 'quiet-moves': 'No progress for too long' };

type Stats = { captures: number; kings: number; multi: number; longest: number; hints: number; undos: number; humanMoves: number; humanMs: number };
const freshStats = (): Stats => ({ captures: 0, kings: 0, multi: 0, longest: 0, hints: 0, undos: 0, humanMoves: 0, humanMs: 0 });
const labelsFor = (n: number): { files: string[]; ranks: string[] } => ({ files: Array.from({ length: n }, (_, i) => String.fromCharCode(97 + i)), ranks: Array.from({ length: n }, (_, i) => String(n - i)) });

export default function CheckersScreen(props: GameScreenProps) {
  const { mode, difficulty, options, player1, player2, onExit, onFinish } = props;
  const settings = useMemo(() => parseCheckersOptions(options, difficulty), [options, difficulty]);
  const n = VARIANTS[settings.variant].size;
  const sig = `${mode}|${settings.variant}|${settings.level}`;
  const insets = useSafeAreaInsets();
  const sfx = useSettingsStore(s => s.sound);
  const haptics = useSettingsStore(s => s.haptics);
  const quality = useSettingsStore(s => s.graphicsQuality);
  const reduceMotion = useSettingsStore(s => s.reduceMotion);
  const tutorialDone = useTutorialStore(s => s.completed.checkers === true);
  const theme = useMemo(() => findTheme(CHECKERS_BOARD_THEMES, settings.theme), [settings.theme]);
  const style = useMemo(() => findCheckersPieceStyle(settings.pieces), [settings.pieces]);

  const [, bump] = useReducer((x: number) => x + 1, 0);
  const gameRef = useRef(new CheckersGame(settings.variant));
  const idsRef = useRef(new CkIds(gameRef.current.start));
  const statsRef = useRef<Stats>(freshStats());
  const human = useRef<Side>(1);
  const rng = useRef(new SeededRandom(Date.now() >>> 0));
  const session = useRef(0);
  const aiToken = useRef<CancelToken | null>(null);
  const turnStart = useRef(Date.now());
  const finished = useRef(false);
  const startedAt = useRef(Date.now());
  const initDone = useRef(false);
  const tutorialGame = useRef<CheckersGame | null>(null);
  const tutorialIds = useRef<CkIds | null>(null);

  const [flipped, setFlipped] = useState(false);
  const [camera, setCamera] = useState<'top' | 'perspective'>(settings.camera);
  const [selected, setSelected] = useState<number | null>(null);
  const [prefix, setPrefix] = useState<number[]>([]);
  const [motions, setMotions] = useState<readonly PieceMotion[]>([]);
  const [ghosts, setGhosts] = useState<readonly Ghost[]>([]);
  const [paused, setPaused] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [sheet, setSheet] = useState<null | 'menu' | 'resign' | 'draw' | 'drawOffer' | 'moves' | 'restore'>(null);
  const [replay, setReplay] = useState<number | null>(null);
  const [hint, setHint] = useState<{ sqs: number[]; text: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [endShown, setEndShown] = useState(false);
  const [lesson, setLesson] = useState<number | null>(null);
  const [lessonDone, setLessonDone] = useState(false);

  const game = gameRef.current;
  const status = game.status();
  const over = status.over;
  const tutorialOn = lesson !== null && tutorialGame.current !== null;
  const activeGame = (): CheckersGame => (tutorialOn ? (tutorialGame.current as CheckersGame) : gameRef.current);

  const play = useCallback((id: SoundId) => { if (sfx) getSoundEngine().play(id); }, [sfx]);
  const buzz = useCallback((ms: number) => { if (haptics) Vibration.vibrate(ms); }, [haptics]);
  useEffect(() => { if (!notice) return undefined; const t = setTimeout(() => setNotice(null), 2600); return () => clearTimeout(t); }, [notice]);

  const drawCache = useRef(new Map<string, PieceDraw>());
  useEffect(() => { drawCache.current.clear(); }, [style, quality]);
  const pieceDraw = (king: boolean, first: boolean): PieceDraw => {
    const k = `${king}${first}`; let d = drawCache.current.get(k);
    if (!d) { const low = quality === 'low'; d = (c, p, g, cx, by, size, a) => drawCheckersPiece(c, p, g, king, first, style, cx, by, size, a, low); drawCache.current.set(k, d); }
    return d;
  };

  const persist = useCallback(() => {
    const g = gameRef.current;
    if (g.status().over) { useStrategyStore.getState().clear('checkers'); return; }
    if (g.moveCount === 0) return;
    useStrategyStore.getState().save(makeCkSave(g, sig, human.current, { ...statsRef.current }));
  }, [sig]);

  // ---------- setup ----------
  useEffect(() => {
    if (initDone.current) return;
    initDone.current = true;
    human.current = settings.side === 'random' ? (Math.random() < 0.5 ? 1 : -1) : settings.side === 'second' ? -1 : 1;
    const saved = useStrategyStore.getState().get('checkers');
    if (saved && saved.sig === sig && restoreCheckers(saved)) { setSheet('restore'); setPaused(true); }
    else {
      if (saved) useStrategyStore.getState().clear('checkers');
      if (!tutorialDone && mode === 'ai') startLesson(0);
    }
    setFlipped(mode === 'ai' && human.current === -1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const acceptRestore = () => {
    const saved = useStrategyStore.getState().get('checkers'); const g = saved ? restoreCheckers(saved) : null;
    if (!saved || !g) { useStrategyStore.getState().clear('checkers'); setSheet(null); setPaused(false); return; }
    gameRef.current = g; const ids = new CkIds(g.start); for (const m of g.history) ids.push(m); idsRef.current = ids;
    human.current = saved.side === '-1' ? -1 : 1; Object.assign(statsRef.current, saved.stats);
    setFlipped(mode === 'ai' && human.current === -1); setSheet(null); setPaused(false); setSelected(null); setPrefix([]); turnStart.current = Date.now(); bump();
  };
  const declineRestore = () => { useStrategyStore.getState().clear('checkers'); setSheet(null); setPaused(false); if (!tutorialDone && mode === 'ai') startLesson(0); };

  // ---------- moves ----------
  const commit = useCallback((m: Pick<CheckersMove, 'from' | 'path'>, byHuman: boolean): boolean => {
    const g = gameRef.current; const side = g.turn;
    const before = g.positionAt(g.moveCount);
    const played = g.play(m);
    if (!played) return false;
    idsRef.current.push(played);
    const nowMs = Date.now(); const s = statsRef.current;
    s.captures += played.captures.length; if (played.captures.length > 1) s.multi++; s.longest = Math.max(s.longest, played.captures.length);
    if (played.promoted) s.kings++;
    if (byHuman) { s.humanMoves++; s.humanMs += nowMs - turnStart.current; }
    turnStart.current = nowMs;
    const ids = idsRef.current.at(g.moveCount); const prev = idsRef.current.at(g.moveCount - 1);
    const seg = reduceMotion ? 1 : MOVE_MS; const end = played.path[played.path.length - 1];
    const mv: PieceMotion[] = []; const gh: Ghost[] = [];
    let at = played.from;
    played.path.forEach((to, i) => {
      mv.push({ key: `p${ids[end]}`, from: at, to, start: nowMs + i * seg, duration: seg, arc: played.captures.length ? 0.25 : 0 });
      const cap = played.captures[i];
      if (cap !== undefined && prev[cap]) { const v = before.board[cap]; gh.push({ key: `p${prev[cap]}`, sq: cap, draw: pieceDraw(Math.abs(v) === 2, v > 0), start: nowMs + (i + 0.5) * seg, duration: 240 }); }
      at = to;
    });
    setMotions(mv); setGhosts(gh);
    play(played.promoted ? 'stKing' : played.captures.length > 1 ? 'stMulti' : played.captures.length ? 'stCapture' : (['stMove1', 'stMove2', 'stMove3'] as const)[Math.floor(Math.random() * 3)]);
    if (played.captures.length) buzz(20);
    setSelected(null); setPrefix([]); setHint(null);
    void side; bump(); persist();
    if (g.status().over) {
      if (!finished.current) { finished.current = true; useStrategyStore.getState().clear('checkers'); setTimeout(() => setEndShown(true), 800); play('win'); }
    }
    return true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persist, reduceMotion, play, buzz, style]);

  // ---------- view ----------
  const viewPly = tutorialOn ? (tutorialGame.current as CheckersGame).moveCount : replay ?? game.moveCount;
  const viewGame = tutorialOn ? (tutorialGame.current as CheckersGame) : game;
  const viewPos = viewGame.positionAt(viewPly);
  const ids = tutorialOn ? (tutorialIds.current as CkIds).at(viewPly) : idsRef.current.at(viewPly);
  const pieces: BoardPiece[] = [];
  for (let sq = 0; sq < viewPos.board.length; sq++) { const v = viewPos.board[sq]; if (v !== 0 && ids[sq]) pieces.push({ key: `p${ids[sq]}`, sq, draw: pieceDraw(Math.abs(v) === 2, v > 0) }); }
  const piecesKey = `${viewPly}|${tutorialOn}|${lesson}|${style.id}|${quality}|${game.moveCount}|${replay}|${settings.variant}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const piecesStable = useMemo(() => pieces, [piecesKey]);

  const turnLegal = viewPly === viewGame.moveCount ? viewGame.legal() : [];
  const candidates = useMemo(() => (selected === null ? [] : activeGame().legal().filter(m => m.from === selected && prefix.every((q, i) => m.path[i] === q))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selected, prefix, game.moveCount, lesson, tutorialOn]);
  const steps = useMemo(() => Array.from(new Set(candidates.filter(m => m.path.length > prefix.length).map(m => m.path[prefix.length]))), [candidates, prefix]);
  const forced = turnLegal.length > 0 && turnLegal[0].captures.length > 0;
  const last = viewPly > 0 ? viewGame.history[viewPly - 1] : null;
  const marks = useMemo(() => ({
    selected, legal: steps, captures: [] as number[], lastMove: last ? [last.from, ...last.path] : [], check: null,
    movable: !paused && replay === null && forced ? Array.from(new Set(turnLegal.map(m => m.from))) : [],
    hint: hint?.sqs,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [selected, steps, viewPly, hint, forced, paused, replay, game.moveCount]);

  const humanMayMove = !paused && !over && replay === null && !thinking && sheet === null && (mode === 'local' || game.turn === human.current) && motions.length === 0;
  const canGrab = useCallback((sq: number): boolean => {
    if (!tutorialOn && !humanMayMove) return false;
    return activeGame().legal().some(m => m.from === sq);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [humanMayMove, tutorialOn, game.moveCount, lesson]);

  const choose = (sq: number, from: number | null, pre: number[]): void => {
    const g = activeGame();
    const cand = g.legal().filter(m => m.from === from && pre.every((q, i) => m.path[i] === q));
    const next = [...pre, sq];
    const exact = cand.filter(m => m.path.length === next.length && m.path.every((q, i) => q === next[i]));
    const extending = cand.filter(m => m.path.length > next.length && m.path.slice(0, next.length).every((q, i) => q === next[i]));
    const byEnd = cand.filter(m => m.path[m.path.length - 1] === sq);
    if (exact.length >= 1 && extending.length === 0) { finishMove(exact[0]); return; }
    if (extending.length === 0 && byEnd.length === 1) { finishMove(byEnd[0]); return; }
    if (extending.length > 0 || exact.length) { setPrefix(next); play('stSelect'); return; }
    play('ttInvalid'); setSelected(null); setPrefix([]);
  };
  const finishMove = (m: CheckersMove): void => {
    if (tutorialOn) {
      const tg = tutorialGame.current as CheckersGame; const played = tg.play(m);
      if (played) { (tutorialIds.current as CkIds).push(played); setMotions([{ key: `p${(tutorialIds.current as CkIds).at(tg.moveCount)[played.path[played.path.length - 1]]}`, from: played.from, to: played.path[played.path.length - 1], start: Date.now(), duration: MOVE_MS }]); setLessonDone(true); setSelected(null); setPrefix([]); play(played.captures.length ? 'stCapture' : 'stMove1'); bump(); }
      return;
    }
    commit(m, true);
  };

  const onTap = useCallback((sq: number) => {
    if (!tutorialOn && !humanMayMove) return;
    if (tutorialOn && lessonDone) return;
    if (selected !== null && steps.includes(sq)) { choose(sq, selected, prefix); return; }
    if (selected !== null && prefix.length === 0 && candidates.some(m => m.path[m.path.length - 1] === sq)) { choose(sq, selected, prefix); return; }
    if (canGrab(sq)) { setSelected(sq === selected ? null : sq); setPrefix([]); play('stSelect'); return; }
    setSelected(null); setPrefix([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, steps, prefix, candidates, canGrab, humanMayMove, tutorialOn, lessonDone]);
  const onGrab = useCallback((sq: number) => { setSelected(sq); setPrefix([]); play('stSelect'); }, [play]);
  const onDrop = useCallback((from: number, to: number | null) => {
    if (to === null || to === from || (tutorialOn && lessonDone)) return;
    const cand = activeGame().legal().filter(m => m.from === from && m.path[m.path.length - 1] === to);
    if (cand.length >= 1) finishMove(cand[0]); else { play('ttInvalid'); setSelected(null); setPrefix([]); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tutorialOn, lessonDone, play]);

  // Motions are cosmetic. Whatever the frame loop does, they are dropped as soon as their time is up so they can never block the game.
  useEffect(() => {
    if (motions.length === 0) return undefined;
    const end = Math.max(...motions.map(m => m.start + m.duration), ...ghosts.map(g => g.start + g.duration));
    const t = setTimeout(() => { setMotions([]); setGhosts([]); }, Math.max(20, end - Date.now() + 30));
    return () => clearTimeout(t);
  }, [motions, ghosts]);

  // ---------- AI ----------
  const isAiTurn = mode === 'ai' && game.turn !== human.current;
  useEffect(() => {
    if (!isAiTurn || over || paused || replay !== null || sheet !== null || tutorialOn || motions.length > 0) { setThinking(false); return undefined; }
    const my = ++session.current; const token: CancelToken = { cancelled: false }; aiToken.current = token;
    const rev = gameRef.current.moveCount; setThinking(true);
    const g = gameRef.current; const t0 = Date.now();
    const positions = Array.from({ length: g.moveCount + 1 }, (_, i) => g.positionAt(i));
    void searchCheckers(g.position, settings.level, token, rng.current, hashHistoryCheckers(positions)).then(async r => {
      if (token.cancelled || session.current !== my || gameRef.current.moveCount !== rev) return;
      const wait = Math.max(0, 420 - (Date.now() - t0)); if (wait) await new Promise<void>(res => setTimeout(res, wait));
      if (token.cancelled || session.current !== my || gameRef.current.moveCount !== rev) return;
      setThinking(false);
      if (r) commit(r.move, false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
    return () => { token.cancelled = true; session.current++; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAiTurn, over, paused, replay, sheet, tutorialOn, motions.length, game.moveCount, settings.level]);

  // ---------- lifecycle ----------
  const pause = useCallback(() => { if (finished.current) return; setPaused(true); if (aiToken.current) aiToken.current.cancelled = true; persist(); }, [persist]);
  const resume = useCallback(() => { turnStart.current = Date.now(); setPaused(false); setSheet(null); }, []);
  useEffect(() => { const sub = AppState.addEventListener('change', s => { if (s !== 'active') { pause(); setSheet(p => p ?? 'menu'); } }); return () => sub.remove(); }, [pause]);
  function endTutorial(): void { useTutorialStore.getState().complete('checkers'); setLesson(null); tutorialGame.current = null; setSelected(null); setPrefix([]); setLessonDone(false); turnStart.current = Date.now(); bump(); }
  function startLesson(i: number): void {
    const l = CK_LESSONS[i]; const pos = lessonPosition(l);
    tutorialGame.current = new CheckersGame(pos); tutorialIds.current = new CkIds(pos);
    setLesson(i); setLessonDone(false); setSelected(null); setPrefix([]); setMotions([]); bump();
  }
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (endShown) return false;
      if (sheet !== null) { if (sheet === 'menu') resume(); else setSheet('menu'); return true; }
      if (replay !== null) { setReplay(null); return true; }
      if (tutorialOn) { endTutorial(); return true; }
      pause(); setSheet('menu'); return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet, replay, endShown, pause, resume, tutorialOn]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => { session.current++; if (aiToken.current) aiToken.current.cancelled = true; }, []);

  // ---------- actions ----------
  const doUndo = () => {
    const g = gameRef.current; if (g.moveCount === 0 || over) return;
    const k = mode === 'ai' && g.moveCount >= 2 && g.turn === human.current ? 2 : 1;
    session.current++; if (aiToken.current) aiToken.current.cancelled = true;
    for (let i = 0; i < k; i++) if (g.undo()) idsRef.current.pop();
    statsRef.current.undos++; setSelected(null); setPrefix([]); setHint(null); setMotions([]); setGhosts([]); turnStart.current = Date.now(); persist(); bump();
  };
  const doRedo = () => { const g = gameRef.current; const m = g.redo(); if (m) { idsRef.current.push(m); setMotions([]); persist(); bump(); } };
  const doHint = () => {
    const g = gameRef.current; if (over || thinking) return;
    const token: CancelToken = { cancelled: false }; aiToken.current = token; setThinking(true); statsRef.current.hints++;
    const positions = Array.from({ length: g.moveCount + 1 }, (_, i) => g.positionAt(i));
    void searchCheckers(g.position, { ...CHECKERS_PROFILES.hard, timeMs: 900, variation: 0, blunder: 0 }, token, rng.current, hashHistoryCheckers(positions)).then(r => {
      setThinking(false); if (token.cancelled || !r) return;
      setHint({ sqs: [r.move.from, r.move.path[r.move.path.length - 1]], text: `Engine suggests the highlighted move (depth ${r.depth}, score ${(r.score / 100).toFixed(1)} for the side to move)` });
    });
  };
  const offerDraw = () => {
    const g = gameRef.current;
    if (mode === 'local') { setSheet('drawOffer'); return; }
    setSheet(null); setThinking(true);
    void searchCheckers(g.position, { ...CHECKERS_PROFILES[settings.level], timeMs: 500 }, { cancelled: false }, rng.current).then(r => {
      setThinking(false);
      const mine = r ? r.score : 0; const aiView = g.turn === human.current ? -mine : mine;
      if (aiView <= -80) { g.agreeDraw(); bump(); finished.current = true; setTimeout(() => setEndShown(true), 300); } else setNotice('The computer declines the draw.');
    });
  };
  const resign = (side: Side) => { gameRef.current.resign(side); setSheet(null); finished.current = true; useStrategyStore.getState().clear('checkers'); bump(); setTimeout(() => setEndShown(true), 300); };
  const restart = () => {
    session.current++; if (aiToken.current) aiToken.current.cancelled = true;
    gameRef.current = new CheckersGame(settings.variant); idsRef.current = new CkIds(gameRef.current.start); statsRef.current = freshStats();
    finished.current = false; startedAt.current = Date.now();
    setEndShown(false); setSheet(null); setPaused(false); setReplay(null); setSelected(null); setPrefix([]); setMotions([]); setGhosts([]); setHint(null);
    useStrategyStore.getState().clear('checkers'); turnStart.current = Date.now(); bump();
  };
  const exitMatch = () => { session.current++; if (aiToken.current) aiToken.current.cancelled = true; persist(); onExit(); };
  const finishToResults = () => {
    const g = gameRef.current; const st = g.status(); const p1: Side = mode === 'ai' ? human.current : 1;
    const winner: 'p1' | 'p2' | 'draw' = st.winner === 0 || st.winner === null ? 'draw' : st.winner === p1 ? 'p1' : 'p2';
    const s = statsRef.current;
    const summary: MatchSummary = {
      winner, scores: [winner === 'p1' ? 1 : 0, winner === 'p2' ? 1 : 0], roundsWon: [winner === 'p1' ? 1 : 0, winner === 'p2' ? 1 : 0], roundCount: 1,
      durationSec: Math.round((Date.now() - startedAt.current) / 1000), reason: st.reason === 'resignation' ? 'forfeit' : 'rounds',
      stats: { totalMoves: g.moveCount, captures: s.captures, kings: s.kings, multiCaptures: s.multi, longestSequence: s.longest, avgMoveTime: s.humanMoves ? Math.round(s.humanMs / s.humanMoves / 100) / 10 : 0, boardSize: n, hintsUsed: s.hints, undoCount: s.undos },
    };
    if (onFinish) onFinish(winner, summary); else onExit();
  };

  // ---------- UI ----------
  const topSide: Side = flipped ? 1 : -1; const botSide: Side = (topSide === 1 ? -1 : 1);
  const counts = pieceCounts(viewPos); const total = startCount(settings.variant);
  const nameOf = (s: Side): string => (mode === 'local' ? (s === 1 ? player1.name : player2.name) : s === human.current ? player1.name : `Computer · ${CK_LEVEL_NAMES[settings.level]}`);
  const strip = (s: Side, top: boolean) => {
    const active = !over && !paused && viewGame.turn === s && !tutorialOn;
    const left = s === 1 ? counts.first : counts.second; const kings = s === 1 ? counts.firstKings : counts.secondKings;
    const taken = total - (s === 1 ? counts.second : counts.first);
    const rotate = top && mode === 'local';
    const lostItems = Array.from({ length: Math.min(taken, 12) }, (_, i) => ({ key: `l${i}`, draw: pieceDraw(false, s !== 1) }));
    return (
      <View style={[styles.strip, rotate && { transform: [{ rotate: '180deg' }] }, active && styles.stripActive]} testID={top ? 'ck-strip-top' : 'ck-strip-bottom'}>
        <View style={[styles.avatar, { backgroundColor: s === 1 ? style.first.top : style.second.top, borderColor: active ? UI.accent : UI.ink }]}><Text style={[styles.avatarText, { color: '#FFF' }]}>{nameOf(s).trim().charAt(0).toUpperCase()}</Text></View>
        <View style={styles.stripMid}>
          <Text style={styles.name} numberOfLines={1}>{nameOf(s)}{thinking && s !== human.current && mode === 'ai' ? '  · thinking…' : ''}</Text>
          <View style={styles.capRow}><PieceRow items={lostItems} size={18} /><Text style={styles.adv}>{taken > 0 ? `  captured ${taken}` : ''}</Text></View>
        </View>
        <View style={[styles.count, active && styles.countActive]}><Text style={[styles.countText, active && { color: UI.ink }]} testID={`ck-count-${s}`}>{left}{kings ? ` (${kings}♛)` : ''}</Text></View>
      </View>
    );
  };
  const rows = (() => { const out: Array<{ no: number; a: string; b?: string }> = []; const nt = viewGame.notation; for (let i = 0; i < nt.length; i += 2) out.push({ no: i / 2 + 1, a: nt[i], b: nt[i + 1] }); return out; })();
  const topText = tutorialOn ? `Lesson ${(lesson as number) + 1} of ${CK_LESSONS.length}` : over ? REASON[status.reason as CheckersEnd] : forced && humanMayMove ? 'Capture is mandatory' : `${viewGame.turn === 1 ? (mode === 'ai' && human.current === 1 ? 'Your' : `${player1.name}'s`) : mode === 'ai' && human.current === -1 ? 'Your' : `${nameOf(-1)}'s`} turn`;

  return (
    <View style={[styles.root, { paddingTop: insets.top + 4, paddingBottom: Math.max(insets.bottom, 8) }]} testID="checkers-screen">
      <View style={styles.topBar}>
        <Pressable testID="ck-menu" accessibilityRole="button" accessibilityLabel="Pause menu" onPress={() => { pause(); setSheet('menu'); }} style={styles.topBtn} hitSlop={8}><Text style={styles.topGlyph}>II</Text></Pressable>
        <View style={styles.topMid}><Text style={styles.title} accessibilityRole="header">Checkers · {n}×{n}</Text><Text style={styles.sub} testID="ck-status">{topText}</Text></View>
        <Pressable testID="ck-cam" accessibilityRole="button" accessibilityLabel={camera === 'top' ? 'Switch to perspective view' : 'Switch to top view'} onPress={() => setCamera(c => (c === 'top' ? 'perspective' : 'top'))} style={styles.topBtn} hitSlop={8}><Text style={styles.topGlyphSm}>{camera === 'top' ? '3D' : '2D'}</Text></Pressable>
      </View>
      {strip(topSide, true)}
      <View style={styles.boardWrap}>
        <PremiumBoardView n={n} theme={theme} mode={camera} flipped={flipped} labels={labelsFor(n)} lowQuality={quality === 'low'} anchor={0.14}
          pieces={piecesStable} motions={motions} ghosts={ghosts} marks={marks} interactive={tutorialOn ? !lessonDone : humanMayMove}
          canGrab={canGrab} onTap={onTap} onGrab={onGrab} onDrop={onDrop} onMotionsDone={() => { setMotions([]); setGhosts([]); }} testID="ck-board" />
        {notice ? <View style={styles.toast} pointerEvents="none"><Text style={styles.toastText}>{notice}</Text></View> : null}
        {hint ? <View style={styles.toast} pointerEvents="none"><Text style={styles.toastText} testID="ck-hint-text">{hint.text}</Text></View> : null}
        {replay !== null ? <View style={styles.replayBar} testID="ck-replay-bar">
          <Pressable style={styles.rBtn} onPress={() => setReplay(0)} accessibilityLabel="First move" testID="ck-replay-first"><Text style={styles.rTxt}>«</Text></Pressable>
          <Pressable style={styles.rBtn} onPress={() => setReplay(Math.max(0, replay - 1))} accessibilityLabel="Previous move" testID="ck-replay-prev"><Text style={styles.rTxt}>‹</Text></Pressable>
          <Text style={styles.rCount}>{replay}/{game.moveCount}</Text>
          <Pressable style={styles.rBtn} onPress={() => setReplay(Math.min(game.moveCount, replay + 1))} accessibilityLabel="Next move" testID="ck-replay-next"><Text style={styles.rTxt}>›</Text></Pressable>
          <Pressable style={styles.rBtn} onPress={() => setReplay(game.moveCount)} accessibilityLabel="Last move" testID="ck-replay-last"><Text style={styles.rTxt}>»</Text></Pressable>
          <Pressable style={[styles.rBtn, { backgroundColor: UI.accent }]} onPress={() => setReplay(null)} accessibilityLabel="Close review" testID="ck-replay-exit"><Text style={[styles.rTxt, { color: UI.ink, fontSize: 13 }]}>Done</Text></Pressable>
        </View> : null}
        {tutorialOn ? (
          <View style={styles.lesson} testID="ck-lesson">
            <Text style={styles.lessonTitle}>{CK_LESSONS[lesson as number].title}</Text>
            <Text style={styles.lessonText}>{lessonDone ? 'Well done! That is exactly right.' : CK_LESSONS[lesson as number].text}</Text>
            <View style={styles.lessonRow}>
              <Pressable testID="ck-lesson-skip" onPress={endTutorial} accessibilityRole="button" style={styles.lessonBtn}><Text style={styles.lessonBtnText}>Skip tutorial</Text></Pressable>
              {lessonDone ? <Pressable testID="ck-lesson-next" accessibilityRole="button" style={[styles.lessonBtn, { backgroundColor: UI.accent }]} onPress={() => ((lesson as number) + 1 >= CK_LESSONS.length ? endTutorial() : startLesson((lesson as number) + 1))}><Text style={[styles.lessonBtnText, { color: UI.ink }]}>{(lesson as number) + 1 >= CK_LESSONS.length ? 'Finish' : 'Next'}</Text></Pressable> : null}
            </View>
          </View>
        ) : null}
      </View>
      {strip(botSide, false)}
      {!tutorialOn ? (
        <View style={styles.actions} testID="ck-actions">
          {settings.practice && mode === 'ai' ? <IconButton testID="ck-undo" label="Undo" glyph="↶" onPress={doUndo} disabled={game.moveCount === 0 || over} /> : null}
          {settings.practice && mode === 'ai' ? <IconButton testID="ck-redo" label="Redo" glyph="↷" onPress={doRedo} disabled={!game.canRedo || over} /> : null}
          {settings.practice && mode === 'ai' ? <IconButton testID="ck-hint" label="Hint" glyph="?" onPress={doHint} disabled={over || thinking || !humanMayMove} /> : null}
          <IconButton testID="ck-flip" label="Flip" glyph="⇅" onPress={() => setFlipped(f => !f)} />
          <IconButton testID="ck-moves" label="Moves" glyph="≡" onPress={() => setSheet('moves')} />
          <IconButton testID="ck-draw" label="Draw" glyph="½" onPress={() => { pause(); setSheet('draw'); }} disabled={over || game.moveCount < 2} />
          <IconButton testID="ck-resign" label="Resign" glyph="⚑" onPress={() => { pause(); setSheet('resign'); }} disabled={over} />
        </View>
      ) : null}

      {sheet === 'menu' ? (
        <Sheet title="Paused" testID="ck-pause-sheet">
          <Pill testID="ck-resume" label="Resume" primary onPress={resume} />
          <Pill testID="ck-restart" label="Restart match" onPress={restart} />
          {game.moveCount > 0 ? <Pill testID="ck-review" label="Review moves" onPress={() => { resume(); setReplay(game.moveCount); }} /> : null}
          <Pill testID="ck-tutorial" label="How to play" onPress={() => { resume(); startLesson(0); }} />
          <Pill testID="ck-exit" label="Save & exit" onPress={exitMatch} />
        </Sheet>
      ) : null}
      {sheet === 'resign' ? (
        <Sheet title="Resign this game?" testID="ck-resign-sheet">
          <Text style={styles.body}>{mode === 'local' ? `${nameOf(game.turn)} will lose the game.` : 'The computer will be awarded the win.'}</Text>
          <Pill testID="ck-resign-yes" label="Resign" primary onPress={() => resign(mode === 'ai' ? human.current : game.turn)} />
          <Pill testID="ck-resign-no" label="Keep playing" onPress={() => { setSheet(null); resume(); }} />
        </Sheet>
      ) : null}
      {sheet === 'draw' ? (
        <Sheet title="Offer a draw?" testID="ck-draw-sheet">
          <Text style={styles.body}>{mode === 'local' ? 'Your opponent decides whether to accept.' : 'The computer accepts only if its own search says it is worse.'}</Text>
          <Pill testID="ck-draw-yes" label="Offer draw" primary onPress={() => { resume(); offerDraw(); }} />
          <Pill testID="ck-draw-no" label="Cancel" onPress={() => { setSheet(null); resume(); }} />
        </Sheet>
      ) : null}
      {sheet === 'drawOffer' ? (
        <Sheet title="Draw offered" testID="ck-draw-offer-sheet">
          <Text style={styles.body}>{nameOf(game.turn === 1 ? -1 : 1)}, do you accept a draw?</Text>
          <Pill testID="ck-draw-accept" label="Accept draw" primary onPress={() => { gameRef.current.agreeDraw(); setSheet(null); resume(); finished.current = true; bump(); setTimeout(() => setEndShown(true), 300); }} />
          <Pill testID="ck-draw-decline" label="Decline" onPress={() => { setSheet(null); resume(); }} />
        </Sheet>
      ) : null}
      {sheet === 'moves' ? (
        <Sheet title="Moves" testID="ck-moves-sheet">
          <Text style={styles.body}>Squares are numbered 1 to {(n * n) / 2} from the top-left dark square. “–” is a move, “x” a capture.</Text>
          <MoveList testID="ck-move-list" rows={rows} current={game.moveCount} />
          <Pill testID="ck-moves-close" label="Close" onPress={() => setSheet(null)} />
        </Sheet>
      ) : null}
      {sheet === 'restore' ? (
        <Sheet title="Continue your match?" testID="ck-restore-sheet">
          <Text style={styles.body}>You left a checkers match unfinished. Pick up where you stopped, or start a new one.</Text>
          <Pill testID="ck-restore-yes" label="Continue" primary onPress={acceptRestore} />
          <Pill testID="ck-restore-no" label="New match" onPress={declineRestore} />
        </Sheet>
      ) : null}
      {endShown && replay === null ? (
        <Sheet title={status.winner === 0 ? 'Draw' : mode === 'ai' ? (status.winner === human.current ? 'You win!' : 'You lose') : `${status.winner === 1 ? player1.name : player2.name} wins!`} testID="ck-result">
          <Text style={styles.body} testID="ck-result-reason">{REASON[status.reason as CheckersEnd]} · {game.moveCount} moves</Text>
          <Pill testID="ck-result-again" label="Play again" primary onPress={restart} />
          <Pill testID="ck-result-review" label="Review game" onPress={() => setReplay(0)} />
          <Pill testID="ck-result-done" label="Results & other games" onPress={finishToResults} />
        </Sheet>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: UI.bg },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 4 },
  topBtn: { width: 46, height: 46, borderRadius: 14, backgroundColor: UI.card, borderWidth: 2, borderColor: UI.ink, alignItems: 'center', justifyContent: 'center' },
  topGlyph: { color: UI.text, fontSize: 18, fontWeight: '900', letterSpacing: 1 },
  topGlyphSm: { color: UI.accent, fontSize: 15, fontWeight: '900' },
  topMid: { flex: 1, alignItems: 'center' },
  title: { color: UI.text, fontSize: 19, fontWeight: '900' },
  sub: { color: UI.accent, fontSize: 13, fontWeight: '700' },
  strip: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 12, marginVertical: 3, padding: 6, borderRadius: 16, backgroundColor: UI.card, borderWidth: 2, borderColor: UI.ink },
  stripActive: { borderColor: UI.accent },
  stripMid: { flex: 1, marginLeft: 10 },
  avatar: { width: 38, height: 38, borderRadius: 19, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontWeight: '900', fontSize: 17 },
  name: { color: UI.text, fontSize: 15, fontWeight: '800' },
  capRow: { flexDirection: 'row', alignItems: 'center', height: 20, marginTop: 1 },
  adv: { color: UI.muted, fontSize: 12, fontWeight: '700' },
  count: { minWidth: 64, paddingHorizontal: 10, height: 38, borderRadius: 12, backgroundColor: UI.ink, alignItems: 'center', justifyContent: 'center' },
  countActive: { backgroundColor: UI.accent },
  countText: { color: UI.text, fontSize: 17, fontWeight: '900' },
  boardWrap: { flex: 1 },
  actions: { flexDirection: 'row', justifyContent: 'space-evenly', paddingHorizontal: 8, paddingTop: 6 },
  toast: { position: 'absolute', left: 16, right: 16, top: 10, alignSelf: 'center', backgroundColor: 'rgba(10,7,16,0.88)', borderRadius: 14, paddingVertical: 8, paddingHorizontal: 14, borderWidth: 2, borderColor: UI.accent },
  toastText: { color: UI.text, fontSize: 14, fontWeight: '700', textAlign: 'center' },
  replayBar: { position: 'absolute', bottom: 8, left: 12, right: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', backgroundColor: 'rgba(10,7,16,0.9)', borderRadius: 18, padding: 6, borderWidth: 2, borderColor: UI.accent },
  rBtn: { minWidth: 46, height: 44, borderRadius: 12, backgroundColor: UI.card2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  rTxt: { color: UI.text, fontSize: 22, fontWeight: '900' },
  rCount: { color: UI.text, fontWeight: '800', fontSize: 15 },
  body: { color: UI.muted, fontSize: 15, lineHeight: 21, marginVertical: 4 },
  lesson: { position: 'absolute', left: 10, right: 10, top: 4, backgroundColor: 'rgba(23,18,33,0.95)', borderRadius: 18, padding: 10, borderWidth: 3, borderColor: UI.accent },
  lessonTitle: { color: UI.accent, fontSize: 18, fontWeight: '900' },
  lessonText: { color: UI.text, fontSize: 14, lineHeight: 19, marginTop: 2 },
  lessonRow: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 10, gap: 8 },
  lessonBtn: { minHeight: 44, paddingHorizontal: 14, borderRadius: 12, backgroundColor: UI.card2, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: UI.ink },
  lessonBtnText: { color: UI.text, fontWeight: '800', fontSize: 14 },
});
