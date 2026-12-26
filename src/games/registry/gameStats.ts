import type { GameId } from './gameTypes';

export type StatFormat = 'ms' | 'perSec' | 'int' | 'speed' | 'percent' | 'time' | 'kmh' | 'place' | 'seconds' | 'direction' | 'count';
export type StatDefinition = { key: string; label: string; format: StatFormat };

/**
 * Statistics each game reports at the end of a match (GameModule.getStats), with how to label them.
 * Definitions (so they are recorded consistently and never double counted):
 *  - rallies: completed points (a serve that ended with a goal), counted once when the point ends.
 *  - longestRally: the most paddle hits between one serve and the point that ended it.
 *  - returns[p1|p2]: paddle hits by that player (the serve itself is not a hit).
 *  - maxSpeed: fastest ball/puck speed in logical units per second.
 *  - goals[p1|p2]: valid goals scored; shots: striker hits that sent the puck toward the opponent's goal;
 *  - saves: striker hits on a puck that was travelling toward that player's own goal.
 *  - Spinner Battle: collisions (contacts above the minimum hit speed, once per cooldown); p1/p2Boosts (boosts that landed a
 *    hit, once per boost); ringOuts[p] (rounds that player won by ring-out); energy (spin energy left at the last round's end).
 *  - Sumo Battle: charges (charges that hit, once each); guards (hits absorbed by a raised guard); ringOuts as above;
 *    stamina (total stamina spent over the match).
 *  - Sword Duel: hits (swings that landed, once per swing), blocks, dodges (attacks avoided, once per swing),
 *    damage (health actually removed), health (health left at the end of the last round).
 *  - Snake Battle: food (fruit eaten), maxLength (longest body in segments, any round), powerUps (collected), boost (seconds boosting),
 *    survival (seconds alive, summed over rounds). Final score is the session score.
 */
const BOARD_COMMON: readonly StatDefinition[] = [
  { key: 'roundsWon', label: 'Rounds won', format: 'int' },
  { key: 'roundsLost', label: 'Rounds lost', format: 'int' },
  { key: 'roundsDrawn', label: 'Rounds drawn', format: 'int' },
  { key: 'totalMoves', label: 'Total moves', format: 'int' },
  { key: 'avgMoveTime', label: 'Average time per move', format: 'seconds' },
  { key: 'winLength', label: 'Winning sequence length', format: 'count' },
  { key: 'winDirection', label: 'Winning direction', format: 'direction' },
  { key: 'hintsUsed', label: 'Hints used', format: 'int' },
  { key: 'undoCount', label: 'Undos used', format: 'int' },
  { key: 'timeouts', label: 'Turns lost on time', format: 'int' },
];

/**
 * Strategy games (Tic Tac Toe, Connect Four, Five in a Row): roundsWon / roundsLost are from player one's point of view, draws are
 * counted separately and never as wins. avgMoveTime is seconds of thinking per move (both players). winLength / winDirection describe
 * the longest winning sequence of the match (0 = nobody won a round). fastestWin is the fewest total moves in a round player one won;
 * longestRound is the most moves in any round. Both are 0 when not applicable.
 */
