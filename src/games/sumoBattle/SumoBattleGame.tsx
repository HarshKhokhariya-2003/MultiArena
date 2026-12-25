import { createGameScreen } from '../shared/core/createGameScreen';
import { sumoBattleModule } from './SumoBattleEngine';

/** The component the registry lazy-loads for Sumo Battle. */
const SumoBattleGame = createGameScreen(sumoBattleModule);
export default SumoBattleGame;
