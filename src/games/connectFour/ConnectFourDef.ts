import { BOARD_H, BOARD_W } from '../shared/board/BoardDraw';
import type { ControlZone } from '../shared/input/InputTypes';
import { createGravityRules } from '../shared/turnBased/BoardRulesImpl';
import { NO_MOVE, type BoardGameDef } from '../shared/turnBased/BoardGameTypes';
import { optionIn, resolveCommon, TURN_TIMER_CHOICES } from '../shared/turnBased/resolveSettings';
import { ConnectFourControls } from './components/ConnectFourControls';
import { explainConnectFour, planConnectFour } from './ConnectFourAI';
import { C4_BOARDS, C4_STYLES, C4_THEMES, c4Board, c4Configuration, c4Profile } from './ConnectFourConfig';
import { c4ColumnAt, connectFourRenderer } from './ConnectFourScene';

/** Tap a column, or press, slide to a column and let go. A drag only places the disc if it really travelled; a plain tap is handled by the tap event. */
const DRAG_SLOP = 24;

export const connectFourDef: BoardGameDef = {
  id: 'connectFour',
  logicalSize: { width: BOARD_W, height: BOARD_H },
  resolve(config) {
    const boardId = c4Board(config.options.board).id;
    return resolveCommon({ config, boardId, board: c4Configuration(boardId), themeIds: C4_THEMES.map(t => t.id), styleIds: C4_STYLES.map(s => s.id) });
  },
  validate(o) {
    if (!optionIn(o, 'board', C4_BOARDS.map(b => b.id))) return 'Unknown board.';
    if (!optionIn(o, 'turnTimer', TURN_TIMER_CHOICES)) return 'Unknown turn timer.';
    return null;
  },
  createRules: s => createGravityRules(c4Configuration(s.boardId)),
  profile: (s, level) => c4Profile(s.boardId, level),
  plan: a => planConnectFour(a),
  explain: a => explainConnectFour(a.rules, a.board, a.player, a.move, a.search),
  pointer(state, input, _ctx, canMove) {
    const ui = state.ui; const { width: w, height: h } = state.settings;
    if (input.type === 'drag') {
      if (input.cancelled) { ui.previewCol = -1; ui.touches.length = 0; return NO_MOVE; }
      if (input.phase === 'start') {
        ui.touches = [{ id: input.id ?? 0, x: input.x, y: input.y, sx: input.x, sy: input.y, t0: 0 }];
        ui.previewCol = canMove ? c4ColumnAt(w, h, input.x, input.y) : -1;
        return NO_MOVE;
      }
      if (input.phase === 'move') {
        const t = ui.touches[0];
        if (t) { t.x = input.x; t.y = input.y; }
        ui.previewCol = canMove ? c4ColumnAt(w, h, input.x, input.y) : -1;
        return NO_MOVE;
      }
      const t = ui.touches[0];
      ui.touches.length = 0;
      const col = c4ColumnAt(w, h, input.x, input.y);
      ui.previewCol = -1;
      if (!t || !canMove || col < 0) return NO_MOVE;
      return Math.hypot(input.x - t.sx, input.y - t.sy) > DRAG_SLOP ? col : NO_MOVE;
    }
    if (!canMove) return NO_MOVE;
    const col = c4ColumnAt(w, h, input.x, input.y);
    return col < 0 ? NO_MOVE : col;
  },
  animDuration: (_s, row) => 0.3 + row * 0.055,
  winHold: 1.6,
  sounds: { place: 'cfSelect', drop: 'cfDrop', land: 'cfLand', invalid: 'cfInvalid', turn: 'cfSelect', win: 'cfWin', draw: 'ttDraw', victory: 'cfVictory', select: 'cfSelect' },
  renderer: () => connectFourRenderer,
  zones(): ControlZone[] { return [{ id: 'board', player: 'p1', kind: 'area', rect: { x: 0, y: 0, width: 1, height: 1 }, swipeMinDist: 100000 }]; },
  Controls: ConnectFourControls,
};