export const GAME_STATS: Partial<Record<GameId, readonly StatDefinition[]>> = {
  ticTacToe: BOARD_COMMON,
  pool: [
    { key: 'ballsPocketed', label: 'Balls pocketed', format: 'int' },
    { key: 'shots', label: 'Shots taken', format: 'int' },
    { key: 'accuracy', label: 'Shot accuracy', format: 'percent' },
    { key: 'fouls', label: 'Fouls', format: 'int' },
    { key: 'scratches', label: 'Scratches', format: 'int' },
    { key: 'breakShots', label: 'Successful breaks', format: 'int' },
    { key: 'longestStreak', label: 'Longest pocketing streak', format: 'count' },
  ],
  miniGolf: [
    { key: 'strokes', label: 'Strokes', format: 'int' },
    { key: 'holesCompleted', label: 'Holes completed', format: 'int' },
    { key: 'holesInOne', label: 'Holes in one', format: 'int' },
    { key: 'eagles', label: 'Eagles or better', format: 'int' },
    { key: 'birdies', label: 'Birdies', format: 'int' },
    { key: 'pars', label: 'Pars', format: 'int' },
    { key: 'penalties', label: 'Penalty strokes', format: 'int' },
  ],
  checkers: [
    { key: 'totalMoves', label: 'Total moves (plies)', format: 'int' },
    { key: 'captures', label: 'Pieces captured', format: 'int' },
    { key: 'kings', label: 'Kings crowned', format: 'int' },
    { key: 'multiCaptures', label: 'Multi-capture turns', format: 'int' },
    { key: 'longestSequence', label: 'Longest capture sequence', format: 'count' },
    { key: 'avgMoveTime', label: 'Average time per move', format: 'seconds' },
    { key: 'boardSize', label: 'Board size', format: 'count' },
    { key: 'hintsUsed', label: 'Hints used', format: 'int' },
    { key: 'undoCount', label: 'Undos used', format: 'int' },
  ],
  memoryMatch: [
    { key: 'pairs', label: 'Pairs found', format: 'int' },
    { key: 'attempts', label: 'Attempts', format: 'int' },
    { key: 'accuracy', label: 'Match accuracy', format: 'percent' },
    { key: 'longestStreak', label: 'Longest matching streak', format: 'count' },
    { key: 'timeSec', label: 'Completion time', format: 'seconds' },
  ],
  rockPaperScissors: [
    { key: 'roundWins', label: 'Rounds won', format: 'int' },
    { key: 'roundLosses', label: 'Rounds lost', format: 'int' },
    { key: 'draws', label: 'Draws', format: 'int' },
    { key: 'longestStreak', label: 'Longest winning streak', format: 'count' },
    { key: 'rock', label: 'Rock chosen', format: 'int' },
    { key: 'paper', label: 'Paper chosen', format: 'int' },
    { key: 'scissors', label: 'Scissors chosen', format: 'int' },
    { key: 'lizard', label: 'Lizard chosen', format: 'int' },
    { key: 'spock', label: 'Spock chosen', format: 'int' },
  ],
  quickTap: [
    { key: 'bestReaction', label: 'Best valid reaction', format: 'ms' },
    { key: 'avgReaction', label: 'Average valid reaction', format: 'ms' },
    { key: 'medianReaction', label: 'Median reaction', format: 'ms' },
    { key: 'falseStarts', label: 'False starts', format: 'int' },
    { key: 'tapsPerSecond', label: 'Taps per second', format: 'perSec' },
    { key: 'targetAccuracy', label: 'Target accuracy', format: 'percent' },
    { key: 'highestCombo', label: 'Highest combo', format: 'count' },
  ],
  chess: [
    { key: 'totalMoves', label: 'Total moves (plies)', format: 'int' },
    { key: 'captures', label: 'Pieces captured', format: 'int' },
    { key: 'promotions', label: 'Promotions', format: 'int' },
    { key: 'castles', label: 'Castlings', format: 'int' },
    { key: 'checkmates', label: 'Games ended by checkmate', format: 'int' },
    { key: 'avgMoveTime', label: 'Average time per move', format: 'seconds' },
    { key: 'hintsUsed', label: 'Hints used', format: 'int' },
    { key: 'undoCount', label: 'Undos used', format: 'int' },
    { key: 'timeouts', label: 'Games ended on time', format: 'int' },
  ],
  connectFour: [...BOARD_COMMON, { key: 'fastestWin', label: 'Fastest victory (moves)', format: 'count' }],
  fiveInARow: [...BOARD_COMMON, { key: 'longestRound', label: 'Longest game (moves)', format: 'count' }],
  pingPong: [
    { key: 'rallies', label: 'Total rallies', format: 'int' },
    { key: 'longestRally', label: 'Longest rally', format: 'int' },
    { key: 'p1Returns', label: 'Player 1 returns', format: 'int' },
    { key: 'p2Returns', label: 'Player 2 returns', format: 'int' },
    { key: 'maxSpeed', label: 'Top ball speed', format: 'speed' },
  ],
  spinnerBattle: [
    { key: 'collisions', label: 'Total collisions', format: 'int' },
    { key: 'p1Boosts', label: 'Player 1 successful boosts', format: 'int' },
    { key: 'p2Boosts', label: 'Player 2 successful boosts', format: 'int' },
    { key: 'p1RingOuts', label: 'Player 1 ring-outs', format: 'int' },
    { key: 'p2RingOuts', label: 'Player 2 ring-outs', format: 'int' },
    { key: 'p1Energy', label: 'Player 1 remaining spin', format: 'int' },
    { key: 'p2Energy', label: 'Player 2 remaining spin', format: 'int' },
  ],
  sumoBattle: [
    { key: 'p1Charges', label: 'Player 1 successful charges', format: 'int' },
    { key: 'p2Charges', label: 'Player 2 successful charges', format: 'int' },
    { key: 'p1Guards', label: 'Player 1 successful guards', format: 'int' },
    { key: 'p2Guards', label: 'Player 2 successful guards', format: 'int' },
    { key: 'p1RingOuts', label: 'Player 1 ring-outs', format: 'int' },
    { key: 'p2RingOuts', label: 'Player 2 ring-outs', format: 'int' },
    { key: 'p1Stamina', label: 'Player 1 stamina used', format: 'int' },
    { key: 'p2Stamina', label: 'Player 2 stamina used', format: 'int' },
  ],
  swordDuel: [
    { key: 'p1Hits', label: 'Player 1 successful attacks', format: 'int' },
    { key: 'p2Hits', label: 'Player 2 successful attacks', format: 'int' },
    { key: 'p1Blocks', label: 'Player 1 successful blocks', format: 'int' },
    { key: 'p2Blocks', label: 'Player 2 successful blocks', format: 'int' },
    { key: 'p1Dodges', label: 'Player 1 successful dodges', format: 'int' },
    { key: 'p2Dodges', label: 'Player 2 successful dodges', format: 'int' },
    { key: 'p1Damage', label: 'Player 1 damage dealt', format: 'int' },
    { key: 'p2Damage', label: 'Player 2 damage dealt', format: 'int' },
    { key: 'p1Health', label: 'Player 1 remaining health', format: 'int' },
    { key: 'p2Health', label: 'Player 2 remaining health', format: 'int' },
  ],
  snakeBattle: [
    { key: 'p1Food', label: 'Player 1 food eaten', format: 'int' },
    { key: 'p2Food', label: 'Player 2 food eaten', format: 'int' },
    { key: 'p1MaxLength', label: 'Player 1 longest snake', format: 'int' },
    { key: 'p2MaxLength', label: 'Player 2 longest snake', format: 'int' },
    { key: 'p1PowerUps', label: 'Player 1 power-ups', format: 'int' },
    { key: 'p2PowerUps', label: 'Player 2 power-ups', format: 'int' },
    { key: 'p1Boost', label: 'Player 1 boost seconds', format: 'int' },
    { key: 'p2Boost', label: 'Player 2 boost seconds', format: 'int' },
    { key: 'p1Survival', label: 'Player 1 survival seconds', format: 'int' },
    { key: 'p2Survival', label: 'Player 2 survival seconds', format: 'int' },
  ],
  penaltyShootout: [
    { key: 'p1Goals', label: 'Player 1 goals', format: 'int' },
    { key: 'p2Goals', label: 'Player 2 goals', format: 'int' },
    { key: 'p1Shots', label: 'Player 1 kicks', format: 'int' },
    { key: 'p2Shots', label: 'Player 2 kicks', format: 'int' },
    { key: 'p1Accuracy', label: 'Player 1 accuracy', format: 'percent' },
    { key: 'p2Accuracy', label: 'Player 2 accuracy', format: 'percent' },
    { key: 'p1Misses', label: 'Player 1 misses', format: 'int' },
    { key: 'p2Misses', label: 'Player 2 misses', format: 'int' },
    { key: 'p1Saves', label: 'Player 1 saves', format: 'int' },
    { key: 'p2Saves', label: 'Player 2 saves', format: 'int' },
    { key: 'p1SavePct', label: 'Player 1 save rate', format: 'percent' },
    { key: 'p2SavePct', label: 'Player 2 save rate', format: 'percent' },
    { key: 'p1PostHits', label: 'Player 1 post and bar hits', format: 'int' },
    { key: 'p2PostHits', label: 'Player 2 post and bar hits', format: 'int' },
    { key: 'p1Curved', label: 'Player 1 curved shots', format: 'int' },
    { key: 'p2Curved', label: 'Player 2 curved shots', format: 'int' },
    { key: 'p1Streak', label: 'Player 1 longest scoring streak', format: 'int' },
    { key: 'p2Streak', label: 'Player 2 longest scoring streak', format: 'int' },
    { key: 'duration', label: 'Playing time', format: 'time' },
  ],
  basketball: [
    { key: 'p1Points', label: 'Player 1 score', format: 'int' },
    { key: 'p2Points', label: 'Player 2 score', format: 'int' },
    { key: 'p1Shots', label: 'Player 1 shots', format: 'int' },
    { key: 'p2Shots', label: 'Player 2 shots', format: 'int' },
    { key: 'p1Baskets', label: 'Player 1 baskets', format: 'int' },
    { key: 'p2Baskets', label: 'Player 2 baskets', format: 'int' },
    { key: 'p1Misses', label: 'Player 1 misses', format: 'int' },
    { key: 'p2Misses', label: 'Player 2 misses', format: 'int' },
    { key: 'p1Accuracy', label: 'Player 1 accuracy', format: 'percent' },
    { key: 'p2Accuracy', label: 'Player 2 accuracy', format: 'percent' },
    { key: 'p1Clean', label: 'Player 1 clean shots (swish)', format: 'int' },
    { key: 'p2Clean', label: 'Player 2 clean shots (swish)', format: 'int' },
    { key: 'p1Bank', label: 'Player 1 bank shots', format: 'int' },
    { key: 'p2Bank', label: 'Player 2 bank shots', format: 'int' },
    { key: 'p1Three', label: 'Player 1 three-pointers', format: 'int' },
    { key: 'p2Three', label: 'Player 2 three-pointers', format: 'int' },
    { key: 'p1BestCombo', label: 'Player 1 best combo', format: 'int' },
    { key: 'p2BestCombo', label: 'Player 2 best combo', format: 'int' },
    { key: 'p1Streak', label: 'Player 1 longest streak', format: 'int' },
    { key: 'p2Streak', label: 'Player 2 longest streak', format: 'int' },
    { key: 'duration', label: 'Playing time', format: 'time' },
  ],
  racingCars: [
    { key: 'p1Position', label: 'Player 1 final position', format: 'place' },
    { key: 'p2Position', label: 'Player 2 final position', format: 'place' },
    { key: 'p1Time', label: 'Player 1 race time', format: 'time' },
    { key: 'p2Time', label: 'Player 2 race time', format: 'time' },
    { key: 'p1BestLap', label: 'Player 1 best lap', format: 'time' },
    { key: 'p2BestLap', label: 'Player 2 best lap', format: 'time' },
    { key: 'p1AvgSpeed', label: 'Player 1 average speed', format: 'kmh' },
    { key: 'p2AvgSpeed', label: 'Player 2 average speed', format: 'kmh' },
    { key: 'p1MaxSpeed', label: 'Player 1 top speed', format: 'kmh' },
    { key: 'p2MaxSpeed', label: 'Player 2 top speed', format: 'kmh' },
    { key: 'p1Laps', label: 'Player 1 laps completed', format: 'int' },
    { key: 'p2Laps', label: 'Player 2 laps completed', format: 'int' },
    { key: 'p1Nitro', label: 'Player 1 nitro seconds', format: 'int' },
    { key: 'p2Nitro', label: 'Player 2 nitro seconds', format: 'int' },
    { key: 'p1Collisions', label: 'Player 1 collisions', format: 'int' },
    { key: 'p2Collisions', label: 'Player 2 collisions', format: 'int' },
    { key: 'p1Record', label: 'Player 1 new personal record (1 = yes)', format: 'int' },
    { key: 'p2Record', label: 'Player 2 new personal record (1 = yes)', format: 'int' },
  ],
  airHockey: [
    { key: 'p1Goals', label: 'Player 1 goals', format: 'int' },
    { key: 'p2Goals', label: 'Player 2 goals', format: 'int' },
    { key: 'p1Shots', label: 'Player 1 shots', format: 'int' },
    { key: 'p2Shots', label: 'Player 2 shots', format: 'int' },
    { key: 'p1Saves', label: 'Player 1 saves', format: 'int' },
    { key: 'p2Saves', label: 'Player 2 saves', format: 'int' },
    { key: 'maxSpeed', label: 'Top puck speed', format: 'speed' },
  ],
};

export function formatStat(value: number, format: StatFormat): string {
  if (!Number.isFinite(value)) return '–';
  switch (format) {
    case 'ms': return value > 0 ? `${Math.round(value)} ms` : '–';
    case 'perSec': return value > 0 ? `${value.toFixed(1)}/s` : '–';
    case 'speed': return `${Math.round(value)} u/s`;
    case 'percent': return `${Math.round(value * 100)}%`;
    case 'kmh': return `${Math.round(value)} km/h`;
    case 'place': return value >= 1 ? (['1st', '2nd', '3rd'][Math.round(value) - 1] ?? `${Math.round(value)}th`) : '–';
    case 'time': return value > 0 ? `${Math.floor(value / 60)}:${(value % 60).toFixed(2).padStart(5, '0')}` : '–';
    case 'seconds': return value > 0 ? `${value.toFixed(1)} s` : '–';
    case 'direction': return ['–', 'Horizontal', 'Vertical', 'Diagonal ↘', 'Diagonal ↙'][Math.round(value)] ?? '–';
    case 'count': return value > 0 ? String(Math.round(value)) : '–';
    default: return String(Math.round(value));
  }
}
