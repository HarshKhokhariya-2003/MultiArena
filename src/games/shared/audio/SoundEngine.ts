import { SOUND_BASE_GAIN, SOUND_IDS, type SoundId } from './SoundIds';

/** Stops a loop; `setGain` (when the backend supports it) changes the volume while it plays. */
export type LoopStop = (() => void) & { setGain?: (gain: number) => void; setRate?: (rate: number) => void };

/** The slice of the Web Audio API the engine needs, so tests can substitute a fake. */
export interface AudioBackend {
  decode(source: number): Promise<unknown>;
  play(buffer: unknown, gain: number, rate: number): void;
  /** Starts a looping voice and returns a function that stops it; the function's `setGain` changes its volume live. */
  playLoop?(buffer: unknown, gain: number): LoopStop;
  suspend(): void;
  resume(): void;
  close(): void;
}

/** Static require() calls so Metro bundles the WAV files. Order is irrelevant. */
export const SOUND_SOURCES: Record<SoundId, number> = {
  pingPaddle: require('../../../../assets/audio/pingPong/paddleHit.wav'),
  pingWall: require('../../../../assets/audio/pingPong/wallBounce.wav'),
  pingServe: require('../../../../assets/audio/pingPong/serve.wav'),
  pingScore: require('../../../../assets/audio/pingPong/score.wav'),
  hockeyStriker: require('../../../../assets/audio/airHockey/strikerHit.wav'),
  hockeyWall: require('../../../../assets/audio/airHockey/wallHit.wav'),
  hockeyPost: require('../../../../assets/audio/airHockey/postHit.wav'),
  hockeyGoal: require('../../../../assets/audio/airHockey/goal.wav'),
  countdown: require('../../../../assets/audio/common/countdown.wav'),
  go: require('../../../../assets/audio/common/go.wav'),
  win: require('../../../../assets/audio/common/win.wav'),
  lose: require('../../../../assets/audio/common/lose.wav'),
  button: require('../../../../assets/audio/common/button.wav'),
  matchStart: require('../../../../assets/audio/common/matchStart.wav'),
  spinLaunch: require('../../../../assets/audio/spinnerBattle/launch.wav'),
  spinHitLight: require('../../../../assets/audio/spinnerBattle/hitLight.wav'),
  spinHitHeavy: require('../../../../assets/audio/spinnerBattle/hitHeavy.wav'),
  spinBoost: require('../../../../assets/audio/spinnerBattle/boost.wav'),
  spinLow: require('../../../../assets/audio/spinnerBattle/lowEnergy.wav'),
  spinHum: require('../../../../assets/audio/spinnerBattle/hum.wav'),
  sumoStep: require('../../../../assets/audio/sumoBattle/step.wav'),
  sumoCharge: require('../../../../assets/audio/sumoBattle/charge.wav'),
  sumoBody: require('../../../../assets/audio/sumoBattle/body.wav'),
  sumoGuard: require('../../../../assets/audio/sumoBattle/guard.wav'),
  swordLight: require('../../../../assets/audio/swordDuel/swingLight.wav'),
  swordHeavy: require('../../../../assets/audio/swordDuel/swingHeavy.wav'),
  swordBlock: require('../../../../assets/audio/swordDuel/block.wav'),
  swordClash: require('../../../../assets/audio/swordDuel/clash.wav'),
  swordDodge: require('../../../../assets/audio/swordDuel/dodge.wav'),
  guardBreak: require('../../../../assets/audio/swordDuel/guardBreak.wav'),
  ringOut: require('../../../../assets/audio/common/ringOut.wav'),
  roundWin: require('../../../../assets/audio/common/roundWin.wav'),
  snakeEat: require('../../../../assets/audio/snakeBattle/eat.wav'),
  snakeRare: require('../../../../assets/audio/snakeBattle/rare.wav'),
  snakePower: require('../../../../assets/audio/snakeBattle/power.wav'),
  snakeBoost: require('../../../../assets/audio/snakeBattle/boost.wav'),
  snakeCrash: require('../../../../assets/audio/snakeBattle/crash.wav'),
  snakeShield: require('../../../../assets/audio/snakeBattle/shield.wav'),
  engLow: require('../../../../assets/audio/racingCars/engineLow.wav'),
  engHigh: require('../../../../assets/audio/racingCars/engineHigh.wav'),
  skid: require('../../../../assets/audio/racingCars/skid.wav'),
  brake: require('../../../../assets/audio/racingCars/brake.wav'),
  nitro: require('../../../../assets/audio/racingCars/nitro.wav'),
  carCrash: require('../../../../assets/audio/racingCars/crash.wav'),
  lapDone: require('../../../../assets/audio/racingCars/lap.wav'),
  raceWin: require('../../../../assets/audio/racingCars/raceWin.wav'),
  kick: require('../../../../assets/audio/penaltyShootout/kick.wav'),
  kickPower: require('../../../../assets/audio/penaltyShootout/kickPower.wav'),
  goalPost: require('../../../../assets/audio/penaltyShootout/post.wav'),
  crossbar: require('../../../../assets/audio/penaltyShootout/bar.wav'),
  keeperSave: require('../../../../assets/audio/penaltyShootout/save.wav'),
  netHit: require('../../../../assets/audio/penaltyShootout/net.wav'),
  goalCheer: require('../../../../assets/audio/penaltyShootout/goal.wav'),
  missGroan: require('../../../../assets/audio/penaltyShootout/miss.wav'),
  whistle: require('../../../../assets/audio/penaltyShootout/whistle.wav'),
  crowd: require('../../../../assets/audio/penaltyShootout/crowd.wav'),
  bbRelease: require('../../../../assets/audio/basketballShoot/release.wav'),
  bbBounce: require('../../../../assets/audio/basketballShoot/bounce.wav'),
  bbRim: require('../../../../assets/audio/basketballShoot/rim.wav'),
  bbBackboard: require('../../../../assets/audio/basketballShoot/backboard.wav'),
  bbSwish: require('../../../../assets/audio/basketballShoot/swish.wav'),
  bbBasket: require('../../../../assets/audio/basketballShoot/basket.wav'),
  bbMiss: require('../../../../assets/audio/basketballShoot/miss.wav'),
  bbCombo: require('../../../../assets/audio/basketballShoot/combo.wav'),
  ttPlace: require('../../../../assets/audio/ticTacToe/place.wav'),
  ttInvalid: require('../../../../assets/audio/ticTacToe/invalid.wav'),
  ttTurn: require('../../../../assets/audio/ticTacToe/turn.wav'),
  ttWin: require('../../../../assets/audio/ticTacToe/win.wav'),
  ttDraw: require('../../../../assets/audio/ticTacToe/draw.wav'),
  ttVictory: require('../../../../assets/audio/ticTacToe/victory.wav'),
  cfSelect: require('../../../../assets/audio/connectFour/select.wav'),
  cfDrop: require('../../../../assets/audio/connectFour/drop.wav'),
  cfLand: require('../../../../assets/audio/connectFour/land.wav'),
  cfInvalid: require('../../../../assets/audio/connectFour/invalid.wav'),
  cfWin: require('../../../../assets/audio/connectFour/win.wav'),
  cfVictory: require('../../../../assets/audio/connectFour/victory.wav'),
  grStone: require('../../../../assets/audio/fiveInARow/stone.wav'),
  grInvalid: require('../../../../assets/audio/fiveInARow/invalid.wav'),
  grThreat: require('../../../../assets/audio/fiveInARow/threat.wav'),
  grWin: require('../../../../assets/audio/fiveInARow/win.wav'),
  grDraw: require('../../../../assets/audio/fiveInARow/draw.wav'),
  grVictory: require('../../../../assets/audio/fiveInARow/victory.wav'),
  boardTimeout: require('../../../../assets/audio/boardGames/timeout.wav'),
  boardTick: require('../../../../assets/audio/boardGames/tick.wav'),
  stSelect: require('../../../../assets/audio/strategy/select.wav'),
  stMove1: require('../../../../assets/audio/strategy/move1.wav'),
  stMove2: require('../../../../assets/audio/strategy/move2.wav'),
  stMove3: require('../../../../assets/audio/strategy/move3.wav'),
  stCapture: require('../../../../assets/audio/strategy/capture.wav'),
  stCastle: require('../../../../assets/audio/strategy/castle.wav'),
  stCheck: require('../../../../assets/audio/strategy/check.wav'),
  stPromote: require('../../../../assets/audio/strategy/promote.wav'),
  stMulti: require('../../../../assets/audio/strategy/multi.wav'),
  stKing: require('../../../../assets/audio/strategy/king.wav'),
  stMate: require('../../../../assets/audio/strategy/mate.wav'),
  plCue: require('../../../../assets/audio/pool/cue.wav'),
  plBallA: require('../../../../assets/audio/pool/ballA.wav'),
  plBallB: require('../../../../assets/audio/pool/ballB.wav'),
  plBallC: require('../../../../assets/audio/pool/ballC.wav'),
  plBreak: require('../../../../assets/audio/pool/break.wav'),
  plCushionA: require('../../../../assets/audio/pool/cushionA.wav'),
  plCushionB: require('../../../../assets/audio/pool/cushionB.wav'),
  plPocketA: require('../../../../assets/audio/pool/pocketA.wav'),
  plPocketB: require('../../../../assets/audio/pool/pocketB.wav'),
  plPlace: require('../../../../assets/audio/pool/place.wav'),
  plFoul: require('../../../../assets/audio/pool/foul.wav'),
  plTurn: require('../../../../assets/audio/pool/turn.wav'),
  glPutt: require('../../../../assets/audio/miniGolf/putt.wav'),
  glWallA: require('../../../../assets/audio/miniGolf/wallA.wav'),
  glWallB: require('../../../../assets/audio/miniGolf/wallB.wav'),
  glBumper: require('../../../../assets/audio/miniGolf/bumper.wav'),
  glSand: require('../../../../assets/audio/miniGolf/sand.wav'),
  glSplash: require('../../../../assets/audio/miniGolf/splash.wav'),
  glHole: require('../../../../assets/audio/miniGolf/hole.wav'),
  glLip: require('../../../../assets/audio/miniGolf/lip.wav'),
  glWhoosh: require('../../../../assets/audio/miniGolf/whoosh.wav'),
  glBirdie: require('../../../../assets/audio/miniGolf/birdie.wav'),
  glEagle: require('../../../../assets/audio/miniGolf/eagle.wav'),
  glAce: require('../../../../assets/audio/miniGolf/ace.wav'),
  glCourse: require('../../../../assets/audio/miniGolf/course.wav'),
  mmSelect: require('../../../../assets/audio/memory/select.wav'),
  mmFlip: require('../../../../assets/audio/memory/flip.wav'),
  mmMatch: require('../../../../assets/audio/memory/match.wav'),
  mmMiss: require('../../../../assets/audio/memory/miss.wav'),
  mmCombo: require('../../../../assets/audio/memory/combo.wav'),
  mmDone: require('../../../../assets/audio/memory/done.wav'),
  rpSelect: require('../../../../assets/audio/rps/select.wav'),
  rpLock: require('../../../../assets/audio/rps/lock.wav'),
  rpBeat: require('../../../../assets/audio/rps/beat.wav'),
  rpReveal: require('../../../../assets/audio/rps/reveal.wav'),
  rpRock: require('../../../../assets/audio/rps/rock.wav'),
  rpPaper: require('../../../../assets/audio/rps/paper.wav'),
  rpScissors: require('../../../../assets/audio/rps/scissors.wav'),
  rpDraw: require('../../../../assets/audio/rps/draw.wav'),
  rpRoundWin: require('../../../../assets/audio/rps/roundwin.wav'),
  rpMatchWin: require('../../../../assets/audio/rps/matchwin.wav'),
  qtReady: require('../../../../assets/audio/quickTap/ready.wav'),
  qtGo: require('../../../../assets/audio/quickTap/go.wav'),
  qtTap: require('../../../../assets/audio/quickTap/tap.wav'),
  qtBad: require('../../../../assets/audio/quickTap/bad.wav'),
  qtHit: require('../../../../assets/audio/quickTap/hit.wav'),
  qtCombo: require('../../../../assets/audio/quickTap/combo.wav'),
  qtPerfect: require('../../../../assets/audio/quickTap/perfect.wav'),
  qtFalse: require('../../../../assets/audio/quickTap/false.wav'),
  qtRound: require('../../../../assets/audio/quickTap/round.wav'),
  qtTick: require('../../../../assets/audio/quickTap/tick.wav'),
};

