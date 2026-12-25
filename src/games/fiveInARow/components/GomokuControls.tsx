import { createBoardControls } from '../../shared/turnBased/BoardGameControls';
import type { BoardEvent } from '../../shared/turnBased/BoardGameTypes';
import type { TutorialStep } from '../../shared/tutorial/TutorialOverlay';

export const GOMOKU_TUTORIAL_ID = 'fiveInARow';

export const GOMOKU_STEPS: readonly TutorialStep<BoardEvent>[] = [
  { text: 'Tap a line crossing to place a stone.', hint: 'Stones go on the intersections, not inside the squares. Pinch to zoom for a precise tap and drag to move the board.', done: e => e.type === 'moved' },
  { text: 'Build rows and watch your rival\'s.', hint: 'An open three (three in a row with both ends free) is a threat: block it before it becomes an open four.', done: e => e.type === 'moved' },
  { text: 'Make five in a row to win.', hint: 'Freestyle: five or more wins. Exact Five: exactly five wins and six or more does not.', done: e => e.type === 'roundEnd' },
];

export const GomokuControls = createBoardControls({ tutorialId: GOMOKU_TUTORIAL_ID, steps: GOMOKU_STEPS, zoom: true });
