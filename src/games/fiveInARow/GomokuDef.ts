import { BOARD_H, BOARD_W } from '../shared/board/BoardDraw';
import type { ControlZone } from '../shared/input/InputTypes';
import { createFreePlacementRules } from '../shared/turnBased/BoardRulesImpl';
import { NO_MOVE, type BoardGameDef } from '../shared/turnBased/BoardGameTypes';
import { optionIn, resolveCommon, TURN_TIMER_CHOICES } from '../shared/turnBased/resolveSettings';
import { GomokuControls } from './components/GomokuControls';
import { GOMOKU_BOARDS, GOMOKU_STYLES, GOMOKU_THEMES, GOMOKU_VARIANTS, gomokuBoard, gomokuConfiguration, gomokuProfile, gomokuVariant } from './GomokuConfig';
import { gomokuRenderer } from './GomokuScene';
import { analyzeCell } from './GomokuPatterns';
import { explainGomoku, planGomoku } from './GomokuSearch';
import { cellAtPoint, clampView, insideBox, resetView, zoomAt } from './GomokuView';

const PAN_SLOP = 6;
/** A tap this soon after a pinch is the end of the pinch, not a placement. */
const ZOOM_QUIET = 0.25;

export const gomokuDef: BoardGameDef = {
  id: 'fiveInARow',
  logicalSize: { width: BOARD_W, height: BOARD_H },
  resolve(config) {
    const boardId = gomokuBoard(config.options.board).id;
    const variant = gomokuVariant(config.options.rules);
    return resolveCommon({ config, boardId, board: gomokuConfiguration(boardId, variant), themeIds: GOMOKU_THEMES.map(t => t.id), styleIds: GOMOKU_STYLES.map(s => s.id), variant });
  },
  validate(o) {
    if (!optionIn(o, 'board', GOMOKU_BOARDS.map(b => b.id))) return 'Unknown board size.';
    if (!optionIn(o, 'rules', GOMOKU_VARIANTS.map(v => v.id))) return 'Unknown rule variant.';
    if (!optionIn(o, 'turnTimer', TURN_TIMER_CHOICES)) return 'Unknown turn timer.';
    return null;
  },
  createRules: s => createFreePlacementRules(gomokuConfiguration(s.boardId, s.variant)),
  profile: (_s, level) => gomokuProfile(level),
  plan: a => planGomoku(a),
  explain: a => explainGomoku(a.rules, a.board, a.player, a.move, a.search),
  pointer(state, input, ctx, canMove) {
    const ui = state.ui; const n = state.settings.width;
    if (input.type === 'drag') {
      const id = input.id ?? 0;
      if (input.cancelled) { ui.touches = ui.touches.filter(t => t.id !== id); if (ui.touches.length === 0) ui.multi = false; return NO_MOVE; }
      if (input.phase === 'start') {
        if (ui.touches.length === 0) ui.multi = false;
        ui.touches.push({ id, x: input.x, y: input.y, sx: input.x, sy: input.y, t0: ctx.time });
        if (ui.touches.length >= 2) { ui.multi = true; ui.pinchDist = Math.hypot(ui.touches[0].x - ui.touches[1].x, ui.touches[0].y - ui.touches[1].y); }
        return NO_MOVE;
      }
      if (input.phase === 'move') {
        const t = ui.touches.find(q => q.id === id);
        if (!t) return NO_MOVE;
        const px = t.x; const py = t.y;
        t.x = input.x; t.y = input.y;
        if (ui.touches.length >= 2) {
          const a = ui.touches[0]; const b = ui.touches[1];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (ui.pinchDist > 1 && d > 1) zoomAt(ui, d / ui.pinchDist, (a.x + b.x) / 2, (a.y + b.y) / 2, ctx.time);
          ui.pinchDist = d;
          // Two fingers moving together also pan.
          ui.ox += (input.x - px) / 2; ui.oy += (input.y - py) / 2;
          clampView(ui);
          ui.zoomT = ctx.time;
        } else if (ui.scale > 1.02 && Math.hypot(t.x - t.sx, t.y - t.sy) > PAN_SLOP && insideBox(t.sx, t.sy)) {
          ui.ox += input.x - px; ui.oy += input.y - py;
          clampView(ui);
        }
        return NO_MOVE;
      }
      ui.touches = ui.touches.filter(q => q.id !== id);
      return NO_MOVE;
    }
    // A tap: places (or selects) a stone only for a lone finger that never became a pinch.
    const quiet = ctx.time - ui.zoomT < ZOOM_QUIET;
    const wasMulti = ui.multi;
    if (ui.touches.length === 0) ui.multi = false;
    if (wasMulti || quiet || !canMove) return NO_MOVE;
    const cell = cellAtPoint(ui, n, input.x, input.y);
    if (cell < 0) return NO_MOVE;
    if (state.settings.confirm && state.board[cell] === 0) {
      if (ui.pending === cell) return cell;
      ui.pending = cell;
      return NO_MOVE;
    }
    return cell;
  },
  uiButton(state, id) {
    if (id === 'ui:resetZoom') { resetView(state.ui); return NO_MOVE; }
    if (id === 'ui:confirm') return state.ui.pending >= 0 && state.board[state.ui.pending] === 0 ? state.ui.pending : NO_MOVE;
    return NO_MOVE;
  },
  animDuration: () => 0.25,
  threatAfterMove: s => {
    // After the computer moves, warn when it has just made a four or an open three that has to be answered.
    const last = s.history.last;
    if (!last) return false;
    const { width: w, height: h, exact } = s.rules.config;
    const cell = last.row * w + last.col;
    const board = new Int8Array(s.board); board[cell] = 0;
    const a = analyzeCell(board, w, h, cell, last.player, exact);
    return a.fours > 0 || a.openThrees > 0;
  },
  winHold: 1.6,
  sounds: { place: 'grStone', invalid: 'grInvalid', turn: 'grStone', win: 'grWin', draw: 'grDraw', victory: 'grVictory', threat: 'grThreat' },
  renderer: () => gomokuRenderer,
  zones(): ControlZone[] { return [{ id: 'board', player: 'p1', kind: 'area', rect: { x: 0, y: 0, width: 1, height: 1 }, swipeMinDist: 100000 }]; },
  Controls: GomokuControls,
};