/** Web Audio via react-native-audio-api. Loaded lazily; every call is failure-tolerant so audio can never crash a match. */
export function createNativeBackend(): AudioBackend | null {
  try {
    const api = require('react-native-audio-api');
    const ctx = new api.AudioContext();
    let live = 0;
    return {
      decode: source => ctx.decodeAudioData(source),
      play: (buffer, gain, rate) => {
        if (live >= 12) return; // hard cap on simultaneous voices
        const src = ctx.createBufferSource();
        const g = ctx.createGain();
        src.buffer = buffer;
        src.playbackRate.value = rate;
        g.gain.value = gain;
        src.connect(g);
        g.connect(ctx.destination);
        live++;
        src.onEnded = () => { live = Math.max(0, live - 1); };
        src.start();
      },
      playLoop: (buffer, gain) => {
        const src = ctx.createBufferSource();
        const g = ctx.createGain();
        src.buffer = buffer;
        src.loop = true;
        g.gain.value = gain;
        src.connect(g);
        g.connect(ctx.destination);
        src.start();
        const stop: LoopStop = () => { try { src.stop(); } catch { /* already stopped */ } };
        stop.setGain = (v: number) => { try { g.gain.value = v; } catch { /* ignore */ } };
        stop.setRate = (r: number) => { try { src.playbackRate.value = r; } catch { /* ignore */ } };
        return stop;
      },
      suspend: () => { void ctx.suspend(); },
      resume: () => { void ctx.resume(); },
      close: () => { try { void ctx.close(); } catch { /* already closed */ } },
    };
  } catch {
    return null;
  }
}

