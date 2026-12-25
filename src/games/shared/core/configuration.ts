import { colorValue } from '../../../constants/players';
import type { PlayerConfig } from '../../../utils/playerConfig';
import type { GameScreenProps, MatchOptions } from '../../registry/gameTypes';
import type { GameConfiguration, GamePlayer } from './GameTypes';

export const AI_PLAYER_NAME = 'Computer';

/** Strategy games start almost at once and show each round's result briefly. */
const BOARD_GAME_IDS: readonly string[] = ['ticTacToe', 'connectFour', 'fiveInARow'];

const toPlayer = (id: 'p1' | 'p2', p: PlayerConfig, isAI: boolean): GamePlayer => ({
  id, name: isAI ? AI_PLAYER_NAME : p.name, avatar: isAI ? 'robot' : p.avatar, colorId: p.color, color: colorValue(p.color), isAI,
});

const numberOption = (options: MatchOptions, key: string): number | undefined => {
  const v = options[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
};

/** Build the engine configuration from what the Phase 2 setup flow hands a game component. */
export function buildConfiguration(props: Pick<GameScreenProps, 'gameId' | 'mode' | 'difficulty' | 'options' | 'player1' | 'player2'>, seed: number = Date.now() >>> 0): GameConfiguration {
  const bestOf = numberOption(props.options, 'bestOf') ?? numberOption(props.options, 'rounds') ?? 1;
  return {
    gameId: props.gameId,
    mode: props.mode,
    difficulty: props.difficulty,
    options: props.options,
    players: [toPlayer('p1', props.player1, false), toPlayer('p2', props.player2, props.mode === 'ai')],
    format: { bestOf: bestOf % 2 === 1 && bestOf >= 1 ? bestOf : 1, suddenDeath: false },
    seed,
    ...(BOARD_GAME_IDS.includes(props.gameId) ? { countdownSec: 1, roundOverSec: 2.4 } : {}),
    timeLimitSec: ((): number | undefined => { const t = numberOption(props.options, 'timeLimit'); return t !== undefined && t > 0 ? t : undefined; })(),
  };
}
