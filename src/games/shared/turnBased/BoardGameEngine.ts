import { SeededRandom } from '../ai/SeededRandom';
import type { EngineContext, GameConfiguration, GameInput, GameModule, PlayerId, RoundOutcome } from '../core/GameTypes';
import { BoardAI } from '../strategyAI/BoardAI';
import { SearchTask } from '../strategyAI/SearchTask';
import { TranspositionTable } from '../strategyAI/TranspositionTable';
import { SAVE_SCHEMA_VERSION, useBoardGameStore, type ReplayRecord, type SavedMatch } from '../../../stores/useBoardGameStore';
import { BoardMoveHistory } from './BoardMoveHistory';
import {
  INVALID_TAP, NO_MOVE, type BoardEvent, type BoardGameDef, type BoardGameSettings, type BoardGameState, type BoardStats, type BoardUi, type HintState,
} from './BoardGameTypes';
import { DIRECTION_CODE, otherNo, toPlayerId, type BoardGameResult, type PlayerNo } from './BoardTypes';
import { TurnTimer } from './TurnTimer';

/** Minimum gap between two human moves, so a double tap can never play both players' turns in local mode. */
export const MIN_MOVE_GAP = 0.2;
const HINT_SLICE_MS = 5;

export const newUi = (): BoardUi => ({ previewCol: -1, scale: 1, ox: 0, oy: 0, pending: -1, touches: [], multi: false, pinchDist: 0, zoomT: -10 });
const newStats = (): BoardStats => ({ won: [0, 0], draws: 0, moves: [0, 0], moveTime: [0, 0], hints: 0, undos: 0, timeouts: 0, fastestWin: 0, longestRound: 0, winLength: 0, winDir: 0 });

export const settingsSignature = (s: BoardGameSettings): string => [s.gameId, s.boardId, s.variant, s.mode, s.mode === 'ai' ? s.difficulty : '-', s.bestOf].join('|');
export const roundsNeeded = (bestOf: number): number => Math.floor(bestOf / 2) + 1;

/** Configs that have already been given the chance to restore a save, so a restart always starts fresh. */
const seenConfigs = new WeakSet<object>();

const humanTurn = (s: BoardGameState): boolean => s.settings.mode === 'local' || s.turn === 1;
export const hintsAllowed = (s: BoardGameSettings): boolean => s.practice || s.hints;
export const undoAllowed = (s: BoardGameSettings): boolean => s.practice || s.undo;

function setBanner(s: BoardGameState, text: string): void { s.bannerText = text; s.bannerAt = s.now; }

function flatStats(st: BoardStats): Record<string, number> {
  return {
    w1: st.won[0], w2: st.won[1], draws: st.draws, m1: st.moves[0], m2: st.moves[1], t1: st.moveTime[0], t2: st.moveTime[1],
    hints: st.hints, undos: st.undos, timeouts: st.timeouts, fastestWin: st.fastestWin, longestRound: st.longestRound, winLength: st.winLength, winDir: st.winDir,
  };
}
function loadStats(r: Record<string, number>): BoardStats {
  const n = (k: string): number => (typeof r[k] === 'number' && Number.isFinite(r[k]) && r[k] >= 0 ? r[k] : 0);
  return { won: [n('w1'), n('w2')], draws: n('draws'), moves: [n('m1'), n('m2')], moveTime: [n('t1'), n('t2')], hints: n('hints'), undos: n('undos'), timeouts: n('timeouts'), fastestWin: n('fastestWin'), longestRound: n('longestRound'), winLength: n('winLength'), winDir: n('winDir') };
}