/**
 * Decodes every effect once and plays them as short fire-and-forget voices. `play` never blocks and does nothing
 * until preloading has finished, so a slow decode can only ever delay sound, not gameplay.
 */
export class SoundEngine {
  private buffers = new Map<SoundId, unknown>();
  private loading: Promise<void> | null = null;
  private disposed = false;

  constructor(private readonly backend: AudioBackend | null = createNativeBackend(), private readonly sources: Record<SoundId, number> = SOUND_SOURCES) {}

  get ready(): boolean { return this.buffers.size === SOUND_IDS.length; }
  get available(): boolean { return this.backend !== null; }

  preload(): Promise<void> {
    if (this.loading) return this.loading;
    const backend = this.backend;
    if (!backend) return (this.loading = Promise.resolve());
    this.loading = Promise.all(SOUND_IDS.map(async id => {
      try {
        const buf = await backend.decode(this.sources[id]);
        if (buf && !this.disposed) this.buffers.set(id, buf);
      } catch { /* a missing or undecodable file only silences that effect */ }
    })).then(() => undefined);
    return this.loading;
  }

  play(id: SoundId, volume = 1, rate = 1): void {
    if (this.disposed || !this.backend) return;
    const buf = this.buffers.get(id);
    if (!buf) return;
    const v = Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 1;
    const gain = SOUND_BASE_GAIN[id] * (0.25 + 0.75 * v);
    try { this.backend.play(buf, gain, rate); } catch { /* ignore a failed voice */ }
  }

