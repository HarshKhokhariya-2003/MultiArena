import { createGameScreen } from '../shared/core/createGameScreen';
import { createBoardGameModule } from '../shared/turnBased/BoardGameEngine';
import { connectFourDef } from './ConnectFourDef';

export const connectFourModule = createBoardGameModule(connectFourDef);

/** The component the registry lazy-loads for Connect Four. */
const ConnectFourGame = createGameScreen(connectFourModule);
export default ConnectFourGame;
