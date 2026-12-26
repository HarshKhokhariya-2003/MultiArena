import type { GameRoster } from '../shared/characters/Roster';
import { CAR_ROSTER } from '../racingCars/RacingCarsRoster';
import { BASKETBALL_ROSTER } from '../basketballShoot/BasketballRoster';
import { PENALTY_ROSTER } from '../penaltyShootout/PenaltyShootoutRoster';
import { KEEPERS } from '../penaltyShootout/goalkeeper/GoalkeeperCharacters';
import { SNAKE_ROSTER } from '../snakeBattle/SnakeBattleRoster';
import { SPINNER_ROSTER } from '../spinnerBattle/SpinnerBattleRoster';
import { SUMO_ROSTER } from '../sumoBattle/SumoBattleRoster';
import { SWORD_ROSTER } from '../swordDuel/SwordDuelRoster';
import { C4_ROSTER, GOMOKU_ROSTER, TTT_ROSTER } from '../shared/board/boardRosters';
import type {
  Difficulty, GameCategory, GameComponentLoader, GameDefinition, GameId, GameMode, GameOrientation, GameTiming, MatchOption,
} from './gameTypes';

const ALL_DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];
const BOTH_MODES: readonly GameMode[] = ['ai', 'local'];

const choice = (...values: number[]) => values.map(v => ({ value: v, label: String(v) }));

const pointsToWin = (def: number, ...vals: number[]): MatchOption => ({
  key: 'pointsToWin', label: 'Points to win', defaultValue: def, choices: choice(...vals),
});
const timeLimit = (def: number, ...vals: number[]): MatchOption => ({
  key: 'seconds', label: 'Match time', defaultValue: def, choices: vals.map(v => ({ value: v, label: `${v}s` })),
});
const boardSize = (def: number, ...vals: number[]): MatchOption => ({
  key: 'boardSize', label: 'Board size', defaultValue: def, choices: vals.map(v => ({ value: v, label: `${v}×${v}` })),
});

const strChoices = (...pairs: Array<[string, string]>) => pairs.map(([value, label]) => ({ value, label }));

const winByTwo = (): MatchOption => ({ key: 'winByTwo', label: 'Win by two', defaultValue: 'off', choices: strChoices(['off', 'Off'], ['on', 'On']) });
const rounds = (): MatchOption => ({
  key: 'bestOf', label: 'Rounds', defaultValue: 1,
  choices: [{ value: 1, label: 'Single' }, { value: 3, label: 'Best of 3' }, { value: 5, label: 'Best of 5' }],
});
const sensitivityOption = (): MatchOption => ({ key: 'sensitivity', label: 'Control sensitivity', defaultValue: 'normal', choices: strChoices(['low', 'Low'], ['normal', 'Normal'], ['high', 'High']) });
const controlOption = (): MatchOption => ({ key: 'control', label: 'Touch control', defaultValue: 'relative', choices: strChoices(['relative', 'Drag'], ['direct', 'Follow finger']) });
const themeOption = (def: string, ...pairs: Array<[string, string]>): MatchOption => ({ key: 'theme', label: 'Arena theme', defaultValue: def, choices: strChoices(...pairs) });
const goalsToWin = (def: number, ...vals: number[]): MatchOption => ({ key: 'pointsToWin', label: 'Goals to win', defaultValue: def, choices: choice(...vals) });
const matchTime = (): MatchOption => ({
  key: 'timeLimit', label: 'Match time', defaultValue: 0,
  choices: [{ value: 0, label: 'No limit' }, { value: 60, label: '1 min' }, { value: 90, label: '1:30' }, { value: 120, label: '2 min' }],
});

/** Character and arena choices for games with a selection step; the picker reads the same roster. */
const rosterOptions = (roster: GameRoster, character: string, arena: string): MatchOption[] => {
  const chars = roster.characters.map(c => ({ value: c.id, label: c.name }));
  return [
    { key: 'p1Character', label: `Player 1 ${roster.noun.toLowerCase()}`, defaultValue: character, choices: chars },
    { key: 'p2Character', label: `Player 2 ${roster.noun.toLowerCase()}`, defaultValue: character, choices: chars },
    { key: 'arena', label: 'Arena', defaultValue: arena, choices: roster.arenas.map(a => ({ value: a.id, label: a.name })) },
  ];
};
const timeOption = (def: number, ...vals: number[]): MatchOption => ({ key: 'timeLimit', label: 'Round time', defaultValue: def, choices: vals.map(v => ({ value: v, label: `${v}s` })) });
const roundsOption = (def: number, ...vals: number[]): MatchOption => ({
  key: 'bestOf', label: 'Match length', defaultValue: def,
  choices: vals.map(v => ({ value: v, label: v === 1 ? 'Single round' : `Best of ${v}` })),
});


const onOff = (key: string, label: string, def: 'on' | 'off'): MatchOption => ({ key, label, defaultValue: def, choices: strChoices(['off', 'Off'], ['on', 'On']) });
const matchLength = (def: number, ...vals: number[]): MatchOption => ({ key: 'bestOf', label: 'Match length', defaultValue: def, choices: vals.map(v => ({ value: v, label: v === 1 ? 'Single round' : `Best of ${v}` })) });
/** Settings every strategy game offers: how long a match is, the turn clock, practice and assists, and the look. */
const strategyOptions = (roster: GameRoster, length: MatchOption, extra: MatchOption[] = []): MatchOption[] => [
  length,
  { key: 'turnTimer', label: 'Turn timer', defaultValue: 0, choices: [{ value: 0, label: 'None' }, { value: 10, label: '10s' }, { value: 20, label: '20s' }, { value: 30, label: '30s' }, { value: 60, label: '60s' }] },
  onOff('practice', 'Practice mode (no timer, undo and hints on)', 'off'),
  onOff('undo', 'Allow undo', 'off'),
  onOff('hints', 'Allow hints', 'off'),
  ...extra,
  { key: 'p1Character', label: roster.noun, defaultValue: roster.characters[0].id, choices: roster.characters.map(c => ({ value: c.id, label: c.name })) },
  { key: 'arena', label: 'Theme', defaultValue: roster.arenas[0].id, choices: roster.arenas.map(a => ({ value: a.id, label: a.name })) },
];

type Spec = {
  id: GameId; title: string; category: GameCategory; accent: string; bg: readonly [string, string];
  short: string; how: readonly string[]; rules: readonly string[]; win: string;
  min: number; max: number; timing: GameTiming; orientation?: GameOrientation;
  options: readonly MatchOption[];
  roster?: GameRoster;
  /** Present only when a finished gameplay engine exists. Sets the game to `available`. */
  load?: GameComponentLoader;
};