  /** Starts a looping sound (e.g. a spinning hum). Returns a stop function that is safe to call more than once. */
  loop(id: SoundId, volume = 1): LoopStop {
    const none: LoopStop = () => undefined;
    if (this.disposed || !this.backend?.playLoop) return none;
    const buf = this.buffers.get(id);
    if (!buf) return none;
    const gainFor = (v: number): number => SOUND_BASE_GAIN[id] * (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
    let inner: LoopStop | null = null;
    try { inner = this.backend.playLoop(buf, gainFor(volume)); } catch { inner = null; }
    const handle: LoopStop = () => { const f = inner; inner = null; if (f) { try { f(); } catch { /* ignore */ } } };
    handle.setGain = (v: number) => { try { inner?.setGain?.(gainFor(v)); } catch { /* ignore */ } };
    handle.setRate = (r: number) => { try { if (Number.isFinite(r)) inner?.setRate?.(Math.min(2, Math.max(0.5, r))); } catch { /* ignore */ } };
    return handle;
  }

  suspend(): void { try { this.backend?.suspend(); } catch { /* ignore */ } }
  resume(): void { try { this.backend?.resume(); } catch { /* ignore */ } }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.buffers.clear();
    try { this.backend?.close(); } catch { /* ignore */ }
  }
}

let shared: SoundEngine | null = null;

/** One engine for the whole app: decoding 14 small files once, instead of once per match. */
export function getSoundEngine(): SoundEngine {
  if (!shared) { shared = new SoundEngine(); void shared.preload(); }
  return shared;
}

export function resetSoundEngineForTests(): void { shared?.dispose(); shared = null; }
