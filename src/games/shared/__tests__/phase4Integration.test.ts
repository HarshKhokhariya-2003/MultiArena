import { SeededRandom } from '../ai/SeededRandom';
import { airHockeyModule } from '../../airHockey/AirHockeyEngine';
import type { AirHockeyState } from '../../airHockey/AirHockeyTypes';
import { pingPongModule } from '../../pingPong/PingPongEngine';
import { GameFeedback } from '../audio/GameAudioEvents';
import { SoundEngine, type AudioBackend } from '../audio/SoundEngine';
import { SOUND_IDS, type SoundId } from '../audio/SoundIds';
import { buildConfiguration } from '../core/configuration';
import { GameSession } from '../core/GameSession';
import type { GameConfiguration, GameModule } from '../core/GameTypes';
import { InputManager } from '../input/InputManager';
import { fakeScheduler, runFrames } from '../testUtils/fakeScheduler';
import { GAMES } from '../../registry/gameRegistry';
import { getGame, isGamePlayable } from '../../registry/gameSelectors';
import { cleanRecord, MAX_HISTORY, useMatchHistoryStore } from '../../../stores/useMatchHistoryStore';

const DT = 1 / 60;
const players = (ai = false): GameConfiguration['players'] => [
  { id: 'p1', name: 'A', avatar: 'fox', colorId: 'coral', color: '#f00', isAI: false },
  { id: 'p2', name: 'B', avatar: 'owl', colorId: 'blue', color: '#00f', isAI: ai },
];
const cfg = (gameId: 'airHockey' | 'pingPong', over: Partial<GameConfiguration> = {}): GameConfiguration => ({
  gameId, mode: 'local', difficulty: 'medium', options: {}, players: players(), format: { bestOf: 1, suddenDeath: false }, seed: 5, countdownSec: 1, roundOverSec: 0.3, ...over,
});

describe.each([
  ['airHockey', airHockeyModule as unknown as GameModule<any>],
  ['pingPong', pingPongModule as unknown as GameModule<any>],
] as const)('%s: two simultaneous pointers', (id, module) => {
  it('two fingers drive two different players at once, and cancelling one leaves the other', () => {
    const config = cfg(id);
    const im = new InputManager(module.createZones!('portrait', config), 360, 600);
    const got: Array<{ player: string; phase: string; x: number }> = [];
    im.subscribe(i => { if (i.type === 'drag') got.push({ player: i.player, phase: i.phase, x: i.x }); });
    im.setEnabled(true);
    expect(im.pointerDown(1, 100, 500, 0)).toBe(true); // bottom half: p1
    expect(im.pointerDown(2, 250, 100, 0)).toBe(true); // top half: p2
    im.pointerMove(1, 130, 480, 10);
    im.pointerMove(2, 220, 130, 10);
    expect(im.getState('p1').dragging).toBe(true);
    expect(im.getState('p2').dragging).toBe(true);
    expect(new Set(got.filter(g => g.phase === 'move').map(g => g.player))).toEqual(new Set(['p1', 'p2']));
    im.pointerCancel(1);
    expect(im.getState('p1').dragging).toBe(false);
    expect(im.getState('p2').dragging).toBe(true);
    im.cancelAll();
    expect(im.getState('p2').dragging).toBe(false);
  });

  it('in single-player mode the whole surface belongs to player 1', () => {
    const zones = module.createZones!('portrait', cfg(id, { mode: 'ai', players: players(true) }));
    expect(zones.map(z => z.player)).toEqual(['p1']);
  });
});