const SPECS: readonly Spec[] = [
  { id: 'pingPong', title: 'Ping Pong', category: 'sports', accent: '#FFFFFF', bg: ['#FFB52A', '#FFA51A'],
    short: 'Fast table tennis. Rally until your rival misses.',
    how: ['Drag your finger left and right to slide your paddle along your end of the table.', 'Hit the ball back before it passes you. Where it lands on the paddle sets the angle.', 'Every return makes the ball faster, so keep the rally going.'],
    rules: ['The ball bounces off both side walls.', 'You score when the ball passes your opponent\'s end line.', 'Hit the ball with a moving paddle to put spin on it.', 'With Win by two on, a match at the target score continues until someone leads by two.'],
    win: 'First player to reach the target score wins the round. Win the majority of rounds to win the match.', min: 2, max: 2, timing: 'real-time', orientation: 'portrait',
    options: [pointsToWin(7, 5, 7, 11), winByTwo(), rounds(), themeOption('classic', ['classic', 'Classic Green'], ['neon', 'Neon Arcade'], ['wooden', 'Wooden Classic'], ['ice', 'Ice Arena']), sensitivityOption(), controlOption()],
    load: () => import('../pingPong/PingPongGame') },
  { id: 'airHockey', title: 'Air Hockey', category: 'sports', accent: '#FFC93C', bg: ['#22C1A5', '#1AB197'],
    short: 'Slide the puck into the opposite goal.',
    how: ['Drag your finger to move your striker anywhere on your half of the table.', 'Hit the puck toward your opponent\'s goal: faster swipes make harder shots.', 'Block the puck with your striker to defend your own goal.'],
    rules: ['Strikers stay on their own half and cannot enter the goal mouths.', 'The puck slows down gradually and bounces off the walls and posts.', 'A goal counts only when the puck crosses the goal line through the opening.', 'In a timed match the leader wins; if level, one 30-second sudden-death overtime decides it, and a goalless overtime is a draw.'],
    win: 'First player to reach the goal target wins the round, or the leader when time runs out. Win the majority of rounds to win the match.', min: 2, max: 2, timing: 'real-time', orientation: 'portrait',
    options: [goalsToWin(7, 3, 5, 7, 10), matchTime(), rounds(), themeOption('classic', ['classic', 'Professional Classic'], ['neon', 'Neon Cyber'], ['galaxy', 'Galaxy Arena'], ['championship', 'Championship Arena']), sensitivityOption(), controlOption()],
    load: () => import('../airHockey/AirHockeyGame') },
  { id: 'spinnerBattle', title: 'Spinner Battle', category: 'action', accent: '#FFC93C', bg: ['#8B3DB5', '#7B2FA0'],
    short: 'Crash spinning tops and knock your rival out of the arena.',
    how: ['Drag your joystick to steer your spinner. Faster spinners hit harder.', 'Tap Boost for a burst of speed. It costs spin energy and needs time to recharge.', 'Ram your rival toward the edge, but watch your own spin energy and the rim.'],
    rules: ['A spinner whose centre leaves the platform is out.', 'Every collision and every second costs spin energy. At zero energy a spinner stops and loses.', 'When time runs out, the spinner with more energy wins. If level, the platform shrinks in sudden death.', 'If both spinners go out at the same moment, the round is replayed (ring-outs) or drawn (spin-outs).'],
    win: 'Win the majority of rounds.', min: 2, max: 2, timing: 'real-time', orientation: 'portrait', roster: SPINNER_ROSTER,
    options: [...rosterOptions(SPINNER_ROSTER, 'balance', 'classic'), roundsOption(3, 1, 3, 5, 7), timeOption(60, 30, 60, 90), sensitivityOption()],
    load: () => import('../spinnerBattle/SpinnerBattleGame') },
  { id: 'pool', title: 'Pool Billiards', category: 'sports', accent: '#FFC93C', bg: ['#14A0D8', '#1291C6'],
    short: 'Real billiards physics: 8-ball or 9-ball, spin, banks and a smart rival.',
    how: ['Drag anywhere on the table to aim the cue. The guide line comes from the real physics. Use the arrows for tiny angle changes.', 'Set where the cue strikes the ball with the spin dial: up for follow, down for draw, sideways for english.', 'Put your finger on the power bar and drag right to pull the cue back, then let go to shoot. Drag back to the start to cancel.', 'After a foul the other player gets the cue ball in hand: drag it to a free spot and tap Place cue ball.'],
    rules: ['8-Ball: pot all your solids (1–7) or stripes (9–15), then the 8-ball. Call the pocket for the 8-ball. Pocketing the 8 early, in the wrong pocket or with a foul loses.', '9-Ball: always hit the lowest numbered ball first. Pot the 9 on any legal shot to win. Three fouls in a row lose, and the first shot after the break can be a push-out.', 'A foul is: scratching the cue ball, hitting no ball, hitting the wrong ball first, or no ball reaching a cushion. The opponent then gets ball-in-hand.', 'The break must pocket a ball or drive four balls to a cushion.'],
    win: '8-Ball: legally pot the 8-ball. 9-Ball: legally pot the 9-ball. Win the majority of racks.', min: 2, max: 2, timing: 'turn-based', orientation: 'portrait',
    options: [
      { key: 'ruleset', label: 'Game', defaultValue: 'eight', choices: strChoices(['eight', '8-Ball'], ['nine', '9-Ball']) },
      { key: 'level', label: 'Computer level', defaultValue: 'medium', choices: strChoices(['beginner', 'Beginner'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard'], ['expert', 'Expert']) },
      { key: 'table', label: 'Table', defaultValue: 'classic', choices: strChoices(['classic', 'Classic Billiards Club'], ['royal', 'Royal Lounge'], ['championship', 'Professional Championship'], ['midnight', 'Midnight Arena'], ['vintage', 'Vintage Club'], ['luxury', 'Modern Luxury']) },
      { key: 'cue', label: 'Cue', defaultValue: 'maple', choices: strChoices(['maple', 'Classic Maple'], ['walnut', 'Dark Walnut'], ['gold', 'Royal Gold'], ['carbon', 'Carbon Fiber'], ['black', 'Professional Black'], ['emerald', 'Emerald Elite'], ['crimson', 'Crimson Strike'], ['diamond', 'Diamond Edition']) },
      { key: 'bestOf', label: 'Racks', defaultValue: 1, choices: [{ value: 1, label: 'Single rack' }, { value: 3, label: 'Best of 3' }, { value: 5, label: 'Best of 5' }] },
      { key: 'timer', label: 'Shot timer', defaultValue: 0, choices: [{ value: 0, label: 'Off' }, { value: 20, label: '20 s' }, { value: 30, label: '30 s' }, { value: 45, label: '45 s' }, { value: 60, label: '60 s' }] },
      { key: 'aid', label: 'Aiming assistance', defaultValue: 'standard', choices: strChoices(['off', 'Off'], ['short', 'To first contact'], ['standard', 'Guide'], ['full', 'Full path']) },
    ],
    load: () => import('../pool/PoolGame') },
  { id: 'ticTacToe', title: 'Tic Tac Toe', category: 'board', accent: '#FFC93C', bg: ['#2BC4F0', '#1FB4E2'],
    short: 'The classic duel on 3 × 3, 4 × 4 or 5 × 5.',
    how: ['Tap an empty square to place your mark.', 'Players alternate turns. The highlighted name shows whose turn it is.', 'Complete a line to win: three in a row on the classic board, four on the larger ones.', 'Optional: a turn timer, undo, hints, and a practice mode to learn the game.'],
    rules: ['Lines can run across, down or diagonally, anywhere on the board.', 'Classic is 3 × 3 (three in a row), Advanced is 4 × 4 (four), Expert is 5 × 5 (four).', 'A full board with no line is a draw. A draw does not count as a win.', 'The player who starts alternates every round.'],
    win: 'Complete a line before your rival does.', min: 2, max: 2, timing: 'turn-based', orientation: 'portrait', roster: TTT_ROSTER,
    options: strategyOptions(TTT_ROSTER, matchLength(3, 1, 3, 5, 7), [{ key: 'board', label: 'Board', defaultValue: 'classic', choices: strChoices(['classic', 'Classic 3 × 3'], ['advanced', 'Advanced 4 × 4'], ['expert', 'Expert 5 × 5']) }]),
    load: () => import('../ticTacToe/TicTacToeGame') },
  { id: 'snakeBattle', title: 'Snake Battle', category: 'action', accent: '#FFC93C', bg: ['#2DBE4E', '#25AB44'],
    short: 'Two snakes, one arena. Eat, grow and outlast your rival.',
    how: ['Drag your joystick to steer. Let go and your snake keeps going the way it faces.', 'Eat fruit to grow: golden fruit and crystals are worth more, energy fruit refills your boost.', 'Hold Boost to speed up. It drains boost energy and slows your turning.', 'In Power Battle, grab power-ups: Speed, Shield, Magnet, Double Score and Slow Field.'],
    rules: ['Touching a wall, an obstacle, your own body or your rival\'s body eliminates you.', 'Head-on: a snake two or more segments longer survives; otherwise both are eliminated and the round is a draw.', 'A shield absorbs one collision. It cannot be refreshed while active and expires on its own.', 'Classic and Power Battle: last snake alive wins the round (plus a survivor bonus). Score Challenge: eliminated snakes respawn after 2 seconds and lose 15 points.', 'When time runs out the higher score wins. If level, a 20-second sudden death goes to the first to score.'],
    win: 'Win the majority of rounds.', min: 2, max: 2, timing: 'real-time', orientation: 'portrait', roster: SNAKE_ROSTER,
    options: [
      { key: 'mode', label: 'Game mode', defaultValue: 'classic', choices: strChoices(['classic', 'Classic Survival'], ['score', 'Score Challenge'], ['power', 'Power Battle']) },
      ...rosterOptions(SNAKE_ROSTER, 'crimson', 'garden').map(o => (o.key === 'p2Character' ? { ...o, defaultValue: 'ocean' } : o)),
      roundsOption(3, 1, 3, 5), timeOption(90, 60, 90, 120, 150),
      { key: 'startLength', label: 'Starting length', defaultValue: 5, choices: [{ value: 3, label: 'Short' }, { value: 5, label: 'Normal' }, { value: 8, label: 'Long' }, { value: 12, label: 'Very long' }] },
      { key: 'powerUps', label: 'Power-ups', defaultValue: 'auto', choices: strChoices(['auto', 'By mode'], ['on', 'On'], ['off', 'Off']) },
      { key: 'slippery', label: 'Slippery ice (Frozen World)', defaultValue: 'off', choices: strChoices(['off', 'Off'], ['on', 'On']) },
      sensitivityOption()],
    load: () => import('../snakeBattle/SnakeBattleGame') },
  { id: 'penaltyShootout', title: 'Penalty Shootout', category: 'sports', accent: '#FFC93C', bg: ['#0F7BFF', '#0B6BE6'],
    short: 'Swipe to shoot, dive to save. Real physics, real curl.',
    how: ['Shooting: swipe up from the ball. The swipe points at where the ball goes; a longer, faster swipe is harder. Bend your swipe sideways to curl the ball.', 'Keeping: drag along the goal line to move, flick left, right, up or down to dive, or tap to jump.', 'Roles swap after every kick, so both players get the same number of kicks.', 'Target Challenge: no keeper. Hit the circles painted in the goal; small corner targets are worth more.'],
    rules: ['A goal counts only when the whole ball is across the line between the posts and under the bar.', 'Classic: five kicks each, then sudden death. Quick Penalty: three each. The match ends early when one side cannot be caught.', 'A ball that is still unresolved after a few seconds counts as a miss.', 'Goalkeepers have the same physical limits for people and the computer; only reactions differ.'],
    win: 'Most goals after the kicks, then sudden death.', min: 2, max: 2, timing: 'real-time', orientation: 'portrait', roster: PENALTY_ROSTER,
    options: [
      { key: 'mode', label: 'Game mode', defaultValue: 'classic', choices: strChoices(['classic', 'Classic Shootout (5 each)'], ['quick', 'Quick Penalty (3 each)'], ['target', 'Target Challenge']) },
      ...rosterOptions(PENALTY_ROSTER, 'classic', 'classic').map(o => (o.key === 'p2Character' ? { ...o, defaultValue: 'crimson' } : o)),
      { key: 'keeper', label: 'Goalkeeper', defaultValue: 'classic', choices: KEEPERS.map(k => ({ value: k.id, label: k.name })) },
      { key: 'attempts', label: 'Kicks each (Target Challenge)', defaultValue: 5, choices: choice(3, 5, 7, 10) },
      { key: 'guide', label: 'Aiming help', defaultValue: 'on', choices: strChoices(['on', 'On'], ['off', 'Off']) },
      sensitivityOption(),
      { key: 'quality', label: 'Graphics quality', defaultValue: 'auto', choices: strChoices(['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']) }],
    load: () => import('../penaltyShootout/PenaltyShootoutGame') },
  { id: 'sumoBattle', title: 'Sumo Battle', category: 'action', accent: '#FFC93C', bg: ['#B79CFF', '#A688F5'],
    short: 'Shove your rival out of the ring.',
    how: ['Steer your wrestler with the joystick. Pushing a rival works best head-on.', 'Charge is a powerful dash that costs stamina and leaves you open for a moment.', 'Hold Guard to take less knockback. It slows you and drains stamina, so time it.'],
    rules: ['A wrestler whose centre crosses the ring edge is out.', 'Stamina comes back after a short pause. At zero, a guard breaks and you are winded.', 'When time runs out, the wrestler nearer the centre of the ring wins. If level: sudden death if enabled, otherwise a draw.', 'If both are out at the same moment, the round is replayed.'],
    win: 'First to 3 or 5 round wins, as chosen.', min: 2, max: 2, timing: 'real-time', orientation: 'portrait', roster: SUMO_ROSTER,
    options: [...rosterOptions(SUMO_ROSTER, 'master', 'dojo'), { key: 'bestOf', label: 'Match length', defaultValue: 5, choices: [{ value: 5, label: 'First to 3' }, { value: 9, label: 'First to 5' }] }, timeOption(45, 30, 45, 60), { key: 'suddenDeath', label: 'Sudden death', defaultValue: 'on', choices: strChoices(['on', 'On'], ['off', 'Off']) }, sensitivityOption()],
    load: () => import('../sumoBattle/SumoBattleGame') },
  { id: 'chess', title: 'Chess', category: 'strategy', accent: '#FFC93C', bg: ['#3F4C7A', '#33406A'],
    short: 'Full chess with every official rule and five AI levels.',
    how: ['Tap a piece to see its legal moves, then tap a highlighted square. You can also drag a piece onto its square.', 'Pawns that reach the last row choose what to become.', 'The clock, hints and undo are optional: pick a time control and Practice mode when you set up the match.', 'Open the menu any time to pause, review the moves, or replay the lessons.'],
    rules: ['Castling, en passant and underpromotion are all supported, and illegal moves are never allowed.', 'Checkmate wins. Stalemate, insufficient material, the 75-move rule and fivefold repetition end the game in a draw automatically.', 'Threefold repetition and the 50-move rule can be claimed as a draw.', 'If a player runs out of time, the opponent wins unless they could never checkmate: then it is a draw.'],
    win: 'Checkmate the opponent\'s king.', min: 2, max: 2, timing: 'turn-based', orientation: 'portrait',
    options: [
      { key: 'level', label: 'Computer level', defaultValue: 'medium', choices: strChoices(['beginner', 'Beginner'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard'], ['expert', 'Expert']) },
      { key: 'side', label: 'Your colour (vs computer)', defaultValue: 'white', choices: strChoices(['white', 'White'], ['black', 'Black'], ['random', 'Random']) },
      { key: 'clock', label: 'Time control', defaultValue: 'none', choices: strChoices(['none', 'Casual (no clock)'], ['1+0', 'Bullet 1 min'], ['3+2', 'Blitz 3 min + 2 s'], ['5+0', 'Blitz 5 min'], ['10+0', 'Rapid 10 min'], ['15+10', 'Rapid 15 min + 10 s'], ['30+0', 'Classical 30 min']) },
      { key: 'theme', label: 'Board', defaultValue: 'walnut', choices: strChoices(['walnut', 'Classic Walnut'], ['marble', 'Royal Marble'], ['championship', 'Championship'], ['glass', 'Modern Glass'], ['kingdom', 'Ancient Kingdom'], ['neon', 'Neon Strategy']) },
      { key: 'pieces', label: 'Pieces', defaultValue: 'staunton', choices: strChoices(['staunton', 'Classic Staunton'], ['wooden', 'Polished Wooden'], ['metallic', 'Royal Metallic'], ['marble', 'Marble'], ['medieval', 'Medieval Kingdom'], ['crystal', 'Crystal']) },
      { key: 'camera', label: 'Camera', defaultValue: 'top', choices: strChoices(['top', 'Top view'], ['perspective', 'Perspective']) },
      { key: 'practice', label: 'Practice tools (hint, undo)', defaultValue: 'off', choices: strChoices(['off', 'Off'], ['on', 'On'])}],
    load: () => import('../chess/ChessGame') },
  { id: 'connectFour', title: 'Connect Four', category: 'board', accent: '#FFC93C', bg: ['#2B2250', '#1E1740'],
    short: 'Drop discs and connect four in a row.',
    how: ['Tap a column to drop your disc, or press and slide to line up a column and let go.', 'Discs fall to the lowest free slot. The ring shows where yours will land.', 'Connect four (five on the big board) in any direction to win.', 'Optional: a turn timer, undo, hints, and a practice mode.'],
    rules: ['Classic is 7 × 6, Compact is 6 × 5 (both connect four), Advanced is 9 × 7 (connect five).', 'A full column cannot be used. A full board with no line is a draw.', 'The player who starts alternates every round.'],
    win: 'First to connect the required number of discs.', min: 2, max: 2, timing: 'turn-based', orientation: 'portrait', roster: C4_ROSTER,
    options: strategyOptions(C4_ROSTER, matchLength(3, 1, 3, 5, 7), [{ key: 'board', label: 'Board', defaultValue: 'classic', choices: strChoices(['classic', 'Classic 7 × 6'], ['compact', 'Compact 6 × 5'], ['advanced', 'Advanced 9 × 7 (five)']) }]),
    load: () => import('../connectFour/ConnectFourGame') },
  { id: 'miniGolf', title: 'Mini Golf', category: 'sports', accent: '#FFFFFF', bg: ['#8BD43A', '#7CC52E'],
    short: '48 holes on 8 courses: windmills, ramps, water and real rolling physics.',
    how: ['Pick a course, then drag back from anywhere on the screen to aim and set power. Let go to putt. The dotted guide comes from the real physics.', 'Prefer a slider? Switch Drag to Slider: touch the course to aim, then drag the power bar.', 'Use the small arrows for fine aim. Zoom follows the ball for tricky shots.', 'Each player plays the whole hole in turn on identical obstacle timing, so moving obstacles are fair.'],
    rules: ['Water or out-of-bounds costs a penalty stroke and the ball goes back to where you putted from.', 'After the stroke limit on a hole the ball is picked up and you score the limit.', 'Stroke Play: fewest total strokes wins. Match Play: win more holes than your rival; it ends early once a lead cannot be caught.', 'A tie goes to a sudden-death playoff hole (up to three).', 'Scores: hole in one, albatross, eagle, birdie, par, bogey, double bogey.'],
    win: 'Fewest strokes (Stroke Play) or most holes won (Match Play).', min: 2, max: 2, timing: 'turn-based', orientation: 'portrait',
    options: [
      { key: 'course', label: 'Course', defaultValue: 'garden', choices: strChoices(['garden', 'Garden Meadows'], ['pine', 'Pine Forest'], ['tropical', 'Tropical Island'], ['desert', 'Desert Canyon'], ['snow', 'Snow Valley'], ['temple', 'Ancient Temple'], ['neon', 'Neon City'], ['sky', 'Sky Islands']) },
      { key: 'holes', label: 'Holes', defaultValue: 3, choices: choice(3, 6) },
      { key: 'format', label: 'Format', defaultValue: 'stroke', choices: strChoices(['stroke', 'Stroke Play'], ['match', 'Match Play']) },
      { key: 'level', label: 'Computer level', defaultValue: 'medium', choices: strChoices(['beginner', 'Beginner'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard'], ['expert', 'Expert']) },
      { key: 'ball', label: 'Ball', defaultValue: 'classic', choices: strChoices(['classic', 'Classic white'], ['sun', 'Sunburst'], ['cherry', 'Cherry'], ['ocean', 'Ocean'], ['lime', 'Lime'], ['grape', 'Grape'], ['coral', 'Coral'], ['mint', 'Mint'], ['ink', 'Midnight'], ['gold', 'Gold'], ['rose', 'Rose'], ['neon', 'Neon']) },
      { key: 'putter', label: 'Putter', defaultValue: 'classic', choices: strChoices(['classic', 'Classic steel'], ['wood', 'Hickory'], ['carbon', 'Carbon'], ['gold', 'Gold'], ['ruby', 'Ruby'], ['jade', 'Jade']) },
      { key: 'assist', label: 'Aiming guide', defaultValue: 'short', choices: strChoices(['off', 'Off'], ['short', 'Short'], ['full', 'Full path']) },
      { key: 'control', label: 'Control', defaultValue: 'drag', choices: strChoices(['drag', 'Drag back'], ['slider', 'Aim + power slider']) },
    ],
    load: () => import('../miniGolf/MiniGolfGame') },
  { id: 'racingCars', title: 'Racing Cars', category: 'action', accent: '#FFC93C', bg: ['#3B3F58', '#2D3047'],
    short: 'Top-down arcade racing. Drift, boost and outrun your rival.',
    how: ['Steer with the left and right buttons (or the wheel), hold Gas to accelerate and Brake to slow down or reverse.', 'Hold Brake while steering at speed for a controlled drift. Tyres squeal only when they really slide.', 'Nitro gives a burst of speed from a limited supply; it refills slowly and after each lap.', 'Pass every checkpoint in order. Laps only count when you cross the finish line the right way.'],
    rules: ['Cars and walls are solid: hits slow you down and bounce you away.', 'Stuck for three seconds? You are put back on the road at your last checkpoint with a 4-second penalty.', 'Grass, sand, dirt, snow and ice change grip. Ice is very slippery.', 'First car to finish all laps wins. The other car has a few seconds to finish for its position.', 'Time Trial (one player): beat your best lap; your record is saved on this device.'],
    win: 'First car across the line after the chosen number of laps.', min: 2, max: 2, timing: 'real-time', orientation: 'portrait', roster: CAR_ROSTER,
    options: [
      { key: 'mode', label: 'Race mode', defaultValue: 'quick', choices: strChoices(['quick', 'Quick Race'], ['trial', 'Time Trial (1 player)'], ['championship', 'Championship (3+ laps)']) },
      ...rosterOptions(CAR_ROSTER, 'roadster', 'rookie').map(o => (o.key === 'p2Character' ? { ...o, defaultValue: 'turbo' } : o)),
      { key: 'laps', label: 'Laps', defaultValue: 3, choices: choice(1, 2, 3, 4, 5) },
      { key: 'camera', label: 'Camera (vs AI)', defaultValue: 'follow', choices: strChoices(['follow', 'Follow car'], ['shared', 'Whole track']) },
      { key: 'zoom', label: 'Follow zoom', defaultValue: 'normal', choices: strChoices(['close', 'Close'], ['normal', 'Normal'], ['far', 'Far']) },
      { key: 'control', label: 'Steering control', defaultValue: 'buttons', choices: strChoices(['buttons', 'Buttons'], ['wheel', 'Wheel']) },
      { key: 'auto', label: 'Auto-accelerate', defaultValue: 'off', choices: strChoices(['off', 'Off'], ['on', 'On']) },
      sensitivityOption(),
      { key: 'controlSize', label: 'Control size', defaultValue: 'normal', choices: strChoices(['small', 'Small'], ['normal', 'Normal'], ['large', 'Large']) },
      { key: 'quality', label: 'Graphics quality', defaultValue: 'auto', choices: strChoices(['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']) }],
    load: () => import('../racingCars/RacingCarsGame') },
  { id: 'checkers', title: 'Checkers', category: 'strategy', accent: '#FFC93C', bg: ['#D9532C', '#C94A24'],
    short: 'American 8×8 or International 10×10, with five AI levels.',
    how: ['Tap a piece, then a highlighted square. You can also drag a piece. For a multi-jump, tap each landing square in turn.', 'Captures are mandatory: pieces that must capture glow.', 'Reach the far row to crown a king.', 'Choose the variant, board, pieces and Practice tools (hint, undo) when you set up the match.'],
    rules: ['American: men move and capture forward, kings move one square, and a man crowned mid-capture ends its turn.', 'International: men also capture backward, kings fly any distance, and the sequence capturing the most pieces must be played.', 'You win by capturing every piece or leaving your rival without a legal move.', 'Threefold repetition or a long run without captures is a draw.'],
    win: 'Capture all pieces or leave your rival without moves.', min: 2, max: 2, timing: 'turn-based', orientation: 'portrait',
    options: [
      { key: 'variant', label: 'Variant', defaultValue: 'american', choices: strChoices(['american', 'American 8×8'], ['international', 'International 10×10']) },
      { key: 'level', label: 'Computer level', defaultValue: 'medium', choices: strChoices(['beginner', 'Beginner'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard'], ['expert', 'Expert']) },
      { key: 'side', label: 'Your side (vs computer)', defaultValue: 'first', choices: strChoices(['first', 'Moves first'], ['second', 'Moves second'], ['random', 'Random']) },
      { key: 'theme', label: 'Board', defaultValue: 'classicWood', choices: strChoices(['classicWood', 'Classic Wood'], ['walnut', 'Royal Walnut'], ['marble', 'Black Marble'], ['championship', 'Championship Board'], ['metal', 'Metallic Arena'], ['neon', 'Neon Arcade']) },
      { key: 'pieces', label: 'Pieces', defaultValue: 'wooden', choices: strChoices(['wooden', 'Traditional Wooden'], ['gloss', 'Polished Red and Black'], ['metal', 'Metallic Coins'], ['marble', 'Marble Stones'], ['crystal', 'Crystal Tokens'], ['champion', 'Championship Pieces']) },
      { key: 'camera', label: 'Camera', defaultValue: 'top', choices: strChoices(['top', 'Top view'], ['perspective', 'Perspective']) },
      { key: 'practice', label: 'Practice tools (hint, undo)', defaultValue: 'off', choices: strChoices(['off', 'Off'], ['on', 'On'])}],
    load: () => import('../checkers/CheckersGame') },
  { id: 'basketball', title: 'Basketball Shoot', category: 'sports', accent: '#FF8A3D', bg: ['#6C3FC9', '#5B31B8'],
    short: 'Swipe to shoot hoops. Real arcs, rim and backboard.',
    how: ['Swipe up from the ball. The swipe direction aims, its length and speed set the power, and a slower swipe throws a higher arc.', 'Turn on Aiming help to see the exact path your swipe will take while you drag.', 'Seven shooting positions change where the ball really is: close, angles, free-throw and long range.', 'Time Attack: both players shoot at once in their own lane. Moving Hoop: the hoop swings wider as the match goes on.'],
    rules: ['A basket counts only when the ball drops down through the hoop from above. Shots from below never score.', 'Normal baskets are 2 points, 3 from long range. Arcade modes add a point for a clean swish and a bonus for combos.', 'Classic: ten shots each, then extra shots if level. Time Attack: highest score when time ends; a tie is decided by the next basket.', 'The ball bounces off the rim, backboard and floor with real physics.'],
    win: 'Highest score at the end.', min: 2, max: 2, timing: 'real-time', orientation: 'portrait', roster: BASKETBALL_ROSTER,
    options: [
      { key: 'mode', label: 'Game mode', defaultValue: 'classic', choices: strChoices(['classic', 'Classic Shootout'], ['timeAttack', 'Time Attack'], ['moving', 'Moving Hoop']) },
      ...rosterOptions(BASKETBALL_ROSTER, 'classic', 'arena').map(o => (o.key === 'p2Character' ? { ...o, defaultValue: 'midnight' } : o)),
      { key: 'attempts', label: 'Shots each (Classic, Moving Hoop)', defaultValue: 10, choices: choice(5, 10, 15, 20) },
      { key: 'duration', label: 'Time Attack length', defaultValue: 60, choices: [{ value: 30, label: '30s' }, { value: 60, label: '60s' }, { value: 90, label: '90s' }] },
      { key: 'positions', label: 'Shooting positions', defaultValue: 'mixed', choices: strChoices(['mixed', 'All seven'], ['close', 'Close range'], ['freeThrow', 'Free-throw'], ['long', 'Long range'], ['angles', 'Side angles']) },
      { key: 'guide', label: 'Aiming help', defaultValue: 'on', choices: strChoices(['on', 'On'], ['off', 'Off']) },
      sensitivityOption(),
      { key: 'quality', label: 'Graphics quality', defaultValue: 'auto', choices: strChoices(['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']) }],
    load: () => import('../basketballShoot/BasketballGame') },
  { id: 'rockPaperScissors', title: 'Rock Paper Scissors', category: 'reaction', accent: '#FFC93C', bg: ['#E83E8C', '#D8337F'],
    short: 'Pick in secret, then watch the hands clash. Optional Lizard and Spock.',
    how: ['Choose a hand and press Lock in. Your choice stays hidden until both players have locked.', 'In two-player games, pass the device after the first player locks (private mode), or each player uses their own side of the screen.', 'Both hands pump to the beat, then reveal together. Rock beats scissors, scissors beats paper, paper beats rock.', 'Advanced rules add Lizard and Spock: tap Rules in the menu for the full chart.'],
    rules: ['A draw scores nothing and the round is replayed.', 'A locked choice can never be changed. The computer decides before the reveal and never sees your choice.', 'The computer learns only from rounds that are already finished.', 'Best of 3, 5, 7 or 11, or Endless: play until you quit.'],
    win: 'First to win the majority of rounds.', min: 2, max: 2, timing: 'turn-based', orientation: 'portrait',
    options: [
      { key: 'variant', label: 'Rules', defaultValue: 'standard', choices: strChoices(['standard', 'Standard (3 hands)'], ['advanced', 'Lizard Spock (5 hands)']) },
      { key: 'bestOf', label: 'Match length', defaultValue: 3, choices: [{ value: 3, label: 'Best of 3' }, { value: 5, label: 'Best of 5' }, { value: 7, label: 'Best of 7' }, { value: 11, label: 'Best of 11' }, { value: 0, label: 'Endless' }] },
      { key: 'level', label: 'Computer level', defaultValue: 'medium', choices: strChoices(['beginner', 'Beginner'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard'], ['expert', 'Expert']) },
      { key: 'select', label: 'Two players', defaultValue: 'private', choices: strChoices(['private', 'Private turns (pass the device)'], ['opposing', 'Opposing sides']) },
      { key: 'timer', label: 'Selection timer', defaultValue: 0, choices: [{ value: 0, label: 'None' }, { value: 5, label: '5s' }, { value: 10, label: '10s' }] },
      { key: 'hands', label: 'Hands', defaultValue: 'classic', choices: strChoices(['classic', 'Classic Hands'], ['gloves', 'Boxing Gloves'], ['robot', 'Robot Hands'], ['gauntlet', 'Medieval Gauntlets'], ['cartoon', 'Cartoon Gloves'], ['cyber', 'Cyber Hands']) },
      { key: 'env', label: 'Arena', defaultValue: 'classic', choices: strChoices(['classic', 'Classic Arena'], ['boxing', 'Boxing Arena'], ['lab', 'Robot Laboratory'], ['medieval', 'Medieval Arena'], ['neon', 'Neon Battle'], ['space', 'Space Arena']) },
      { key: 'motion', label: 'Animations', defaultValue: 'full', choices: strChoices(['full', 'Full'], ['quick', 'Quick (reduced)']) },
    ],
    load: () => import('../rockPaperScissors/RockPaperScissorsGame') },
  { id: 'quickTap', title: 'Quick Tap', category: 'reaction', accent: '#FFC93C', bg: ['#FF4B4B', '#F03C3C'],
    short: 'Five reflex challenges: duel, speed tap, targets, colours and timing.',
    how: ['Reaction Duel: wait for GO, then tap your pad. Tapping early is a false start.', 'Speed Tap: tap as many times as you can before time runs out. Each finger press counts once.', 'Target Rush: tap targets before they vanish, skip the decoys.', 'Color Reflex: tap the matching shape. Precision Tap: tap when the marker is inside the zone.'],
    rules: ['Reaction times are measured from the GO frame to your touch. They are not laboratory accurate; ties inside the tolerance are replayed.', 'A touch that is already down at GO never counts: lift and tap again.', 'The computer reacts after a set delay and never sees your tap.', 'Records are kept per mode and signal type.'],
    win: 'Win the most rounds or points.', min: 2, max: 2, timing: 'real-time', orientation: 'portrait',
    options: [
      { key: 'mode', label: 'Challenge', defaultValue: 'duel', choices: strChoices(['duel', 'Reaction Duel'], ['speed', 'Speed Tap'], ['target', 'Target Rush'], ['color', 'Color Reflex'], ['precision', 'Precision Tap'], ['challenge', 'Solo challenges (40 levels)']) },
      { key: 'level', label: 'Computer level', defaultValue: 'medium', choices: strChoices(['beginner', 'Beginner'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard'], ['expert', 'Expert']) },
      { key: 'rounds', label: 'Rounds (duel, color, precision)', defaultValue: 5, choices: choice(3, 5, 7, 9) },
      { key: 'duration', label: 'Duration (speed, targets)', defaultValue: 10, choices: [{ value: 5, label: '5s' }, { value: 10, label: '10s' }, { value: 15, label: '15s' }, { value: 30, label: '30s' }, { value: 45, label: '45s' }, { value: 60, label: '60s' }] },
      { key: 'falseStart', label: 'False start', defaultValue: 'lose', choices: strChoices(['lose', 'Lose the round'], ['penalty', 'Penalty delay'], ['redo', 'Replay the round']) },
      { key: 'signal', label: 'Signal', defaultValue: 'visual', choices: strChoices(['visual', 'Visual only'], ['audio', 'Visual + sound']) },
      { key: 'env', label: 'Environment', defaultValue: 'arcade', choices: strChoices(['arcade', 'Classic Arcade'], ['circuit', 'Neon Circuit'], ['sports', 'Digital Sports Arena'], ['space', 'Space Control'], ['factory', 'Mechanical Factory'], ['stage', 'Championship Stage']) },
      { key: 'motion', label: 'Animations', defaultValue: 'full', choices: strChoices(['full', 'Full'], ['quick', 'Quick (reduced)']) },
    ],
    load: () => import('../quickTap/QuickTapGame') },
  { id: 'memoryMatch', title: 'Memory Match', category: 'puzzle', accent: '#FFFFFF', bg: ['#FFD23F', '#FFC62E'],
    short: 'Flip real-looking cards and find the pairs. Smart opponent, 30 challenges.',
    how: ['Tap a card to flip it, then tap a second card.', 'Two cards with the same picture are a match: you score a pair and play again.', 'If they differ they flip back and the turn passes. Remember where cards are.', 'Solo, Time Attack, Limited Moves, Preview and a 30-level challenge ladder are in the setup.'],
    rules: ['Every picture appears on exactly two cards.', 'You cannot flip a card twice in one turn or a card that is already matched.', 'The computer only remembers cards that have been turned face up, and it forgets some of them on lower levels.', 'Most pairs wins. Equal pairs is a draw.'],
    win: 'Most pairs when every card is matched.', min: 2, max: 2, timing: 'turn-based', orientation: 'portrait',
    options: [
      { key: 'mode', label: 'Game mode', defaultValue: 'versus', choices: strChoices(['versus', 'Competitive (2 players)'], ['solo', 'Solo practice'], ['timeAttack', 'Time Attack'], ['limitedMoves', 'Limited Moves'], ['preview', 'Preview Challenge'], ['progressive', 'Challenge ladder (30)']) },
      { key: 'board', label: 'Board', defaultValue: 'medium', choices: strChoices(['beginner', 'Beginner 2×3'], ['easy', 'Easy 3×4'], ['medium', 'Medium 4×4'], ['hard', 'Hard 4×6'], ['expert', 'Expert 6×6']) },
      { key: 'level', label: 'Computer level', defaultValue: 'medium', choices: strChoices(['beginner', 'Beginner'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard'], ['expert', 'Expert']) },
      { key: 'collection', label: 'Cards', defaultValue: 'animals', choices: strChoices(['animals', 'Animals'], ['fruits', 'Fruits'], ['space', 'Space'], ['vehicles', 'Vehicles'], ['sports', 'Sports'], ['ocean', 'Ocean'], ['fantasy', 'Fantasy'], ['arcade', 'Arcade']) },
      { key: 'env', label: 'Table', defaultValue: 'wood', choices: strChoices(['wood', 'Classic Wooden Table'], ['marble', 'Royal Marble'], ['room', 'Cozy Gaming Room'], ['station', 'Space Station'], ['island', 'Tropical Island'], ['neon', 'Neon Arcade']) },
      { key: 'turnRule', label: 'After a match', defaultValue: 'again', choices: strChoices(['again', 'Play again'], ['alternate', 'Always pass the turn']) },
      { key: 'timeLimit', label: 'Time Attack length', defaultValue: 90, choices: [{ value: 60, label: '60s' }, { value: 90, label: '90s' }, { value: 120, label: '2 min' }, { value: 180, label: '3 min' }] },
      { key: 'moveLimit', label: 'Limited Moves allowance', defaultValue: 'normal', choices: strChoices(['relaxed', 'Relaxed'], ['normal', 'Normal'], ['tight', 'Tight']) },
    ],
    load: () => import('../memoryMatch/MemoryMatchGame') },
  { id: 'dotsAndBoxes', title: 'Dots and Boxes', category: 'strategy', accent: '#FFC93C', bg: ['#F1E6C8', '#E8DAB4'],
    short: 'Draw lines and claim the boxes.',
    how: ['Tap between two neighbouring dots to draw a line.', 'Complete the fourth side of a box to claim it.', 'Claiming a box gives you another turn.'],
    rules: ['Every line must connect adjacent dots.', 'Boxes take the colour of the player who closes them.'],
    win: 'Claim the most boxes.', min: 2, max: 2, timing: 'turn-based', options: [boardSize(4, 3, 4, 5, 6)] },
  { id: 'navalBattle', title: 'Naval Battle', category: 'strategy', accent: '#FFC93C', bg: ['#0E3A6B', '#0A2D55'],
    short: 'Hide your fleet and sink your rival\'s ships.',
    how: ['Place your ships on your grid.', 'Take turns firing at coordinates on the enemy grid.', 'Hits are shown, ship positions stay hidden.'],
    rules: ['A ship sinks when every cell is hit.', 'Pass the device between turns in two-player mode.'],
    win: 'Sink every enemy ship first.', min: 2, max: 2, timing: 'turn-based',
    options: [{ key: 'fleet', label: 'Fleet', defaultValue: 'classic', choices: [{ value: 'classic', label: 'Classic' }, { value: 'small', label: 'Small' }] }] },
  { id: 'fiveInARow', title: 'Five in a Row', category: 'board', accent: '#FFFFFF', bg: ['#D9A45B', '#CB964C'],
    short: 'Place stones on the intersections and line up five.',
    how: ['Tap an intersection to place a stone. Pinch to zoom and drag to move the board for a precise tap.', 'Alternate turns with your rival.', 'Make an unbroken line of five stones: across, down or diagonally.', 'Optional: confirm each stone before it is placed, a turn timer, undo, hints and practice mode.'],
    rules: ['Freestyle: five or more in a row wins. Exact Five: exactly five wins; six or more does not.', 'Standard is 15 × 15, Compact 9 × 9, Extended 19 × 19. Black (player one) moves first in round one, and the starter alternates each round.', 'A full board is a draw.'],
    win: 'First to make five in a row.', min: 2, max: 2, timing: 'turn-based', orientation: 'portrait', roster: GOMOKU_ROSTER,
    options: strategyOptions(GOMOKU_ROSTER, matchLength(1, 1, 3, 5), [
      { key: 'board', label: 'Board size', defaultValue: 'standard', choices: strChoices(['compact', 'Compact 9 × 9'], ['standard', 'Standard 15 × 15'], ['extended', 'Extended 19 × 19']) },
      { key: 'rules', label: 'Rules', defaultValue: 'freestyle', choices: strChoices(['freestyle', 'Freestyle (five or more)'], ['exact', 'Exact Five']) },
      onOff('confirm', 'Confirm each stone', 'off'),
    ]),
    load: () => import('../fiveInARow/GomokuGame') },
  { id: 'hungryHippos', title: 'Hungry Hippos', category: 'action', accent: '#FFC93C', bg: ['#0F5BD6', '#0A4DBF'],
    short: 'Tap to chomp the most marbles.',
    how: ['Tap your side to snap your hippo\'s jaws.', 'Marbles roll around the shared arena.', 'Gold marbles are worth bonus points.'],
    rules: ['Marbles speed up over time.', 'Each marble goes to the hippo that catches it.'],
    win: 'Collect the most points before time runs out.', min: 2, max: 2, timing: 'real-time', options: [timeLimit(45, 30, 45, 60)] },
  { id: 'barrierBattle', title: 'Barrier Battle', category: 'strategy', accent: '#FFC93C', bg: ['#1FA08A', '#18907B'],
    short: 'Race to the far side and wall your rival in.',
    how: ['On your turn, move your pawn one step or place a barrier.', 'Barriers block movement between cells.', 'Reach the opposite edge first.'],
    rules: ['You cannot block a player completely; one path must remain.', 'Each player has a limited number of barriers.'],
    win: 'First pawn to reach the far side.', min: 2, max: 2, timing: 'turn-based',
    options: [{ key: 'barriers', label: 'Barriers each', defaultValue: 8, choices: choice(5, 8, 10) }] },
  { id: 'tripleMatch', title: 'Triple Match', category: 'puzzle', accent: '#FFC93C', bg: ['#9EE493', '#8ED684'],
    short: 'Spot groups of three before your rival does.',
    how: ['Tap three matching objects on the shared board.', 'Valid groups clear and score.', 'The board refills with new objects.'],
    rules: ['Groups must be three objects of the same type.', 'Bonus combos reward consecutive matches.'],
    win: 'Highest score when the timer ends.', min: 2, max: 2, timing: 'real-time', options: [timeLimit(60, 45, 60, 90)] },
  { id: 'numberClash', title: 'Number Clash', category: 'puzzle', accent: '#FFC93C', bg: ['#4C6FFF', '#3D5FF0'],
    short: 'Combine tiles to hit the target number.',
    how: ['A target number appears each round.', 'Tap tiles whose sum equals the target.', 'Claim sets before your rival.'],
    rules: ['Each tile can be used once per set.', 'Longer sets earn more points.'],
    win: 'Highest score after all rounds.', min: 2, max: 2, timing: 'real-time',
    options: [{ key: 'maxNumber', label: 'Largest number', defaultValue: 9, choices: choice(9, 12, 20) }] },
  { id: 'lineThemUp', title: 'Line Them Up', category: 'puzzle', accent: '#FFC93C', bg: ['#FF5CA8', '#F04C9A'],
    short: 'Place coloured pieces to build lines and block your rival.',
    how: ['Pick a piece colour and place it on the board.', 'Complete a line of matching colours to score.', 'Block your rival\'s lines.'],
    rules: ['Pieces cannot be moved once placed.', 'Each completed line scores one point.'],
    win: 'Reach the target score first.', min: 2, max: 2, timing: 'turn-based',
    options: [pointsToWin(5, 3, 5, 7)] },
  { id: 'swordDuel', title: 'Sword Duel', category: 'action', accent: '#FFC93C', bg: ['#26334D', '#1B263D'],
    short: 'Attack, block and dodge in a stylised duel.',
    how: ['Move with the joystick. Your fighter turns to face your rival.', 'Tap Attack for a quick swing, hold it for a slower, stronger heavy attack.', 'Hold Block to defend (a block just before the hit is perfect). Dodge to slip past with a short dash.'],
    rules: ['Attacks, blocks and dodges cost stamina, which recovers after a pause.', 'A block with no stamina left breaks your guard and stuns you.', 'When time runs out the fighter with more health wins. If level, the first hit in sudden death wins.', 'No damage is dealt once a round has ended.'],
    win: 'Win the majority of rounds by emptying your rival\'s health.', min: 2, max: 2, timing: 'real-time', orientation: 'portrait', roster: SWORD_ROSTER,
    options: [...rosterOptions(SWORD_ROSTER, 'champion', 'courtyard'), roundsOption(3, 1, 3, 5), timeOption(60, 60, 90, 120), sensitivityOption()],
    load: () => import('../swordDuel/SwordDuelGame') },
  { id: 'tugOfWar', title: 'Tug of War', category: 'reaction', accent: '#FFC93C', bg: ['#7FE3D9', '#6DD6CB'],
    short: 'Tap fast to drag the rope your way.',
    how: ['Tap your zone as quickly as you can.', 'Each tap pulls the rope toward you.', 'Watch your stamina; stop tapping and it recovers.'],
    rules: ['Tapping too fast drains stamina and weakens pulls.', 'Pull the centre marker into your winning zone.'],
    win: 'Pull the marker into your zone, or lead when time ends.', min: 2, max: 2, timing: 'real-time', options: [timeLimit(20, 15, 20, 30)] },
];

export const GAMES: readonly GameDefinition[] = SPECS.map((s, i) => ({
  id: s.id,
  number: i + 1,
  title: s.title,
  shortDescription: s.short,
  instructions: s.how,
  rules: s.rules,
  winCondition: s.win,
  category: s.category,
  accent: s.accent,
  background: s.bg,
  modes: BOTH_MODES,
  difficulties: ALL_DIFFICULTIES,
  durationMinutes: s.timing === 'real-time' ? { min: 1, max: 3 } : { min: 3, max: 10 },
  minPlayers: 1,
  maxPlayers: s.max,
  timing: s.timing,
  orientation: s.orientation ?? 'any',
  // A game is playable only when it ships a finished engine (`load`); the two are always set together and tests
  // enforce that they agree. Games without an engine stay 'in-development' and can never be launched.
  availability: s.load ? 'available' : 'in-development',
  matchOptions: s.options,
  roster: s.roster ?? null,
  loadGameComponent: s.load ?? null,
}));

export const GAME_BY_ID: Readonly<Record<GameId, GameDefinition>> = Object.fromEntries(
  GAMES.map(g => [g.id, g]),
) as Record<GameId, GameDefinition>;
