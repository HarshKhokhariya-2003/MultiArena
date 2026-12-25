import { createGameScreen } from '../shared/core/createGameScreen';
import { BasketballControls } from './components/BasketballControls';
import { basketballModule } from './BasketballEngine';

/** The component the registry lazy-loads for Basketball Shoot. */
const BasketballGame = createGameScreen({ ...basketballModule, Controls: BasketballControls });
export default BasketballGame;
