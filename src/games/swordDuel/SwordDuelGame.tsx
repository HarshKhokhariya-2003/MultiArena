import { createGameScreen } from '../shared/core/createGameScreen';
import { swordDuelModule } from './SwordDuelEngine';

/** The component the registry lazy-loads for Sword Duel. */
const SwordDuelGame = createGameScreen(swordDuelModule);
export default SwordDuelGame;
