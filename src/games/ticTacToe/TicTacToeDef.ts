import type { ControlZone } from '../shared/input/InputTypes';
import { createFreePlacementRules } from '../shared/turnBased/BoardRulesImpl';
import { INVALID_TAP, NO_MOVE, type BoardGameDef } from '../shared/turnBased/BoardGameTypes';
import { optionIn, resolveCommon, TURN_TIMER_CHOICES } from '../shared/turnBased/resolveSettings';
import { TicTacToeControls } from './components/TicTacToeControls';
import { explainTicTacToe, planTicTacToe } from './TicTacToeAI';
import { TTT_BOARDS, TTT_STYLES, TTT_THEMES, tttBoard, tttConfiguration, tttProfile } from './TicTacToeConfig';
import { tttCellAt, tttRenderer } from './TicTacToeScene';
import { BOARD_H, BOARD_W } from '../shared/board/BoardDraw';

export const ticTacToeDef: BoardGameDef = {
  id: 'ticTacToe',
  logicalSize: { width: BOARD_W, height: BOARD_H },
  resolve(config) {
    const boardId = tttBoard(config.options.board).id;
    return resolveCommon({ config, boardId, board: tttConfiguration(boardId), themeIds: TTT_THEMES.map(t => t.id), styleIds: TTT_STYLES.map(s => s.id) });
  },
  validate(o) {
    if (!optionIn(o, 'board', TTT_BOARDS.map(b => b.id))) return 'Unknown board.';
    if (!optionIn(o, 'turnTimer', TURN_TIMER_CHOICES)) return 'Unknown turn timer.';
    return null;
  },
  createRules: s => createFreePlacementRules(tttConfiguration(s.boardId)),
  profile: (s, level) => tttProfile(s.boardId, level),
  plan: a => planTicTacToe(a),
  explain: a => explainTicTacToe(a.rules, a.board, a.player, a.move, a.search),
  pointer(state, input, _ctx, canMove) {
    if (input.type !== 'tap' || !canMove) return NO_MOVE;
    const cell = tttCellAt(state.settings.width, input.x, input.y);
    return cell < 0 ? NO_MOVE : cell === INVALID_TAP ? NO_MOVE : cell;
  },
  animDuration: () => 0.32,
  winHold: 1.4,
  sounds: { place: 'ttPlace', invalid: 'ttInvalid', turn: 'ttTurn', win: 'ttWin', draw: 'ttDraw', victory: 'ttVictory' },
  renderer: () => tttRenderer,
  zones(): ControlZone[] { return [{ id: 'board', player: 'p1', kind: 'tap', rect: { x: 0, y: 0, width: 1, height: 1 } }]; },
  Controls: TicTacToeControls,
};