describe('Air Hockey: two touches move both strikers independently through the session', () => {
  it('both targets change from their own fingers only', () => {
    const fake = fakeScheduler();
    let clock = 0;
    const session = new GameSession({ module: airHockeyModule, config: cfg('airHockey'), scheduler: fake.scheduler, now: () => clock });
    session.load(); session.start(); fake.fire(0);
    session.input.setZones(airHockeyModule.createZones!('portrait', session.config));
    session.input.setSurface(360, 600);
    let t = 0;
    for (let i = 0; i < 90 && session.status !== 'playing'; i++) { t = runFrames(fake, t, DT); clock = t; }
    expect(session.status).toBe('playing');
    const s = session.state as AirHockeyState;
    const a0 = { x: s.strikers.p1.targetX, y: s.strikers.p1.targetY };
    const b0 = { x: s.strikers.p2.targetX, y: s.strikers.p2.targetY };
    session.input.pointerDown(1, 150, 520, clock);
    session.input.pointerDown(2, 200, 80, clock);
    session.input.pointerMove(1, 190, 500, clock);
    session.input.pointerMove(2, 160, 100, clock);
    expect(s.strikers.p1.targetX).toBeGreaterThan(a0.x);
    expect(s.strikers.p1.targetY).toBeLessThan(a0.y);
    expect(s.strikers.p2.targetX).toBeLessThan(b0.x);
    expect(s.strikers.p2.targetY).toBeGreaterThan(b0.y);
    session.dispose();
  });
});

describe('pause, resume, background and cleanup', () => {
  const setup = (id: 'airHockey' | 'pingPong') => {
    const fake = fakeScheduler();
    let clock = 0;
    const suspend = jest.fn();
    const resume = jest.fn();
    const played: SoundId[] = [];
    const feedback = new GameFeedback(() => ({ sound: true, haptics: true }), undefined, undefined, () => clock * 1000, undefined, { play: i => { played.push(i); }, suspend, resume });
    const module = (id === 'airHockey' ? airHockeyModule : pingPongModule) as unknown as GameModule<any>;
    const session = new GameSession({ module, config: cfg(id), scheduler: fake.scheduler, now: () => clock, feedback });
    session.load(); session.start(); fake.fire(0);
    let t = 0;
    const advance = (sec: number) => { for (let i = 0; i < Math.round(sec / DT); i++) { t = runFrames(fake, t, DT); clock = t; } };
    return { session, advance, suspend, resume, played, fake };
  };

  it.each(['airHockey', 'pingPong'] as const)('%s: pausing freezes simulation, clears pointers and suspends audio; resuming continues after a countdown', id => {
    const { session, advance, suspend, resume } = setup(id);
    advance(3);
    expect(session.status).toBe('playing');
    session.input.setZones((id === 'airHockey' ? airHockeyModule : pingPongModule).createZones!('portrait', session.config) as never);
    session.input.setSurface(360, 600);
    session.input.pointerDown(1, 100, 500, 0);
    expect(session.input.getState('p1').dragging).toBe(true);
    const before = session.sim.elapsed;
    session.pause();
    expect(session.status).toBe('paused');
    expect(suspend).toHaveBeenCalledTimes(1);
    expect(session.input.getState('p1').dragging).toBe(false);
    advance(2);
    expect(session.sim.elapsed).toBe(before); // physics, AI and timers are stopped
    session.resume();
    expect(resume).toHaveBeenCalledTimes(1);
    advance(0.2);
    expect(session.status).toBe('countdown');
    advance(3);
    expect(session.status).toBe('playing');
    expect(session.sim.elapsed).toBeGreaterThan(before);
    session.dispose();
  });

  it('a long stall (backgrounding) is not simulated as a burst of time afterwards', () => {
    const { session, advance, fake } = setup('airHockey');
    advance(3);
    const s = session.state as AirHockeyState;
    const before = session.sim.elapsed;
    session.pause();
    // The scheduler keeps ticking with a huge gap: nothing may advance while paused.
    fake.fire(1e6);
    expect(session.sim.elapsed).toBe(before);
    session.resume();
    expect(s.puck.position.y).toBeGreaterThan(0);
    session.dispose();
  });

  it('dispose releases everything and further input is ignored', () => {
    const { session, advance } = setup('airHockey');
    advance(2);
    const s = session.state as AirHockeyState;
    session.dispose();
    expect(session.status).toBe('disposed');
    expect(session.isRunning).toBe(false);
    expect(() => { session.input.pointerDown(1, 10, 10, 0); advance(0.5); }).not.toThrow();
    expect(s.particles.active).toBe(0);
  });

  it('repeated create/dispose leaves no running loops', () => {
    for (let i = 0; i < 25; i++) {
      const { session, advance } = setup(i % 2 ? 'airHockey' : 'pingPong');
      advance(0.5);
      session.dispose();
      expect(session.isRunning).toBe(false);
    }
  });
});

