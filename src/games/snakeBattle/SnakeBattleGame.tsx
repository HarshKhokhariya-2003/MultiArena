import { createGameScreen } from '../shared/core/createGameScreen';
import { snakeBattleModule } from './SnakeBattleEngine';

/** The component the registry lazy-loads for Snake Battle. */
const SnakeBattleGame = createGameScreen(snakeBattleModule);
export default SnakeBattleGame;
