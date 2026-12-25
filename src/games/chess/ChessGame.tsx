import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { AppState, BackHandler, Pressable, StyleSheet, Text, Vibration, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { GameScreenProps, MatchSummary } from '../registry/gameTypes';
import { getSoundEngine } from '../shared/audio/SoundEngine';
import type { SoundId } from '../shared/audio/SoundIds';
import { SeededRandom } from '../shared/ai/SeededRandom';
import { PremiumBoardView, type BoardPiece, type Ghost, type PieceDraw, type PieceMotion } from '../shared/premiumBoard/PremiumBoardView';
import { CHESS_BOARD_THEMES, findTheme } from '../shared/premiumBoard/BoardThemes';
import { IconButton, MoveList, Pill, PieceRow, Sheet, UI, formatClock } from '../shared/premiumBoard/MatchUi';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { useStrategyStore } from '../../stores/useStrategyStore';
import { useTutorialStore } from '../../stores/useTutorialStore';
import { CHESS_PROFILES, hashHistory, searchBestMove, type CancelToken } from './ChessAI';
import { ChessClock, ChessGame } from './ChessEngine';
import { parseFen, uci } from './ChessNotation';
import { CHESS_LESSONS } from './ChessTutorial';
import { drawChessPiece, findPieceStyle } from './ChessPieceArt';
import { IdTracker, LEVEL_NAMES, makeSave, material, moveRows, parseChessOptions, restoreGame, signature } from './ChessSupport';
import { F_CASTLE_K, F_CASTLE_Q, KNIGHT, opposite, sqName, type Color, type Move } from './ChessTypes';
import { inCheck, kingSquare } from './ChessRules';
import type { EndReason } from './ChessTypes';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];
const MOVE_MS = 240;

const REASON_TEXT: Record<EndReason, string> = {
  checkmate: 'Checkmate', stalemate: 'Stalemate: no legal move and not in check', resignation: 'Resignation', timeout: 'Won on time',
  'timeout-insufficient': 'Time ran out, but the opponent cannot checkmate', agreement: 'Draw by agreement', 'insufficient-material': 'Insufficient material',
  fivefold: 'Fivefold repetition', seventyfive: 'Seventy-five-move rule', threefold: 'Threefold repetition (claimed)', fifty: 'Fifty-move rule (claimed)',
};

type Stats = { captures: number; promotions: number; checks: number; castles: number; hints: number; undos: number; timeouts: number; humanMoves: number; humanMs: number };
const freshStats = (): Stats => ({ captures: 0, promotions: 0, checks: 0, castles: 0, hints: 0, undos: 0, timeouts: 0, humanMoves: 0, humanMs: 0 });

