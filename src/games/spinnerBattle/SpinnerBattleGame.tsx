import { createGameScreen } from '../shared/core/createGameScreen';
import { spinnerBattleModule } from './SpinnerBattleEngine';

/** The component the registry lazy-loads for Spinner Battle. */
const SpinnerBattleGame = createGameScreen(spinnerBattleModule);
export default SpinnerBattleGame;
