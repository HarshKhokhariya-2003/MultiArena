import { createGameScreen } from '../shared/core/createGameScreen';
import { createBoardGameModule } from '../shared/turnBased/BoardGameEngine';
import { gomokuDef } from './GomokuDef';

export const gomokuModule = createBoardGameModule(gomokuDef);

/** The component the registry lazy-loads for Five in a Row. */
const GomokuGame = createGameScreen(gomokuModule);
export default GomokuGame;
