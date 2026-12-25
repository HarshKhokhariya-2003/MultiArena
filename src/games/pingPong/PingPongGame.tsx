import { createGameScreen } from '../shared/core/createGameScreen';
import { pingPongModule } from './PingPongEngine';

/** The component the registry lazy-loads for Ping Pong. */
const PingPongGame = createGameScreen(pingPongModule);
export default PingPongGame;
