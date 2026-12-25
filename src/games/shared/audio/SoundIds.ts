/** Every sound the engine can play. Files are synthesised by scripts/generateSounds.py and bundled locally. */
export const SOUND_IDS = [
  'pingPaddle', 'pingWall', 'pingServe', 'pingScore',
  'hockeyStriker', 'hockeyWall', 'hockeyPost', 'hockeyGoal',
  'countdown', 'go', 'win', 'lose', 'button', 'matchStart',
  'spinLaunch', 'spinHitLight', 'spinHitHeavy', 'spinBoost', 'spinLow', 'spinHum',
  'sumoStep', 'sumoCharge', 'sumoBody', 'sumoGuard',
  'swordLight', 'swordHeavy', 'swordBlock', 'swordClash', 'swordDodge', 'guardBreak',
  'ringOut', 'roundWin',
  'snakeEat', 'snakeRare', 'snakePower', 'snakeBoost', 'snakeCrash', 'snakeShield',
  'engLow', 'engHigh', 'skid', 'brake', 'nitro', 'carCrash', 'lapDone', 'raceWin',
  'kick', 'kickPower', 'goalPost', 'crossbar', 'keeperSave', 'netHit', 'goalCheer', 'missGroan', 'whistle', 'crowd',
  'bbRelease', 'bbBounce', 'bbRim', 'bbBackboard', 'bbSwish', 'bbBasket', 'bbMiss', 'bbCombo',
  'ttPlace', 'ttInvalid', 'ttTurn', 'ttWin', 'ttDraw', 'ttVictory', 'cfSelect', 'cfDrop', 'cfLand', 'cfInvalid', 'cfWin', 'cfVictory', 'grStone', 'grInvalid', 'grThreat', 'grWin', 'grDraw', 'grVictory', 'boardTimeout', 'boardTick',
  'stSelect', 'stMove1', 'stMove2', 'stMove3', 'stCapture', 'stCastle', 'stCheck', 'stPromote', 'stMulti', 'stKing', 'stMate',
] as const;

export type SoundId = (typeof SOUND_IDS)[number];

/** Minimum milliseconds between two plays of the same sound, so rapid impacts never machine-gun the speaker. */
export const SOUND_COOLDOWN_MS: Record<SoundId, number> = {
  pingPaddle: 70, pingWall: 80, pingServe: 200, pingScore: 250,
  hockeyStriker: 60, hockeyWall: 70, hockeyPost: 90, hockeyGoal: 400,
  countdown: 200, go: 300, win: 800, lose: 800, button: 60, matchStart: 400,
  spinLaunch: 400, spinHitLight: 70, spinHitHeavy: 110, spinBoost: 200, spinLow: 1200, spinHum: 0,
  sumoStep: 150, sumoCharge: 250, sumoBody: 100, sumoGuard: 100,
  swordLight: 90, swordHeavy: 150, swordBlock: 90, swordClash: 150, swordDodge: 150, guardBreak: 400,
  ringOut: 500, roundWin: 600,
  snakeEat: 60, snakeRare: 200, snakePower: 200, snakeBoost: 250, snakeCrash: 400, snakeShield: 300,
  engLow: 0, engHigh: 0, skid: 0, brake: 350, nitro: 400, carCrash: 140, lapDone: 500, raceWin: 800,
  kick: 120, kickPower: 160, goalPost: 90, crossbar: 90, keeperSave: 150, netHit: 200, goalCheer: 600, missGroan: 500, whistle: 500, crowd: 800,
  bbRelease: 120, bbBounce: 50, bbRim: 70, bbBackboard: 80, bbSwish: 250, bbBasket: 250, bbMiss: 400, bbCombo: 400,
  ttPlace: 60, ttInvalid: 150, ttTurn: 80, ttWin: 400, ttDraw: 400, ttVictory: 800, cfSelect: 60, cfDrop: 200, cfLand: 80, cfInvalid: 150, cfWin: 400, cfVictory: 800, grStone: 60, grInvalid: 150, grThreat: 600, grWin: 400, grDraw: 400, grVictory: 800, boardTimeout: 600, boardTick: 400,
  stSelect: 40, stMove1: 50, stMove2: 50, stMove3: 50, stCapture: 80, stCastle: 120, stCheck: 150, stPromote: 150, stMulti: 150, stKing: 150, stMate: 400,
};

/** Base gain per sound (0..1), keeping effects at a comfortable and similar loudness. */
export const SOUND_BASE_GAIN: Record<SoundId, number> = {
  pingPaddle: 0.8, pingWall: 0.55, pingServe: 0.5, pingScore: 0.6,
  hockeyStriker: 0.85, hockeyWall: 0.6, hockeyPost: 0.55, hockeyGoal: 0.6,
  countdown: 0.55, go: 0.6, win: 0.6, lose: 0.55, button: 0.45, matchStart: 0.5,
  spinLaunch: 0.6, spinHitLight: 0.5, spinHitHeavy: 0.85, spinBoost: 0.55, spinLow: 0.4, spinHum: 0.16,
  sumoStep: 0.35, sumoCharge: 0.6, sumoBody: 0.85, sumoGuard: 0.6,
  swordLight: 0.5, swordHeavy: 0.65, swordBlock: 0.65, swordClash: 0.65, swordDodge: 0.4, guardBreak: 0.7,
  ringOut: 0.6, roundWin: 0.6,
  snakeEat: 0.5, snakeRare: 0.55, snakePower: 0.55, snakeBoost: 0.45, snakeCrash: 0.8, snakeShield: 0.55,
  engLow: 0.4, engHigh: 0.32, skid: 0.32, brake: 0.3, nitro: 0.55, carCrash: 0.8, lapDone: 0.55, raceWin: 0.6,
  kick: 0.7, kickPower: 0.85, goalPost: 0.7, crossbar: 0.7, keeperSave: 0.7, netHit: 0.55, goalCheer: 0.65, missGroan: 0.5, whistle: 0.45, crowd: 0.4,
  bbRelease: 0.4, bbBounce: 0.7, bbRim: 0.65, bbBackboard: 0.75, bbSwish: 0.6, bbBasket: 0.6, bbMiss: 0.45, bbCombo: 0.55,
  ttPlace: 0.7, ttInvalid: 0.45, ttTurn: 0.3, ttWin: 0.6, ttDraw: 0.5, ttVictory: 0.65, cfSelect: 0.3, cfDrop: 0.4, cfLand: 0.75, cfInvalid: 0.45, cfWin: 0.6, cfVictory: 0.65, grStone: 0.6, grInvalid: 0.45, grThreat: 0.4, grWin: 0.6, grDraw: 0.5, grVictory: 0.65, boardTimeout: 0.55, boardTick: 0.3,
  stSelect: 0.35, stMove1: 0.75, stMove2: 0.75, stMove3: 0.75, stCapture: 0.85, stCastle: 0.75, stCheck: 0.6, stPromote: 0.6, stMulti: 0.85, stKing: 0.6, stMate: 0.7,
};
