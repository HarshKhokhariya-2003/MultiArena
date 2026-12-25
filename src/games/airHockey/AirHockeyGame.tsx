import { createGameScreen } from '../shared/core/createGameScreen';
import { airHockeyModule } from './AirHockeyEngine';

/** The component the registry lazy-loads for Air Hockey. */
const AirHockeyGame = createGameScreen(airHockeyModule);
export default AirHockeyGame;
