import { createGameScreen } from '../shared/core/createGameScreen';
import { createBoardGameModule } from '../shared/turnBased/BoardGameEngine';
import { ticTacToeDef } from './TicTacToeDef';

export const ticTacToeModule = createBoardGameModule(ticTacToeDef);

/** The component the registry lazy-loads for Tic Tac Toe. */
const TicTacToeGame = createGameScreen(ticTacToeModule);
export default TicTacToeGame;
