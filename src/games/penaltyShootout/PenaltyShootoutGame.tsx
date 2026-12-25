import { createGameScreen } from '../shared/core/createGameScreen';
import { PenaltyControls } from './components/PenaltyControls';
import { penaltyShootoutModule } from './PenaltyShootoutEngine';

/** The component the registry lazy-loads for Penalty Shootout. */
const PenaltyShootoutGame = createGameScreen({ ...penaltyShootoutModule, Controls: PenaltyControls });
export default PenaltyShootoutGame;
