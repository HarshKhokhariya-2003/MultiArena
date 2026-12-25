import { createBoardControls } from '../../shared/turnBased/BoardGameControls';
import type { BoardEvent } from '../../shared/turnBased/BoardGameTypes';
import type { TutorialStep } from '../../shared/tutorial/TutorialOverlay';

export const C4_TUTORIAL_ID = 'connectFour';

export const C4_STEPS: readonly TutorialStep<BoardEvent>[] = [
  { text: 'Tap a column to drop your disc.', hint: 'You can also press and slide to line up a column, then let go to drop. The ring shows where it will land.', done: e => e.type === 'moved' },
  { text: 'Discs fall to the lowest free slot.', hint: 'Stack up to block your rival, or build upwards. A full column cannot be used.', done: e => e.type === 'moved' },
  { text: 'Join four in a row, column or diagonal to win.', hint: 'On the 9 × 7 board you need five. A full board with no line is a draw.', done: e => e.type === 'roundEnd' },
];

export const ConnectFourControls = createBoardControls({ tutorialId: C4_TUTORIAL_ID, steps: C4_STEPS });
