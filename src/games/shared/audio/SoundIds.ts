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
  'plCue', 'plBallA', 'plBallB', 'plBallC', 'plBreak', 'plCushionA', 'plCushionB', 'plPocketA', 'plPocketB', 'plPlace', 'plFoul', 'plTurn', 'glPutt', 'glWallA', 'glWallB', 'glBumper', 'glSand', 'glSplash', 'glHole', 'glLip', 'glWhoosh', 'glBirdie', 'glEagle', 'glAce', 'glCourse',
  'mmSelect', 'mmFlip', 'mmMatch', 'mmMiss', 'mmCombo', 'mmDone', 'rpSelect', 'rpLock', 'rpBeat', 'rpReveal', 'rpRock', 'rpPaper', 'rpScissors', 'rpDraw', 'rpRoundWin', 'rpMatchWin', 'qtReady', 'qtGo', 'qtTap', 'qtBad', 'qtHit', 'qtCombo', 'qtPerfect', 'qtFalse', 'qtRound', 'qtTick',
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
  plCue: 40, plBallA: 30, plBallB: 30, plBallC: 30, plBreak: 300, plCushionA: 40, plCushionB: 40, plPocketA: 80, plPocketB: 80, plPlace: 100, plFoul: 300, plTurn: 200, glPutt: 100, glWallA: 50, glWallB: 50, glBumper: 80, glSand: 200, glSplash: 400, glHole: 300, glLip: 200, glWhoosh: 200, glBirdie: 500, glEagle: 500, glAce: 800, glCourse: 800,
  mmSelect: 40, mmFlip: 60, mmMatch: 150, mmMiss: 150, mmCombo: 200, mmDone: 800, rpSelect: 40, rpLock: 100, rpBeat: 150, rpReveal: 200, rpRock: 200, rpPaper: 200, rpScissors: 200, rpDraw: 400, rpRoundWin: 500, rpMatchWin: 800, qtReady: 200, qtGo: 100, qtTap: 30, qtBad: 120, qtHit: 40, qtCombo: 120, qtPerfect: 200, qtFalse: 300, qtRound: 500, qtTick: 60,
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
  plCue: 0.8, plBallA: 0.8, plBallB: 0.8, plBallC: 0.8, plBreak: 0.95, plCushionA: 0.6, plCushionB: 0.6, plPocketA: 0.7, plPocketB: 0.7, plPlace: 0.4, plFoul: 0.5, plTurn: 0.35, glPutt: 0.75, glWallA: 0.6, glWallB: 0.6, glBumper: 0.55, glSand: 0.4, glSplash: 0.65, glHole: 0.75, glLip: 0.5, glWhoosh: 0.3, glBirdie: 0.55, glEagle: 0.6, glAce: 0.7, glCourse: 0.65,
  mmSelect: 0.5, mmFlip: 0.65, mmMatch: 0.6, mmMiss: 0.45, mmCombo: 0.6, mmDone: 0.65, rpSelect: 0.5, rpLock: 0.6, rpBeat: 0.65, rpReveal: 0.65, rpRock: 0.85, rpPaper: 0.55, rpScissors: 0.6, rpDraw: 0.5, rpRoundWin: 0.6, rpMatchWin: 0.65, qtReady: 0.5, qtGo: 0.7, qtTap: 0.6, qtBad: 0.55, qtHit: 0.6, qtCombo: 0.6, qtPerfect: 0.65, qtFalse: 0.6, qtRound: 0.6, qtTick: 0.35,
};