export default function ChessScreen(props: GameScreenProps) {
  const { mode, difficulty, options, player1, player2, onExit, onFinish } = props;
  const settings = useMemo(() => parseChessOptions(options, difficulty), [options, difficulty]);
  const sig = useMemo(() => signature(settings, mode), [settings, mode]);
  const insets = useSafeAreaInsets();
  const sfx = useSettingsStore(s => s.sound);
  const haptics = useSettingsStore(s => s.haptics);
  const quality = useSettingsStore(s => s.graphicsQuality);
  const reduceMotion = useSettingsStore(s => s.reduceMotion);
  const tutorialDone = useTutorialStore(s => s.completed.chess === true);

  const theme = useMemo(() => findTheme(CHESS_BOARD_THEMES, settings.theme), [settings.theme]);
  const pieceStyle = useMemo(() => findPieceStyle(settings.pieces), [settings.pieces]);

  const [, bump] = useReducer((x: number) => x + 1, 0);
  const gameRef = useRef<ChessGame>(new ChessGame());
  const idsRef = useRef<IdTracker>(new IdTracker(gameRef.current.start));
  const clockRef = useRef<ChessClock>(new ChessClock({ initialMs: settings.clock.initialMs, incrementMs: settings.clock.incrementMs }));
  const statsRef = useRef<Stats>(freshStats());
  const humanColor = useRef<Color>('w');
  const rng = useRef(new SeededRandom(Date.now() >>> 0));
  const session = useRef(0);
  const aiToken = useRef<CancelToken | null>(null);
  const turnStart = useRef(Date.now());
  const finished = useRef(false);
  const startedAt = useRef(Date.now());
  const initDone = useRef(false);

  const [flipped, setFlipped] = useState(false);
  const [camera, setCamera] = useState<'top' | 'perspective'>(settings.camera);
  const [selected, setSelected] = useState<number | null>(null);
  const [promo, setPromo] = useState<{ from: number; to: number } | null>(null);
  const [motions, setMotions] = useState<readonly PieceMotion[]>([]);
  const [ghosts, setGhosts] = useState<readonly Ghost[]>([]);
  const [paused, setPaused] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [sheet, setSheet] = useState<null | 'menu' | 'resign' | 'draw' | 'drawOffer' | 'moves' | 'restore'>(null);
  const [replay, setReplay] = useState<number | null>(null);
  const [hint, setHint] = useState<{ sqs: number[]; text: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [endShown, setEndShown] = useState(false);
  const [lesson, setLesson] = useState<number | null>(null);
  const [lessonMsg, setLessonMsg] = useState<string | null>(null);
  const tutorialGame = useRef<ChessGame | null>(null);

  const game = gameRef.current;
  const status = game.status();
  const over = status.over;
  const tutorialOn = lesson !== null && tutorialGame.current !== null;

  const play = useCallback((id: SoundId) => { if (sfx) getSoundEngine().play(id); }, [sfx]);
  const buzz = useCallback((ms: number) => { if (haptics) Vibration.vibrate(ms); }, [haptics]);
  const say = useCallback((m: string) => { setNotice(m); }, []);
  useEffect(() => { if (!notice) return undefined; const t = setTimeout(() => setNotice(null), 2600); return () => clearTimeout(t); }, [notice]);

  // ---------- setup (fresh match or restore) ----------
  useEffect(() => {
    if (initDone.current) return;
    initDone.current = true;
    humanColor.current = settings.side === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : settings.side === 'black' ? 'b' : 'w';
    const saved = useStrategyStore.getState().get('chess');
    if (saved && saved.sig === sig && restoreGame(saved) && !lesson) { setSheet('restore'); setPaused(true); }
    else {
      if (saved) useStrategyStore.getState().clear('chess');
      if (!tutorialDone && mode === 'ai') { setLesson(0); setPaused(false); }
      else beginClock();
    }
    setFlipped(mode === 'ai' && humanColor.current === 'b');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const beginClock = useCallback(() => { clockRef.current.start(gameRef.current.turn, Date.now()); turnStart.current = Date.now(); }, []);

  const persist = useCallback(() => {
    const g = gameRef.current;
    if (g.status().over || g.moveCount === 0) { if (g.status().over) useStrategyStore.getState().clear('chess'); return; }
    const snap = clockRef.current.snapshot(Date.now());
    useStrategyStore.getState().save(makeSave(g, sig, humanColor.current, clockRef.current.unlimited ? [] : [snap.w, snap.b], { ...statsRef.current }));
  }, [sig]);

  const acceptRestore = useCallback(() => {
    const saved = useStrategyStore.getState().get('chess');
    const g = saved ? restoreGame(saved) : null;
    if (!saved || !g) { useStrategyStore.getState().clear('chess'); setSheet(null); setPaused(false); beginClock(); return; }
    gameRef.current = g;
    const ids = new IdTracker(g.start);
    let mover: Color = g.start.turn;
    for (const m of g.history) { ids.push(m, mover); mover = opposite(mover); }
    idsRef.current = ids;
    humanColor.current = saved.side === 'b' ? 'b' : 'w';
    clockRef.current = new ChessClock({ initialMs: settings.clock.initialMs, incrementMs: settings.clock.incrementMs });
    if (saved.clocks.length === 2) clockRef.current.restore(saved.clocks[0], saved.clocks[1]);
    Object.assign(statsRef.current, saved.stats);
    clockRef.current.start(g.turn, Date.now());
    setFlipped(mode === 'ai' && humanColor.current === 'b');
    setSheet(null); setPaused(false); setSelected(null); bump();
  }, [beginClock, mode, settings.clock]);

  const declineRestore = useCallback(() => { useStrategyStore.getState().clear('chess'); setSheet(null); setPaused(false); if (!tutorialDone && mode === 'ai') setLesson(0); else beginClock(); }, [beginClock, mode, tutorialDone]);

  // ---------- helpers ----------
  const isAiTurn = mode === 'ai' && game.turn !== humanColor.current;
  const humanMayMove = !paused && !over && replay === null && !thinking && !promo && sheet === null && (mode === 'local' || game.turn === humanColor.current) && !tutorialOn_(lesson) && motions.length === 0;
  function tutorialOn_(l: number | null): boolean { return l !== null; }

  const activeGame = (): ChessGame => (tutorialOn ? (tutorialGame.current as ChessGame) : gameRef.current);

  const finishMatch = useCallback(() => {
    if (finished.current) return;
    const g = gameRef.current; const st = g.status();
    if (!st.over) return;
    finished.current = true;
    clockRef.current.pause(Date.now());
    useStrategyStore.getState().clear('chess');
    setTimeout(() => setEndShown(true), 650);
    play(st.reason === 'checkmate' || st.reason === 'resignation' || st.reason === 'timeout' ? 'ttVictory' : 'win');
  }, [play]);

  const playSoundFor = useCallback((m: Move, st: { over: boolean; check: boolean; reason: EndReason | null }) => {
    if (st.over && st.reason === 'checkmate') play('stMate');
    else if (st.check) play('stCheck');
    else if (m.promo) play('stPromote');
    else if (m.flag === F_CASTLE_K || m.flag === F_CASTLE_Q) play('stCastle');
    else if (m.captured || m.flag === 2) play('stCapture');
    else play((['stMove1', 'stMove2', 'stMove3'] as const)[Math.floor(Math.random() * 3)]);
    if (m.captured) buzz(18);
  }, [play, buzz]);

  /** Applies a move to the live game. Everything the screen shows afterwards is derived from the game, never from the animation. */
  const commit = useCallback((from: number, to: number, promoPiece: number, byHuman: boolean): boolean => {
    const g = gameRef.current;
    const mover = g.turn;
    const m = g.play(from, to, promoPiece);
    if (!m) return false;
    const nowMs = Date.now();
    const ok = clockRef.current.press(nowMs);
    idsRef.current.push(m, mover);
    const st = g.status();
    const s = statsRef.current;
    if (m.captured || m.flag === 2) s.captures++;
    if (m.promo) s.promotions++;
    if (st.check) s.checks++;
    if (m.flag === F_CASTLE_K || m.flag === F_CASTLE_Q) s.castles++;
    if (byHuman) { s.humanMoves++; s.humanMs += nowMs - turnStart.current; }
    turnStart.current = nowMs;
    // animation list (derived)
    const ids = idsRef.current.at(g.moveCount);
    const prev = idsRef.current.at(g.moveCount - 1);
    const mv: PieceMotion[] = [{ key: `p${ids[to]}`, from, to, start: nowMs, duration: reduceMotion ? 1 : MOVE_MS, arc: m.piece === KNIGHT ? 0.45 : 0 }];
    if (m.flag === F_CASTLE_K) mv.push({ key: `p${ids[to - 1]}`, from: to + 1, to: to - 1, start: nowMs, duration: MOVE_MS });
    if (m.flag === F_CASTLE_Q) mv.push({ key: `p${ids[to + 1]}`, from: to - 2, to: to + 1, start: nowMs, duration: MOVE_MS });
    setMotions(mv);
    const capSq = m.flag === 2 ? (mover === 'w' ? to + 8 : to - 8) : to;
    const capId = prev[capSq];
    if (m.captured && capId) {
      const type = m.captured; const white = mover === 'b';
      setGhosts([{ key: `p${capId}`, sq: capSq, draw: pieceDraw(type, white), start: nowMs + (m.flag === 2 ? 0 : MOVE_MS * 0.6), duration: 260 }]);
    } else setGhosts([]);
    playSoundFor(m, st);
    setSelected(null); setHint(null); setPromo(null);
    if (!ok) { g.timeout(mover); statsRef.current.timeouts++; }
    bump();
    persist();
    if (g.status().over) finishMatch();
    return true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persist, playSoundFor, reduceMotion, finishMatch, pieceStyle]);

  // ---------- piece drawing ----------
  const drawCache = useRef(new Map<string, PieceDraw>());
  useEffect(() => { drawCache.current.clear(); }, [pieceStyle]);
  function pieceDraw(type: number, white: boolean): PieceDraw {
    const k = `${type}${white ? 'w' : 'b'}`;
    let d = drawCache.current.get(k);
    if (!d) {
      const low = quality === 'low';
      d = (c, p, gfx, cx, baseY, size, alpha) => drawChessPiece(c, p, gfx, type, white, pieceStyle, cx, baseY, size, { alpha, lowQuality: low });
      drawCache.current.set(k, d);
    }
    return d;
  }

  // ---------- derived view ----------
  const viewPly = tutorialOn ? (tutorialGame.current as ChessGame).moveCount : replay ?? game.moveCount;
  const viewGame = tutorialOn ? (tutorialGame.current as ChessGame) : game;
  const viewPos = viewGame.positionAt(viewPly);
  const idsView = useRef<IdTracker | null>(null);
  const tutorialIds = useRef<IdTracker | null>(null);
  const ids = tutorialOn ? (tutorialIds.current as IdTracker).at(viewPly) : idsRef.current.at(viewPly);
  void idsView;
  const pieces: BoardPiece[] = [];
  for (let sq = 0; sq < 64; sq++) {
    const v = viewPos.board[sq]; if (v === 0 || !ids[sq]) continue;
    pieces.push({ key: `p${ids[sq]}`, sq, draw: pieceDraw(Math.abs(v), v > 0) });
  }
  const piecesKey = `${viewPly}|${tutorialOn}|${lesson}|${pieceStyle.id}|${quality}|${game.moveCount}|${replay}|${sheet === 'restore'}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const piecesStable = useMemo(() => pieces, [piecesKey]);

  const legalFromSelected = useMemo(() => {
    if (selected === null || tutorialOn && !tutorialGame.current) return [] as Move[];
    return activeGame().legal().filter(m => m.from === selected);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, viewPly, lesson, game.moveCount]);
  const legalTargets = useMemo(() => Array.from(new Set(legalFromSelected.map(m => m.to))), [legalFromSelected]);
  const captureTargets = useMemo(() => legalFromSelected.filter(m => m.captured || m.flag === 2).map(m => m.to), [legalFromSelected]);

  const last = viewPly > 0 ? viewGame.history[viewPly - 1] : null;
  const checkSq = (() => { const p = viewGame.positionAt(viewPly); return inCheck(p) ? kingSquare(p.board, p.turn) : null; })();
  const marks = useMemo(() => ({
    selected, legal: legalTargets, captures: captureTargets, lastMove: last ? [last.from, last.to] : [], check: checkSq,
    hint: hint?.sqs ?? (tutorialOn && lessonMsg === '__hint' ? CHESS_LESSONS[lesson as number].hint?.map(n => sqNum(n)) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [selected, legalTargets, captureTargets, viewPly, checkSq, hint, lessonMsg, lesson]);

  // ---------- input ----------
  const canGrab = useCallback((sq: number): boolean => {
    if (tutorialOn) { const g = tutorialGame.current; if (!g) return false; const v = g.position.board[sq]; return v !== 0 && (v > 0) === (g.turn === 'w'); }
    if (!humanMayMove) return false;
    const v = gameRef.current.position.board[sq];
    return v !== 0 && (v > 0) === (gameRef.current.turn === 'w');
  }, [humanMayMove, tutorialOn]);

  const tryMove = useCallback((from: number, to: number): void => {
    const g = activeGame();
    if (!g.legal().some(m => m.from === from && m.to === to)) { play('ttInvalid'); setSelected(null); return; }
    if (g.needsPromotion(from, to)) { setPromo({ from, to }); setSelected(null); return; }
    if (tutorialOn) lessonMove(from, to, 0); else commit(from, to, 0, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commit, play, tutorialOn, lesson]);

  const onTap = useCallback((sq: number) => {
    if (!tutorialOn && !humanMayMove) return;
    if (selected !== null && selected !== sq && legalTargets.includes(sq)) { tryMove(selected, sq); return; }
    if (canGrab(sq)) { setSelected(sq === selected ? null : sq); play('stSelect'); return; }
    setSelected(null);
  }, [selected, legalTargets, tryMove, canGrab, play, humanMayMove, tutorialOn]);
  const onGrab = useCallback((sq: number) => { setSelected(sq); play('stSelect'); }, [play]);
  const onDrop = useCallback((from: number, to: number | null) => {
    if (to === null || to === from) { return; }
    tryMove(from, to);
  }, [tryMove]);

  // Motions are cosmetic. Whatever the frame loop does, they are dropped as soon as their time is up so they can never block the game.
  useEffect(() => {
    if (motions.length === 0) return undefined;
    const end = Math.max(...motions.map(m => m.start + m.duration), ...ghosts.map(g => g.start + g.duration));
    const t = setTimeout(() => { setMotions([]); setGhosts([]); }, Math.max(20, end - Date.now() + 30));
    return () => clearTimeout(t);
  }, [motions, ghosts]);

  // ---------- AI ----------
  useEffect(() => {
    if (!isAiTurn || over || paused || replay !== null || sheet !== null || tutorialOn || motions.length > 0 || promo) { setThinking(false); return undefined; }
    const my = ++session.current;
    const token: CancelToken = { cancelled: false };
    aiToken.current = token;
    const revAtStart = gameRef.current.moveCount;
    setThinking(true);
    const g = gameRef.current;
    const base = CHESS_PROFILES[settings.level];
    const left = clockRef.current.remaining(g.turn, Date.now());
    const budget = Number.isFinite(left) ? Math.max(120, Math.min(base.timeMs, left * 0.04)) : base.timeMs;
    const positions = Array.from({ length: g.moveCount + 1 }, (_, i) => g.positionAt(i));
    const t0 = Date.now();
    void searchBestMove(g.position, { ...base, timeMs: budget }, token, rng.current, hashHistory(positions)).then(async r => {
      if (token.cancelled || session.current !== my || gameRef.current.moveCount !== revAtStart) return;
      const wait = Math.max(0, 420 - (Date.now() - t0));
      if (wait) await new Promise<void>(res => setTimeout(res, wait));
      if (token.cancelled || session.current !== my || gameRef.current.moveCount !== revAtStart) return;
      setThinking(false);
      if (!r) { return; }
      commit(r.move.from, r.move.to, r.move.promo, false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
    return () => { token.cancelled = true; session.current++; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAiTurn, over, paused, replay, sheet, tutorialOn, motions.length, promo, game.moveCount, settings.level]);

  // ---------- clocks ----------
  useEffect(() => {
    if (clockRef.current.unlimited || paused || over || tutorialOn || sheet === 'restore') return undefined;
    const t = setInterval(() => {
      const n = Date.now(); setNow(n);
      const f = clockRef.current.flagged(n);
      if (f) { gameRef.current.timeout(f); statsRef.current.timeouts++; play('boardTimeout'); bump(); finishMatch(); }
    }, 200);
    return () => clearInterval(t);
  }, [paused, over, tutorialOn, sheet, finishMatch, play]);

  // ---------- lifecycle ----------
  const pause = useCallback(() => {
    if (finished.current || paused) return;
    setPaused(true); clockRef.current.pause(Date.now()); aiToken.current && (aiToken.current.cancelled = true); persist();
  }, [paused, persist]);
  const resume = useCallback(() => { if (!paused) return; clockRef.current.resume(Date.now()); turnStart.current = Date.now(); setPaused(false); setSheet(null); }, [paused]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', s => { if (s !== 'active') { pause(); setSheet(prev => prev ?? 'menu'); } });
    return () => sub.remove();
  }, [pause]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (endShown) return false;
      if (sheet !== null) { if (sheet === 'menu') resume(); else setSheet('menu'); return true; }
      if (promo) { setPromo(null); return true; }
      if (replay !== null) { setReplay(null); return true; }
      if (tutorialOn) { endTutorial(); return true; }
      pause(); setSheet('menu'); return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet, promo, replay, endShown, pause, resume, tutorialOn]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => { session.current++; if (aiToken.current) aiToken.current.cancelled = true; }, []);

  // ---------- tutorial ----------
  function startLesson(i: number): void {
    const l = CHESS_LESSONS[i]; const pos = parseFen(l.fen);
    if (!pos) return;
    tutorialGame.current = new ChessGame(pos); tutorialIds.current = new IdTracker(pos);
    setLesson(i); setLessonMsg(null); setSelected(null); setPromo(null); bump();
  }
  function endTutorial(): void { useTutorialStore.getState().complete('chess'); setLesson(null); tutorialGame.current = null; setLessonMsg(null); setSelected(null); setPromo(null); if (!initialClockStarted.current) { initialClockStarted.current = true; beginClock(); } bump(); }
  const initialClockStarted = useRef(false);
  function lessonMove(from: number, to: number, promoPiece: number): void {
    const l = CHESS_LESSONS[lesson as number]; const tg = tutorialGame.current as ChessGame;
    const m = tg.legal().find(x => x.from === from && x.to === to && x.promo === promoPiece);
    if (!m) return;
    const u = uci(m);
    if (!l.expect.includes(u)) { setSelected(null); setLessonMsg('Legal, but not the move this lesson asks for. Try again.'); play('ttInvalid'); return; }
    const mover = tg.turn;
    tg.play(from, to, promoPiece); (tutorialIds.current as IdTracker).push(m, mover);
    setMotions([{ key: `p${(tutorialIds.current as IdTracker).at(tg.moveCount)[to]}`, from, to, start: Date.now(), duration: MOVE_MS }]);
    playSoundFor(m, tg.status()); setSelected(null); setLessonMsg('Well done!'); bump();
  }
  useEffect(() => { if (lesson !== null && !tutorialGame.current) startLesson(lesson); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson]);

  // ---------- actions ----------
  const doUndo = () => {
    const g = gameRef.current; if (g.moveCount === 0 || over) return;
    const n = mode === 'ai' && g.moveCount >= 2 && g.turn === humanColor.current ? 2 : 1;
    session.current++; if (aiToken.current) aiToken.current.cancelled = true;
    for (let i = 0; i < n; i++) if (g.undo()) idsRef.current.pop();
    statsRef.current.undos++; setSelected(null); setHint(null); setMotions([]); setGhosts([]);
    clockRef.current.start(g.turn, Date.now()); turnStart.current = Date.now(); persist(); bump();
  };
  const doRedo = () => {
    const g = gameRef.current; if (!g.canRedo) return;
    const mover = g.turn; const m = g.redo(); if (m) idsRef.current.push(m, mover);
    setMotions([]); clockRef.current.start(g.turn, Date.now()); persist(); bump();
  };
  const doHint = () => {
    const g = gameRef.current; if (over || thinking) return;
    const token: CancelToken = { cancelled: false }; aiToken.current = token;
    setThinking(true); statsRef.current.hints++;
    const positions = Array.from({ length: g.moveCount + 1 }, (_, i) => g.positionAt(i));
    void searchBestMove(g.position, { ...CHESS_PROFILES.hard, timeMs: 900, variation: 0, blunder: 0 }, token, rng.current, hashHistory(positions)).then(r => {
      setThinking(false);
      if (token.cancelled || !r) return;
      const sign = g.turn === 'w' ? 1 : -1;
      const pawns = (r.score * sign) / 100;
      const txt = Math.abs(r.score) > 90000 ? 'Forced mate found' : `Engine suggests ${sqName(r.move.from)}–${sqName(r.move.to)} (${pawns >= 0 ? '+' : ''}${pawns.toFixed(1)} for White, depth ${r.depth})`;
      setHint({ sqs: [r.move.from, r.move.to], text: txt });
    });
  };
  const offerDraw = () => {
    const g = gameRef.current;
    if (mode === 'local') { setSheet('drawOffer'); return; }
    setSheet(null); setThinking(true);
    const token: CancelToken = { cancelled: false };
    void searchBestMove(g.position, { ...CHESS_PROFILES[settings.level], timeMs: 500 }, token, rng.current).then(r => {
      setThinking(false);
      const mine = r ? r.score : 0; // score from the mover's view; the mover may be either side
      const aiView = g.turn === humanColor.current ? -mine : mine;
      if (aiView <= -80) { g.agreeDraw(); bump(); finishMatch(); } else say('The computer declines the draw.');
    });
  };
  const claim = () => { const g = gameRef.current; if (g.claimDraw()) { play('stCheck'); bump(); finishMatch(); } };
  const resign = (color: Color) => { gameRef.current.resign(color); setSheet(null); bump(); finishMatch(); };
  const restart = () => {
    session.current++; if (aiToken.current) aiToken.current.cancelled = true;
    gameRef.current = new ChessGame(); idsRef.current = new IdTracker(gameRef.current.start); statsRef.current = freshStats();
    clockRef.current = new ChessClock({ initialMs: settings.clock.initialMs, incrementMs: settings.clock.incrementMs });
    finished.current = false; startedAt.current = Date.now();
    setEndShown(false); setSheet(null); setPaused(false); setReplay(null); setSelected(null); setMotions([]); setGhosts([]); setHint(null);
    useStrategyStore.getState().clear('chess');
    if (mode === 'ai') { humanColor.current = settings.side === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : humanColor.current; setFlipped(humanColor.current === 'b'); }
    clockRef.current.start('w', Date.now()); turnStart.current = Date.now(); bump();
  };
  const exitMatch = () => { session.current++; if (aiToken.current) aiToken.current.cancelled = true; persist(); onExit(); };
  const finishToResults = () => {
    const g = gameRef.current; const st = g.status();
    const p1Color = mode === 'ai' ? humanColor.current : 'w';
    const winner: 'p1' | 'p2' | 'draw' = st.result === 'draw' || st.result === null ? 'draw' : st.result === p1Color ? 'p1' : 'p2';
    const s = statsRef.current;
    const summary: MatchSummary = {
      winner, scores: [winner === 'p1' ? 1 : 0, winner === 'p2' ? 1 : 0], roundsWon: [winner === 'p1' ? 1 : 0, winner === 'p2' ? 1 : 0], roundCount: 1,
      durationSec: Math.round((Date.now() - startedAt.current) / 1000), reason: st.reason === 'timeout' ? 'time' : st.reason === 'resignation' ? 'forfeit' : 'rounds',
      stats: { totalMoves: g.moveCount, captures: s.captures, promotions: s.promotions, checkmates: st.reason === 'checkmate' ? 1 : 0, castles: s.castles, avgMoveTime: s.humanMoves ? Math.round(s.humanMs / s.humanMoves / 100) / 10 : 0, hintsUsed: s.hints, undoCount: s.undos, timeouts: s.timeouts },
    };
    if (onFinish) onFinish(winner, summary); else onExit();
  };

  // ---------- render pieces of UI ----------
  const topColor: Color = flipped ? 'w' : 'b';
  const botColor: Color = opposite(topColor);
  const mat = useMemo(() => material(viewPos), [viewPos]);
  const nameOf = (c: Color): string => {
    if (mode === 'local') return c === 'w' ? player1.name : player2.name;
    return c === humanColor.current ? player1.name : `Computer · ${LEVEL_NAMES[settings.level]}`;
  };
  const clockText = (c: Color): string => (clockRef.current.unlimited ? '' : formatClock(clockRef.current.remaining(c, now)));
  const capturedItems = (c: Color) => (c === 'w' ? mat.b : mat.w).map((t, i) => ({ key: `${t}${i}`, draw: pieceDraw(t, c !== 'w') }));
  const strip = (c: Color, top: boolean) => {
    const active = !over && !paused && viewGame.turn === c && !tutorialOn;
    const diff = c === 'w' ? mat.diff : -mat.diff;
    const rotate = top && mode === 'local';
    return (
      <View style={[styles.strip, rotate && { transform: [{ rotate: '180deg' }] }, active && styles.stripActive]} testID={top ? 'chess-strip-top' : 'chess-strip-bottom'}>
        <View style={[styles.avatar, { backgroundColor: c === 'w' ? '#F1E6CF' : '#3A2E2A', borderColor: active ? UI.accent : UI.ink }]}><Text style={[styles.avatarText, { color: c === 'w' ? UI.ink : '#FFF' }]}>{nameOf(c).trim().charAt(0).toUpperCase()}</Text></View>
        <View style={styles.stripMid}>
          <Text style={styles.name} numberOfLines={1}>{nameOf(c)}{thinking && c !== humanColor.current && mode === 'ai' ? '  · thinking…' : ''}</Text>
          <View style={styles.capRow}><PieceRow items={capturedItems(c)} size={18} />{diff > 0 ? <Text style={styles.adv}>+{diff}</Text> : null}</View>
        </View>
        {!clockRef.current.unlimited ? <View style={[styles.clock, active && styles.clockActive]}><Text style={[styles.clockText, active && { color: UI.ink }, clockRef.current.remaining(c, now) < 10000 && { color: active ? UI.ink : UI.bad }]} testID={`chess-clock-${c}`}>{clockText(c)}</Text></View> : null}
      </View>
    );
  };

  const rows = moveRows(viewGame.sans);
  const claimable = !over && replay === null ? game.claimable() : null;
  const sayStatus = over ? REASON_TEXT[status.reason as EndReason] : status.check ? 'Check!' : null;

  return (
    <View style={[styles.root, { paddingTop: insets.top + 4, paddingBottom: Math.max(insets.bottom, 8) }]} testID="chess-screen">
      <View style={styles.topBar}>
        <Pressable testID="chess-menu" accessibilityRole="button" accessibilityLabel="Pause menu" onPress={() => { pause(); setSheet('menu'); }} style={styles.topBtn} hitSlop={8}><Text style={styles.topGlyph}>II</Text></Pressable>
        <View style={styles.topMid}>
          <Text style={styles.title} accessibilityRole="header">Chess</Text>
          <Text style={styles.sub} testID="chess-status">{tutorialOn ? `Lesson ${lesson as number + 1} of ${CHESS_LESSONS.length}` : over ? REASON_TEXT[status.reason as EndReason] : sayStatus ?? `${viewGame.turn === 'w' ? 'White' : 'Black'} to move`}</Text>
        </View>
        <Pressable testID="chess-cam" accessibilityRole="button" accessibilityLabel={camera === 'top' ? 'Switch to perspective view' : 'Switch to top view'} onPress={() => setCamera(c => (c === 'top' ? 'perspective' : 'top'))} style={styles.topBtn} hitSlop={8}><Text style={styles.topGlyphSm}>{camera === 'top' ? '3D' : '2D'}</Text></Pressable>
      </View>
      {strip(topColor, true)}
      <View style={styles.boardWrap}>
        <PremiumBoardView n={8} theme={theme} mode={camera} flipped={flipped} labels={{ files: flipped ? [...FILES].reverse() : FILES, ranks: flipped ? [...RANKS].reverse() : RANKS }}
          lowQuality={quality === 'low'} pieces={piecesStable} motions={motions} ghosts={ghosts} marks={marks}
          interactive={tutorialOn ? !promo : humanMayMove} canGrab={canGrab} onTap={onTap} onGrab={onGrab} onDrop={onDrop} onMotionsDone={() => { setMotions([]); setGhosts([]); }} testID="chess-board" />
        {notice ? <View style={styles.toast} pointerEvents="none"><Text style={styles.toastText}>{notice}</Text></View> : null}
        {hint ? <View style={styles.toast} pointerEvents="none"><Text style={styles.toastText} testID="chess-hint-text">{hint.text}</Text></View> : null}
        {replay !== null ? <View style={styles.replayBar} testID="chess-replay-bar">
          <Pressable style={styles.rBtn} onPress={() => setReplay(0)} accessibilityLabel="First move" testID="chess-replay-first"><Text style={styles.rTxt}>«</Text></Pressable>
          <Pressable style={styles.rBtn} onPress={() => setReplay(Math.max(0, replay - 1))} accessibilityLabel="Previous move" testID="chess-replay-prev"><Text style={styles.rTxt}>‹</Text></Pressable>
          <Text style={styles.rCount}>{replay}/{game.moveCount}</Text>
          <Pressable style={styles.rBtn} onPress={() => setReplay(Math.min(game.moveCount, replay + 1))} accessibilityLabel="Next move" testID="chess-replay-next"><Text style={styles.rTxt}>›</Text></Pressable>
          <Pressable style={styles.rBtn} onPress={() => setReplay(game.moveCount)} accessibilityLabel="Last move" testID="chess-replay-last"><Text style={styles.rTxt}>»</Text></Pressable>
          <Pressable style={[styles.rBtn, { backgroundColor: UI.accent }]} onPress={() => { setReplay(null); }} accessibilityLabel="Close review" testID="chess-replay-exit"><Text style={[styles.rTxt, { color: UI.ink, fontSize: 13 }]}>Done</Text></Pressable>
        </View> : null}
        {tutorialOn ? <LessonCard index={lesson as number} message={lessonMsg} solved={lessonMsg === 'Well done!'} onHint={() => setLessonMsg('__hint')} onNext={() => { if ((lesson as number) + 1 >= CHESS_LESSONS.length) endTutorial(); else startLesson((lesson as number) + 1); }} onSkip={endTutorial} /> : null}
      </View>
      {strip(botColor, false)}
      {!tutorialOn ? (
        <View style={styles.actions} testID="chess-actions">
          {settings.practice && mode === 'ai' ? <IconButton testID="chess-undo" label="Undo" glyph="↶" onPress={doUndo} disabled={game.moveCount === 0 || over} /> : null}
          {settings.practice && mode === 'ai' ? <IconButton testID="chess-redo" label="Redo" glyph="↷" onPress={doRedo} disabled={!game.canRedo || over} /> : null}
          {settings.practice && mode === 'ai' ? <IconButton testID="chess-hint" label="Hint" glyph="?" onPress={doHint} disabled={over || thinking || !humanMayMove} /> : null}
          <IconButton testID="chess-flip" label="Flip" glyph="⇅" onPress={() => setFlipped(f => !f)} />
          <IconButton testID="chess-moves" label="Moves" glyph="≡" onPress={() => setSheet('moves')} />
          {claimable ? <IconButton testID="chess-claim" label="Claim draw" glyph="=" onPress={claim} active /> : <IconButton testID="chess-draw" label="Draw" glyph="½" onPress={() => { pause(); setSheet('draw'); }} disabled={over || game.moveCount < 2} />}
          <IconButton testID="chess-resign" label="Resign" glyph="⚑" onPress={() => { pause(); setSheet('resign'); }} disabled={over} />
        </View>
      ) : null}

      {promo ? (
        <Sheet title="Promote pawn to…" testID="chess-promotion">
          <View style={styles.promoRow}>
            {([5, 4, 3, 2] as const).map(t => (
              <Pressable key={t} testID={`chess-promo-${t}`} accessibilityRole="button" accessibilityLabel={['', '', 'Knight', 'Bishop', 'Rook', 'Queen'][t]} style={styles.promoBtn}
                onPress={() => { const pr = promo; if (tutorialOn) { setPromo(null); lessonMove(pr.from, pr.to, t); } else commit(pr.from, pr.to, t, true); }}>
                <PieceRow size={56} items={[{ key: 'x', draw: pieceDraw(t, (tutorialOn ? (tutorialGame.current as ChessGame).turn : game.turn) === 'w') }]} />
                <Text style={styles.promoLabel}>{['', '', 'Knight', 'Bishop', 'Rook', 'Queen'][t]}</Text>
              </Pressable>
            ))}
          </View>
          <Pill testID="chess-promo-cancel" label="Cancel" onPress={() => setPromo(null)} />
        </Sheet>
      ) : null}
      {sheet === 'menu' ? (
        <Sheet title="Paused" testID="chess-pause-sheet">
          <Pill testID="chess-resume" label="Resume" primary onPress={resume} />
          <Pill testID="chess-restart" label="Restart match" onPress={() => { restart(); }} />
          {game.moveCount > 0 ? <Pill testID="chess-review" label="Review moves" onPress={() => { setSheet(null); resume(); setReplay(game.moveCount); }} /> : null}
          <Pill testID="chess-tutorial" label="How to play" onPress={() => { setSheet(null); resume(); startLesson(0); }} />
          <Pill testID="chess-exit" label="Save & exit" onPress={exitMatch} />
        </Sheet>
      ) : null}
      {sheet === 'resign' ? (
        <Sheet title="Resign this game?" testID="chess-resign-sheet">
          <Text style={styles.body}>{mode === 'local' ? `${viewGame.turn === 'w' ? player1.name : player2.name} will lose the game.` : 'The computer will be awarded the win.'}</Text>
          <Pill testID="chess-resign-yes" label="Resign" primary onPress={() => resign(mode === 'ai' ? humanColor.current : game.turn)} />
          <Pill testID="chess-resign-no" label="Keep playing" onPress={() => { setSheet(null); resume(); }} />
        </Sheet>
      ) : null}
      {sheet === 'draw' ? (
        <Sheet title="Offer a draw?" testID="chess-draw-sheet">
          <Text style={styles.body}>{mode === 'local' ? 'Your opponent decides whether to accept.' : 'The computer accepts only if its own search says it is worse.'}</Text>
          <Pill testID="chess-draw-yes" label="Offer draw" primary onPress={() => { resume(); offerDraw(); }} />
          <Pill testID="chess-draw-no" label="Cancel" onPress={() => { setSheet(null); resume(); }} />
        </Sheet>
      ) : null}
      {sheet === 'drawOffer' ? (
        <Sheet title="Draw offered" testID="chess-draw-offer-sheet">
          <Text style={styles.body}>{(game.turn === 'w' ? player2.name : player1.name)}, do you accept a draw?</Text>
          <Pill testID="chess-draw-accept" label="Accept draw" primary onPress={() => { gameRef.current.agreeDraw(); setSheet(null); bump(); finishMatch(); }} />
          <Pill testID="chess-draw-decline" label="Decline" onPress={() => { setSheet(null); resume(); }} />
        </Sheet>
      ) : null}
      {sheet === 'moves' ? (
        <Sheet title="Moves" testID="chess-moves-sheet">
          <MoveList testID="chess-move-list" rows={rows} current={game.moveCount} />
          <Pill testID="chess-moves-close" label="Close" onPress={() => setSheet(null)} />
        </Sheet>
      ) : null}
      {sheet === 'restore' ? (
        <Sheet title="Continue your match?" testID="chess-restore-sheet">
          <Text style={styles.body}>You left a chess match unfinished. Pick up where you stopped, or start a new one.</Text>
          <Pill testID="chess-restore-yes" label="Continue" primary onPress={acceptRestore} />
          <Pill testID="chess-restore-no" label="New match" onPress={declineRestore} />
        </Sheet>
      ) : null}
      {endShown && replay === null ? (
        <Sheet title={status.result === 'draw' ? 'Draw' : (mode === 'ai' ? (status.result === humanColor.current ? 'You win!' : 'You lose') : `${status.result === 'w' ? player1.name : player2.name} wins!`)} testID="chess-result">
          <Text style={styles.body} testID="chess-result-reason">{REASON_TEXT[status.reason as EndReason]} · {game.moveCount} moves</Text>
          <Pill testID="chess-result-again" label="Play again" primary onPress={restart} />
          <Pill testID="chess-result-review" label="Review game" onPress={() => { setReplay(0); }} />
          <Pill testID="chess-result-done" label="Results & other games" onPress={finishToResults} />
        </Sheet>
      ) : null}
    </View>
  );
}

const sqNum = (n: string): number => (n.charCodeAt(0) - 97) + (8 - Number(n[1])) * 8;

function LessonCard({ index, message, solved, onHint, onNext, onSkip }: { index: number; message: string | null; solved: boolean; onHint: () => void; onNext: () => void; onSkip: () => void }) {
  const l = CHESS_LESSONS[index];
  const info = l.expect.length === 0;
  return (
    <View style={styles.lesson} testID="chess-lesson">
      <Text style={styles.lessonTitle}>{l.title}</Text>
      <Text style={styles.lessonText}>{solved ? 'Well done! You played the right move.' : l.text}</Text>
      {message && message !== '__hint' && !solved ? <Text style={styles.lessonWarn}>{message}</Text> : null}
      <View style={styles.lessonRow}>
        <Pressable testID="chess-lesson-skip" onPress={onSkip} accessibilityRole="button" style={styles.lessonBtn}><Text style={styles.lessonBtnText}>Skip tutorial</Text></Pressable>
        {!info && !solved ? <Pressable testID="chess-lesson-hint" onPress={onHint} accessibilityRole="button" style={styles.lessonBtn}><Text style={styles.lessonBtnText}>Show me</Text></Pressable> : null}
        {(info || solved) ? <Pressable testID="chess-lesson-next" onPress={onNext} accessibilityRole="button" style={[styles.lessonBtn, { backgroundColor: UI.accent }]}><Text style={[styles.lessonBtnText, { color: UI.ink }]}>{index + 1 >= CHESS_LESSONS.length ? 'Finish' : 'Next'}</Text></Pressable> : null}
      </View>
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
  title: { color: UI.text, fontSize: 20, fontWeight: '900' },
  sub: { color: UI.accent, fontSize: 13, fontWeight: '700' },
  strip: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 12, marginVertical: 3, padding: 6, borderRadius: 16, backgroundColor: UI.card, borderWidth: 2, borderColor: UI.ink },
  stripActive: { borderColor: UI.accent },
  stripMid: { flex: 1, marginLeft: 10 },
  avatar: { width: 38, height: 38, borderRadius: 19, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontWeight: '900', fontSize: 17 },
  name: { color: UI.text, fontSize: 15, fontWeight: '800' },
  capRow: { flexDirection: 'row', alignItems: 'center', height: 20, marginTop: 1 },
  adv: { color: UI.muted, fontSize: 12, fontWeight: '800', marginLeft: 6 },
  clock: { minWidth: 76, paddingHorizontal: 10, height: 38, borderRadius: 12, backgroundColor: UI.ink, alignItems: 'center', justifyContent: 'center' },
  clockActive: { backgroundColor: UI.accent },
  clockText: { color: UI.text, fontSize: 20, fontWeight: '900', fontVariant: ['tabular-nums'] },
  boardWrap: { flex: 1 },
  actions: { flexDirection: 'row', justifyContent: 'space-evenly', paddingHorizontal: 8, paddingTop: 6 },
  toast: { position: 'absolute', left: 16, right: 16, top: 10, alignSelf: 'center', backgroundColor: 'rgba(10,7,16,0.88)', borderRadius: 14, paddingVertical: 8, paddingHorizontal: 14, borderWidth: 2, borderColor: UI.accent },
  toastText: { color: UI.text, fontSize: 14, fontWeight: '700', textAlign: 'center' },
  replayBar: { position: 'absolute', bottom: 8, left: 12, right: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', backgroundColor: 'rgba(10,7,16,0.9)', borderRadius: 18, padding: 6, borderWidth: 2, borderColor: UI.accent },
  rBtn: { minWidth: 46, height: 44, borderRadius: 12, backgroundColor: UI.card2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  rTxt: { color: UI.text, fontSize: 22, fontWeight: '900' },
  rCount: { color: UI.text, fontWeight: '800', fontSize: 15 },
  promoRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  promoBtn: { alignItems: 'center', backgroundColor: UI.card2, borderRadius: 14, padding: 6, borderWidth: 2, borderColor: UI.ink, minWidth: 74 },
  promoLabel: { color: UI.text, fontSize: 12, fontWeight: '700', marginTop: 2 },
  body: { color: UI.muted, fontSize: 15, lineHeight: 21, marginVertical: 4 },
  lesson: { position: 'absolute', left: 10, right: 10, top: 4, backgroundColor: 'rgba(23,18,33,0.95)', borderRadius: 18, padding: 10, borderWidth: 3, borderColor: UI.accent },
  lessonTitle: { color: UI.accent, fontSize: 18, fontWeight: '900' },
  lessonText: { color: UI.text, fontSize: 14, lineHeight: 19, marginTop: 2 },
  lessonWarn: { color: '#FF9C94', fontSize: 14, fontWeight: '700', marginTop: 6 },
  lessonRow: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 10, gap: 8 },
  lessonBtn: { minHeight: 44, paddingHorizontal: 14, borderRadius: 12, backgroundColor: UI.card2, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: UI.ink },
  lessonBtnText: { color: UI.text, fontWeight: '800', fontSize: 14 },
});
