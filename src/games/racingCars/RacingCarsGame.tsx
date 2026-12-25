import { createGameScreen } from '../shared/core/createGameScreen';
import { RacingControls } from './components/RacingControls';
import { racingCarsModule } from './RacingCarsEngine';

/** The component the registry lazy-loads for Racing Cars. */
const RacingCarsGame = createGameScreen({ ...racingCarsModule, Controls: RacingControls });
export default RacingCarsGame;
