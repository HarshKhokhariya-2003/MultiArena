import type { BoardGameState } from './BoardGameTypes';
import { hintsAllowed, undoAllowed } from './BoardGameEngine';
import { moveNotation } from './moveNotation';
import type { PlayerNo } from './BoardTypes';

/** Everything the on-screen controls need, as plain values, so it can be compared cheaply and tested without rendering. */
export type BoardControlsView = {
  canUndo: boolean; canRedo: boolean; canHint: boolean; hintBusy: boolean; hintText: string;
  undoRequest: PlayerNo | null; undoAsker: string; undoApprover: string;
  restoring: boolean; moves: number; zoomed: boolean; pending: boolean; over: boolean;
  history: string[]; practice: boolean; notice: string; turn: PlayerNo;
};

export function selectControlsView(s: Readonly<BoardGameState>): BoardControlsView {
  const live = s.restorePrompt === null && s.result === null && !s.matchOver;
  const humanToMove = s.settings.mode === 'local' || s.turn === 1;
  const names = s.settings.names;
  return {
    canUndo: live && undoAllowed(s.settings) && s.history.length > 0 && s.undoRequest === null,
    canRedo: live && s.settings.practice && s.history.canRedo,
    canHint: live && hintsAllowed(s.settings) && humanToMove && !(s.hint && s.hint.revision === s.revision),
    hintBusy: s.hint !== null && s.hint.task !== null,
    hintText: s.hint && s.hint.task === null && s.hint.revision === s.revision ? s.hint.text : '',
    undoRequest: s.undoRequest,
    undoAsker: s.undoRequest ? names[s.undoRequest - 1] : '',
    undoApprover: s.undoRequest ? names[s.undoRequest === 1 ? 1 : 0] : '',
    restoring: s.restorePrompt !== null,
    moves: s.history.length,
    zoomed: s.ui.scale > 1.02,
    pending: s.ui.pending >= 0,
    over: s.result !== null,
    history: s.history.moves.map(m => `${m.turn}. ${names[m.player - 1]}: ${moveNotation(s.settings.gameId, m.row, m.col, s.settings.height)}`),
    practice: s.settings.practice,
    notice: s.notice,
    turn: s.turn,
  };
}

export const sameView = (a: BoardControlsView, b: BoardControlsView): boolean =>
  a.canUndo === b.canUndo && a.canRedo === b.canRedo && a.canHint === b.canHint && a.hintBusy === b.hintBusy && a.hintText === b.hintText
  && a.undoRequest === b.undoRequest && a.restoring === b.restoring && a.moves === b.moves && a.zoomed === b.zoomed && a.pending === b.pending
  && a.over === b.over && a.notice === b.notice && a.turn === b.turn;