/** Check a saved match by replaying it on a fresh board. Returns why it is unusable, or null. */
export function validateSave(def: BoardGameDef, settings: BoardGameSettings, saved: SavedMatch): string | null {
  if (saved.v !== SAVE_SCHEMA_VERSION) return 'unsupported version';
  if (saved.gameId !== settings.gameId || saved.sig !== settingsSignature(settings)) return 'different settings';
  if (!Number.isInteger(saved.round) || saved.round < 1 || saved.round > settings.bestOf) return 'bad round';
  if (saved.starter !== 1 && saved.starter !== 2) return 'bad starter';
  const rw = saved.roundsWon;
  if (!Array.isArray(rw) || rw.length !== 2 || !rw.every(n => Number.isInteger(n) && n >= 0)) return 'bad score';
  if (!Number.isInteger(saved.draws) || saved.draws < 0) return 'bad draws';
  if (rw[0] + rw[1] + saved.draws !== saved.round - 1) return 'inconsistent rounds';
  const need = roundsNeeded(settings.bestOf);
  if (rw[0] >= need || rw[1] >= need) return 'match already decided';
  const rules = def.createRules(settings);
  const board = rules.emptyBoard();
  let who: PlayerNo = saved.starter;
  for (const m of saved.moves) {
    if (m[0] !== who) return 'wrong player order';
    if (!rules.isLegal(board, m[1])) return 'illegal move';
    const cell = rules.place(board, m[1], who);
    if (Math.floor(cell / rules.config.width) !== m[2] || cell % rules.config.width !== m[3]) return 'bad coordinates';
    if (rules.result(board, cell, who) !== null) return 'round already finished';
    who = otherNo(who);
  }
  if (!Number.isFinite(saved.turnUsed) || saved.turnUsed < 0) return 'bad timer';
  return null;
}

export type BoardModule = GameModule<BoardGameState, never, BoardEvent>;