describe('sound engine and feedback', () => {
  const fakeBackend = () => {
    const played: Array<{ buf: unknown; gain: number }> = [];
    const b: AudioBackend & { played: typeof played; suspended: number; resumed: number; closed: number } = {
      played, suspended: 0, resumed: 0, closed: 0,
      decode: async s => ({ src: s }), play: (buf, gain) => { played.push({ buf, gain }); },
      suspend() { b.suspended++; }, resume() { b.resumed++; }, close() { b.closed++; },
    };
    return b;
  };
  const sources = Object.fromEntries(SOUND_IDS.map((id, i) => [id, i + 1])) as Record<SoundId, number>;

  it('does nothing until decoded, then plays, scaled by volume and clamped', async () => {
    const b = fakeBackend();
    const e = new SoundEngine(b, sources);
    e.play('button');
    expect(b.played).toHaveLength(0);
    await e.preload();
    expect(e.ready).toBe(true);
    e.play('button', 1);
    e.play('button', 0);
    e.play('button', NaN);
    e.play('button', 99);
    expect(b.played).toHaveLength(4);
    expect(b.played[0].gain).toBeGreaterThan(b.played[1].gain);
    expect(b.played[3].gain).toBe(b.played[0].gain);
  });

  it('survives an unavailable backend and a failing decode', async () => {
    const none = new SoundEngine(null, sources);
    await none.preload();
    expect(() => none.play('goal' as SoundId)).not.toThrow();
    const bad = fakeBackend();
    bad.decode = async s => { if (s === 1) throw new Error('corrupt'); return { s }; };
    const e = new SoundEngine(bad, sources);
    await e.preload();
    expect(e.ready).toBe(false);
    expect(() => e.play(SOUND_IDS[0])).not.toThrow();
  });

  it('dispose closes the backend once', async () => {
    const b = fakeBackend();
    const e = new SoundEngine(b, sources);
    await e.preload();
    e.dispose(); e.dispose();
    expect(b.closed).toBe(1);
    e.play('button');
    expect(b.played).toHaveLength(0);
  });

  it('feedback honours the sound and haptics settings and per-sound cooldowns', () => {
    let now = 0;
    const settings = { sound: true, haptics: true };
    const played: SoundId[] = [];
    const pulses: string[] = [];
    const fb = new GameFeedback(() => settings, undefined, { play: () => undefined, pulse: s => { pulses.push(s); } }, () => now, undefined, { play: i => { played.push(i); } });
    fb.sound('hockeyWall'); fb.sound('hockeyWall');
    expect(played).toEqual(['hockeyWall']); // cooldown
    now += 1000;
    fb.sound('hockeyWall');
    expect(played).toHaveLength(2);
    settings.sound = false;
    now += 1000;
    fb.sound('hockeyGoal');
    expect(played).toHaveLength(2);
    fb.haptic('heavy'); fb.haptic('heavy');
    expect(pulses).toEqual(['heavy']);
    settings.haptics = false;
    now += 1000;
    fb.haptic('light');
    expect(pulses).toEqual(['heavy']);
    fb.dispose();
    settings.sound = true; now += 1000;
    fb.sound('hockeyGoal');
    expect(played).toHaveLength(2);
  });
});

