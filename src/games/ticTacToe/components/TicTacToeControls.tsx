import { createBoardControls } from '../../shared/turnBased/BoardGameControls';
import type { TutorialStep } from '../../shared/tutorial/TutorialOverlay';
import type { BoardEvent } from '../../shared/turnBased/BoardGameTypes';

export const TTT_TUTORIAL_ID = 'ticTacToe';

export const TTT_STEPS: readonly TutorialStep<BoardEvent>[] = [
  { text: 'Tap an empty square to place your mark.', hint: 'Players take turns. The highlighted name shows whose turn it is.', done: e => e.type === 'moved' },
  { text: 'Block your rival and build your own line.', hint: 'A line can run across, down or diagonally. If your rival has two in a line, block the third square.', done: e => e.type === 'moved' },
  { text: 'First to complete a line wins the round.', hint: 'On the bigger boards you need four in a row. A full board with no line is a draw.', done: e => e.type === 'roundEnd' },
];

export const TicTacToeControls = createBoardControls({ tutorialId: TTT_TUTORIAL_ID, steps: TTT_STEPS });