/** Build the engine module for one board game from its definition. All shared turn logic lives here. */
export function createBoardGameModule(def: BoardGameDef): BoardModule {
  // ---- helpers ------------------------------------------------------------------------------------------------

  function startTurnClock(s: BoardGameState, used = 0): void { s.turnStart = s.now; s.reminded = false; s.timer.start(s.now, used); }

  function invalid(s: BoardGameState, ctx: EngineContext<BoardEvent>, cell: number, quiet = false): void {
    s.invalidAt = s.now; s.invalidCell = cell;
    if (quiet) return;
    ctx.sound(def.sounds.invalid);
    ctx.haptic('light');
    ctx.emit({ type: 'invalid' });
  }

  function persist(s: BoardGameState): void {
    if (s.matchOver || s.result !== null) return;
    try {
      useBoardGameStore.getState().save({
        v: SAVE_SCHEMA_VERSION, gameId: s.settings.gameId, sig: settingsSignature(s.settings), round: s.round, starter: s.starter,
        roundsWon: [s.stats.won[0], s.stats.won[1]], draws: s.stats.draws, moves: s.history.toCompact(),
        turnUsed: s.timer.enabled ? s.timer.elapsed(s.now) : 0, stats: flatStats(s.stats), savedAt: Date.now(),
      });
    } catch { /* a failed save must never break play */ }
  }

  function clearSave(s: BoardGameState): void {
    try { useBoardGameStore.getState().clearSave(s.settings.gameId); } catch { /* ignore */ }
  }

  function saveReplay(s: BoardGameState): void {
    const c = s.rules.config;
    const rec: ReplayRecord = {
      gameId: s.settings.gameId, width: c.width, height: c.height, winLength: c.winLength, exact: c.exact, gravity: c.gravity,
      theme: s.settings.theme, style: s.settings.style, names: s.settings.names,
      rounds: s.rounds.map(r => ({ starter: r.starter, moves: r.moves, winner: r.winner, combos: r.combos, reason: r.reason })), finishedAt: Date.now(),
    };
    try { useBoardGameStore.getState().setReplay(rec); } catch { /* ignore */ }
  }

  function finishRound(s: BoardGameState, ctx: EngineContext<BoardEvent>, result: BoardGameResult): void {
    if (s.result !== null || s.matchOver) return; // exactly once per round
    s.result = result;
    s.phase = 'roundOver';
    s.endAt = s.now;
    s.hint?.task?.cancel();
    s.hint = null; s.undoRequest = null; s.ui.pending = -1; s.ui.previewCol = -1;
    const st = s.stats;
    const moves = s.history.length;
    st.longestRound = Math.max(st.longestRound, moves);
    if (result.winner !== 0) {
      st.won[result.winner - 1]++;
      if (result.winner === 1) st.fastestWin = st.fastestWin === 0 ? moves : Math.min(st.fastestWin, moves);
      const best = result.combos.reduce((a, c) => (c.length > a.length ? c : a), result.combos[0] ?? { length: 0, direction: 'horizontal' as const });
      if (best.length > 0) { st.winLength = Math.max(st.winLength, best.length); st.winDir = DIRECTION_CODE[best.direction]; }
    } else st.draws++;
    s.rounds.push({ starter: s.starter, moves: s.history.toCompact(), winner: result.winner, combos: result.combos, reason: result.reason });
    const played = st.won[0] + st.won[1] + st.draws;
    const need = roundsNeeded(s.settings.bestOf);
    s.matchOver = st.won[0] >= need || st.won[1] >= need || played >= s.settings.bestOf;
    if (s.matchOver) { s.phase = 'matchOver'; saveReplay(s); clearSave(s); } else persist(s);
    const winner: PlayerId | 'draw' = result.winner === 0 ? 'draw' : toPlayerId(result.winner);
    ctx.emit({ type: 'roundEnd', winner, reason: result.reason });
    if (result.winner === 0) ctx.sound(def.sounds.draw); else { ctx.sound(def.sounds.win); ctx.haptic('medium'); }
    if (winner !== 'draw') ctx.score(winner, 1, `round-${s.round}`);
    const outcome: RoundOutcome = { winner, reason: result.reason };
    ctx.endRound(outcome);
  }

  function applyMove(s: BoardGameState, ctx: EngineContext<BoardEvent>, player: PlayerNo, move: number, human: boolean): boolean {
    if (s.restorePrompt !== null || s.result !== null || s.matchOver) return false;
    if (player !== s.turn) { if (human) invalid(s, ctx, -1, true); return false; }
    if (!Number.isInteger(move) || !s.rules.isLegal(s.board, move)) { if (human) invalid(s, ctx, move); return false; }
    if (human && s.now - s.lastMoveAt < MIN_MOVE_GAP && s.history.length > 0) return false; // double-tap guard
    const w = s.rules.config.width;
    const cell = s.rules.place(s.board, move, player);
    const row = Math.floor(cell / w); const col = cell % w;
    const t = Math.max(0, s.now - s.roundStart);
    const spent = Math.max(0, s.now - s.turnStart);
    s.history.push(player, move, row, col, t);
    s.stats.moves[player - 1]++;
    s.stats.moveTime[player - 1] += spent;
    s.filled++;
    s.lastCell = cell;
    s.revision++;
    s.lastMoveAt = s.now;
    s.hint = null; s.undoRequest = null;
    s.ui.pending = -1; s.ui.previewCol = -1;
    const dur = def.animDuration(s, row);
    s.anim = { cell, row, col, player, start: s.now, dur, fromRow: -1, landed: false };
    ctx.sound(def.sounds.drop ?? def.sounds.place);
    ctx.haptic('light');
    ctx.emit({ type: 'moved', player: toPlayerId(player), row, col });
    const result = s.rules.result(s.board, cell, player);
    if (result) { finishRound(s, ctx, result); return true; }
    s.turn = otherNo(player);
    s.phase = humanTurn(s) ? 'playerTurn' : 'aiThinking';
    startTurnClock(s);
    if (def.threatAfterMove && hintsAllowed(s.settings) && player === 2 && def.threatAfterMove(s)) { if (def.sounds.threat) ctx.sound(def.sounds.threat); setBanner(s, 'Threat!'); }
    persist(s);
    return true;
  }

  function rebuildBoardFrom(s: BoardGameState): void {
    const fresh = s.rules.emptyBoard();
    s.board.set(fresh);
    s.filled = 0;
    for (const m of s.history.moves) { s.rules.place(s.board, m.move, m.player); s.filled++; }
  }

  function afterHistoryChange(s: BoardGameState, ctx: EngineContext<BoardEvent>): void {
    const last = s.history.last;
    s.lastCell = last ? last.row * s.rules.config.width + last.col : -1;
    s.turn = last ? otherNo(last.player) : s.starter;
    s.revision++;
    s.anim = null; s.hint = null; s.undoRequest = null; s.ui.pending = -1; s.ui.previewCol = -1;
    s.phase = humanTurn(s) ? 'playerTurn' : 'aiThinking';
    startTurnClock(s);
    s.lastMoveAt = -10;
    ctx.sound(def.sounds.turn, 0.6);
    persist(s);
  }

  function takeBack(s: BoardGameState, ctx: EngineContext<BoardEvent>): boolean {
    if (s.history.length === 0 || s.result !== null) return false;
    let popped = 0;
    const lastPlayer = s.history.last?.player;
    if (s.settings.mode === 'ai') {
      // Take back the computer's reply (if it has made one) and the player's own move.
      if (lastPlayer === 2) { s.history.pop(); popped++; }
      if (s.history.last?.player === 1) { s.history.pop(); popped++; }
    } else { s.history.pop(); popped++; }
    if (popped === 0) return false;
    s.stats.undos++;
    rebuildBoardFrom(s);
    afterHistoryChange(s, ctx);
    ctx.emit({ type: 'undo' });
    return true;
  }

  function redo(s: BoardGameState, ctx: EngineContext<BoardEvent>): boolean {
    if (!s.settings.practice || s.result !== null || !s.history.canRedo) return false;
    const m = s.history.redo();
    if (!m) return false;
    s.rules.place(s.board, m.move, m.player);
    s.filled++;
    if (s.settings.mode === 'ai' && m.player === 1 && s.history.canRedo) {
      const n = s.history.redo();
      if (n) { s.rules.place(s.board, n.move, n.player); s.filled++; }
    }
    afterHistoryChange(s, ctx);
    return true;
  }

  function requestHint(s: BoardGameState): void {
    if (!hintsAllowed(s.settings) || s.result !== null || !humanTurn(s) || s.restorePrompt !== null) return;
    if (s.hint && s.hint.revision === s.revision) return;
    const profile = def.profile(s.settings, 'hard');
    const plan = def.plan({ rules: s.rules, board: new Int8Array(s.board), toMove: s.turn, profile: { ...profile, minThinkSec: 0, mistakeRate: 0, winChance: 1, blockChance: 1 }, rng: new SeededRandom(s.revision * 7919 + 13), tt: new TranspositionTable(20000), settings: s.settings });
    const task = new SearchTask(plan.gen, plan.budget);
    s.hint = { revision: s.revision, task, move: -1, text: '', threat: false } satisfies HintState;
    s.stats.hints++;
  }

  function stepHint(s: BoardGameState, ctx: EngineContext<BoardEvent>): void {
    const h = s.hint;
    if (!h || !h.task) return;
    if (h.revision !== s.revision) { h.task.cancel(); s.hint = null; return; }
    if (!h.task.step(HINT_SLICE_MS)) return;
    const r = h.task.result;
    h.task = null;
    if (!r || r.move < 0) { s.hint = null; return; }
    h.move = r.move;
    h.text = def.explain({ rules: s.rules, board: s.board, settings: s.settings, move: r.move, player: s.turn, search: r.search });
    ctx.emit({ type: 'hint', text: h.text });
  }

  function restoreFrom(s: BoardGameState, ctx: EngineContext<BoardEvent>, saved: SavedMatch): void {
    s.board.set(s.rules.emptyBoard());
    s.history.clear();
    s.filled = 0;
    s.round = saved.round; s.starter = saved.starter;
    s.stats = loadStats(saved.stats);
    const winners: (PlayerId | 'draw')[] = [];
    for (let i = 0; i < saved.roundsWon[0]; i++) winners.push('p1');
    for (let i = 0; i < saved.roundsWon[1]; i++) winners.push('p2');
    for (let i = 0; i < saved.draws; i++) winners.push('draw');
    ctx.restoreRounds?.(winners);
    for (const m of saved.moves) {
      s.rules.place(s.board, m[1], m[0]);
      s.history.push(m[0], m[1], m[2], m[3], m[4] / 1000);
      s.filled++;
    }
    const last = s.history.last;
    s.lastCell = last ? last.row * s.rules.config.width + last.col : -1;
    s.turn = last ? otherNo(last.player) : s.starter;
    s.revision++;
    s.restored = true;
    s.phase = humanTurn(s) ? 'playerTurn' : 'aiThinking';
    s.roundStart = s.now - (last ? last.t : 0);
    startTurnClock(s, saved.turnUsed);
    setBanner(s, 'Match restored');
  }

  function uiButton(s: BoardGameState, ctx: EngineContext<BoardEvent>, id: string): void {
    switch (id) {
      case 'ui:restore': {
        const saved = s.restorePrompt;
        if (!saved) return;
        s.restorePrompt = null;
        if (validateSave(def, s.settings, saved) === null) restoreFrom(s, ctx, saved);
        else { clearSave(s); setBanner(s, 'Saved match could not be restored'); startTurnClock(s); }
        return;
      }
      case 'ui:discard': { if (s.restorePrompt) { s.restorePrompt = null; clearSave(s); startTurnClock(s); } return; }
      case 'ui:undo': {
        if (s.restorePrompt || s.result !== null || !undoAllowed(s.settings) || s.history.length === 0) return;
        if (s.settings.mode === 'local' && !s.settings.practice) {
          // Two people share the device: the other player has to agree.
          s.undoRequest = s.history.last?.player ?? 1;
          return;
        }
        takeBack(s, ctx);
        return;
      }
      case 'ui:confirmUndo': { if (s.undoRequest !== null) { s.undoRequest = null; takeBack(s, ctx); } return; }
      case 'ui:declineUndo': { s.undoRequest = null; return; }
      case 'ui:redo': { redo(s, ctx); return; }
      case 'ui:hint': { requestHint(s); return; }
      case 'ui:hideHint': { if (s.hint?.task) s.hint.task.cancel(); s.hint = null; return; }
      default: {
        if (def.uiButton) {
          const mv = def.uiButton(s, id);
          if (mv >= 0 && humanTurn(s)) applyMove(s, ctx, s.turn, mv, true);
        }
      }
    }
  }

  // ---- module -------------------------------------------------------------------------------------------------

  const module: BoardModule = {
    id: def.id,
    timing: 'turn-based',
    logicalSize: def.logicalSize,
    rules: { evaluate: () => null }, // rounds end through ctx.endRound, never by polling
    get renderer() { return def.renderer(); },
    validateConfig(config: GameConfiguration) { return def.validate(config.options); },

    createInitialState(config: GameConfiguration, ctx: EngineContext<BoardEvent>): BoardGameState {
      const settings = def.resolve(config);
      const rules = def.createRules(settings);
      const first = !seenConfigs.has(config);
      seenConfigs.add(config);
      const s: BoardGameState = {
        settings, rules, board: rules.emptyBoard(), phase: 'initializing', revision: 1, round: 1, starter: 1, turn: 1,
        history: new BoardMoveHistory(), filled: 0, result: null, lastCell: -1, now: ctx.time, roundStart: ctx.time, turnStart: ctx.time,
        timer: new TurnTimer(settings.turnLimit), reminded: false, anim: null, endAt: 0, hint: null, undoRequest: null,
        invalidAt: -10, invalidCell: -1, bannerText: '', bannerAt: -10, ui: newUi(), stats: newStats(), rounds: [],
        tt: new TranspositionTable(80000), matchOver: false, restored: false, restorePrompt: null, lastMoveAt: -10, notice: '',
      };
      let saved: SavedMatch | null = null;
      try { saved = useBoardGameStore.getState().getSave(settings.gameId); } catch { saved = null; }
      if (saved) {
        if (first && validateSave(def, settings, saved) === null) s.restorePrompt = saved;
        else { clearSave(s); if (first) s.notice = 'An unfinished match could not be restored.'; }
      }
      s.phase = 'ready';
      if (s.restorePrompt === null) { s.phase = 'playerTurn'; startTurnClock(s); }
      return s;
    },

    handleInput(s: BoardGameState, input: GameInput, ctx: EngineContext<BoardEvent>): void {
      s.now = ctx.time;
      if (s.matchOver && s.result !== null && input.type !== 'button') return;
      if (input.type === 'button') {
        if (!input.pressed) return;
        if (input.id.startsWith('ai:')) {
          if (s.settings.mode !== 'ai' || input.player !== 'p2') return;
          const [, rev, mv] = input.id.split(':');
          if (Number(rev) !== s.revision) return; // the position changed while the AI was thinking
          applyMove(s, ctx, 2, Number(mv), false);
        } else if (input.id.startsWith('ui:')) uiButton(s, ctx, input.id);
        return;
      }
      if (input.type !== 'tap' && input.type !== 'drag') return;
      if (s.restorePrompt !== null) return;
      const canMove = s.result === null && !s.matchOver && humanTurn(s);
      const move = def.pointer(s, input, ctx, canMove);
      if (move === NO_MOVE || !canMove) return;
      if (move === INVALID_TAP) { invalid(s, ctx, -1); return; }
      applyMove(s, ctx, s.turn, move, true);
    },

    update(s: BoardGameState, _dt: number, ctx: EngineContext<BoardEvent>): void {
      s.now = ctx.time;
      if (s.restorePrompt !== null || s.result !== null) return;
      if (s.anim && !s.anim.landed && s.now >= s.anim.start + s.anim.dur * 0.86) {
        s.anim.landed = true;
        if (def.sounds.land) { ctx.sound(def.sounds.land); ctx.haptic('light'); }
      }
      stepHint(s, ctx);
      if (!s.timer.enabled || !humanTurn(s)) return;
      if (s.timer.expired(s.now) && !s.reminded) {
        if (s.settings.practice) {
          s.reminded = true; // a reminder only: practice never loses on time
          ctx.sound(def.sounds.turn); ctx.emit({ type: 'reminder' }); setBanner(s, 'Time is up. Take your time.');
        } else {
          s.reminded = true;
          s.stats.timeouts++;
          ctx.sound('boardTimeout');
          finishRound(s, ctx, { winner: otherNo(s.turn), combos: [], reason: 'timeout' });
        }
      }
    },

    resetRound(s: BoardGameState, ctx: EngineContext<BoardEvent>): void {
      s.round++;
      s.starter = otherNo(s.starter); // the starter alternates every round
      s.board.set(s.rules.emptyBoard());
      s.history.clear();
      s.filled = 0; s.lastCell = -1; s.result = null; s.anim = null; s.hint = null; s.undoRequest = null;
      s.turn = s.starter; s.revision++; s.now = ctx.time; s.roundStart = ctx.time; s.lastMoveAt = -10;
      s.ui = { ...newUi(), scale: s.ui.scale, ox: s.ui.ox, oy: s.ui.oy };
      s.phase = humanTurn(s) ? 'playerTurn' : 'aiThinking';
      startTurnClock(s);
      persist(s);
    },

    dispose(s: BoardGameState): void {
      s.hint?.task?.cancel();
      s.hint = null;
      s.phase = 'disposed';
      s.tt.clear();
    },

    createAI(config: GameConfiguration, rng: SeededRandom) {
      return config.mode === 'ai' ? new BoardAI(def, config, rng) : null;
    },
    createZones: () => def.zones(),
    Controls: def.Controls,
    getStats(s: Readonly<BoardGameState>): Record<string, number> {
      const st = s.stats;
      const total = st.moves[0] + st.moves[1];
      const t = st.moveTime[0] + st.moveTime[1];
      return {
        roundsWon: st.won[0], roundsLost: st.won[1], roundsDrawn: st.draws, totalMoves: total,
        avgMoveTime: total > 0 ? Math.round((t / total) * 10) / 10 : 0,
        winLength: st.winLength, winDirection: st.winDir, hintsUsed: st.hints, undoCount: st.undos,
        fastestWin: st.fastestWin, longestRound: st.longestRound, timeouts: st.timeouts,
      };
    },
  };
  return module;
}