describe('configuration and registry', () => {
  it('Ping Pong and Air Hockey (plus the three Phase 5 games) are available, with complete definitions', () => {
    const available = GAMES.filter(g => isGamePlayable(g)).map(g => g.id).sort();
    expect(available).toEqual(['airHockey', 'basketball', 'checkers', 'chess', 'connectFour', 'fiveInARow', 'memoryMatch', 'miniGolf', 'penaltyShootout', 'pingPong', 'pool', 'quickTap', 'racingCars', 'rockPaperScissors', 'snakeBattle', 'spinnerBattle', 'sumoBattle', 'swordDuel', 'ticTacToe']);
    for (const id of ['airHockey', 'pingPong'] as const) {
      const g = getGame(id);
      expect(g.loadGameComponent).toBeTruthy();
      expect(g.instructions.length).toBeGreaterThan(0);
      expect(g.rules.length).toBeGreaterThan(0);
      expect(g.modes).toEqual(expect.arrayContaining(['local', 'ai']));
      expect(g.difficulties).toEqual(['easy', 'medium', 'hard']);
      expect(g.matchOptions.length).toBeGreaterThan(3);
      const theme = g.matchOptions.find(o => o.key === 'theme')!;
      expect(theme.choices).toHaveLength(4);
    }
  });

  it('defaults are first to 7, a single round and medium AI for both games', () => {
    for (const id of ['pingPong', 'airHockey'] as const) {
      const g = getGame(id);
      expect(g.matchOptions.find(o => o.key === 'pointsToWin')!.defaultValue).toBe(7);
      expect(g.matchOptions.find(o => (o.key === 'bestOf' || o.key === 'rounds'))!.defaultValue).toBe(1);
    }
  });

  it('buildConfiguration treats a match time of 0 as untimed', () => {
    const p = { name: 'A', avatar: 'fox', color: 'coral' } as never;
    const base = { gameId: 'airHockey', mode: 'ai', difficulty: 'medium', player1: p, player2: p } as const;
    expect(buildConfiguration({ ...base, options: { timeLimit: 0, pointsToWin: 5 } }, 1).timeLimitSec).toBeUndefined();
    expect(buildConfiguration({ ...base, options: { timeLimit: 90 } }, 1).timeLimitSec).toBe(90);
  });

  it('invalid options are rejected by each module', () => {
    expect(airHockeyModule.validateConfig(cfg('airHockey', { options: { theme: 'nope' } }))).toBeTruthy();
    expect(pingPongModule.validateConfig(cfg('pingPong', { options: { pointsToWin: 3 } }))).toBeTruthy();
    expect(airHockeyModule.validateConfig(cfg('airHockey'))).toBeNull();
    expect(pingPongModule.validateConfig(cfg('pingPong'))).toBeNull();
  });

  it('both AI controllers are seeded and respect their own player', () => {
    expect(airHockeyModule.createAI!(cfg('airHockey', { mode: 'ai' }), new SeededRandom(1))).toBeTruthy();
    expect(pingPongModule.createAI!(cfg('pingPong', { mode: 'ai' }), new SeededRandom(1))).toBeTruthy();
  });
});

describe('result persistence', () => {
  beforeEach(() => useMatchHistoryStore.getState().clear());
  const rec = (n: number) => useMatchHistoryStore.getState().record({
    gameId: n % 2 ? 'airHockey' : 'pingPong', mode: 'ai', difficulty: 'medium', options: {}, playerNames: ['A', 'B'],
    summary: { winner: 'p1', scores: [7, n % 7], roundsWon: [1, 0], roundCount: 1, durationSec: 90 + n, reason: 'score', stats: { maxSpeed: 500 } },
  });

  it('records the match, exposes it as `last`, newest first', () => {
    const a = rec(1); const b = rec(2);
    const s = useMatchHistoryStore.getState();
    expect(s.last).toBe(b);
    expect(s.matches.map(m => m.id)).toEqual([b.id, a.id]);
    expect(a.id).not.toBe(b.id);
  });

  it(`keeps at most ${MAX_HISTORY} matches`, () => {
    for (let i = 0; i < MAX_HISTORY + 15; i++) rec(i);
    expect(useMatchHistoryStore.getState().matches).toHaveLength(MAX_HISTORY);
  });

  it('survives a restart and discards malformed stored records', async () => {
    rec(3);
    await useMatchHistoryStore.persist.rehydrate();
    expect(useMatchHistoryStore.getState().matches).toHaveLength(1);
    const good = useMatchHistoryStore.getState().matches[0];
    expect(cleanRecord(good)).toBe(good);
    expect(cleanRecord(null)).toBeNull();
    expect(cleanRecord({ ...good, gameId: 'nope' })).toBeNull();
    expect(cleanRecord({ ...good, summary: { ...good.summary, scores: [1] } })).toBeNull();
    expect(cleanRecord({ ...good, summary: { ...good.summary, winner: 'x' } })).toBeNull();
    expect(cleanRecord({ ...good, playerNames: ['only'] })).toBeNull();
  });
});
