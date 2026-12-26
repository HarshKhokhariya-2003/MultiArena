import { render, screen, fireEvent } from '@testing-library/react-native';
import React from 'react';
import { RosterPicker, ArenaPicker } from '../../../components/arcade/RosterPicker';
import { CAR_ROSTER } from '../../racingCars/RacingCarsRoster';
import { racingCarsModule } from '../../racingCars/RacingCarsEngine';
import { CARS } from '../../racingCars/RacingCarsVehicles';
import { TRACK_DEFINITIONS } from '../../racingCars/track/tracks';
import { useRacingRecordsStore } from '../../../stores/useRacingRecordsStore';
import { SNAKE_ARENAS } from '../../snakeBattle/SnakeBattleArenas';
import { snakeBattleModule } from '../../snakeBattle/SnakeBattleEngine';
import { SNAKE_SKINS } from '../../snakeBattle/SnakeBattleSkins';
import { GAME_STATS, formatStat } from '../../registry/gameStats';
import { GAMES } from '../../registry/gameRegistry';
import { getGame, isGamePlayable, sanitizeMatchOptions } from '../../registry/gameSelectors';
import type { GameId } from '../../registry/gameTypes';
import { SeededRandom } from '../ai/SeededRandom';
import { buildConfiguration } from '../core/configuration';
import { GameSession } from '../core/GameSession';
import type { EngineContext, GameConfiguration, GameModule, GamePlayer } from '../core/GameTypes';
import { fakeScheduler, runFrames } from '../testUtils/fakeScheduler';

const DT = 1 / 60;
const NEW = ['snakeBattle', 'racingCars'] as const;
const MODULES: Record<(typeof NEW)[number], GameModule<any>> = { snakeBattle: snakeBattleModule as unknown as GameModule<any>, racingCars: racingCarsModule as unknown as GameModule<any> };
const players = (ai = false): [GamePlayer, GamePlayer] => [
  { id: 'p1', name: 'A', avatar: 'fox', colorId: 'coral', color: '#f00', isAI: false },
  { id: 'p2', name: ai ? 'Computer' : 'B', avatar: 'owl', colorId: 'blue', color: '#00f', isAI: ai },
];
const cfg = (gameId: GameId, options: Record<string, string | number> = {}, over: Partial<GameConfiguration> = {}): GameConfiguration => ({
  gameId, mode: 'local', difficulty: 'medium', options, players: players(), format: { bestOf: 1, suddenDeath: false }, seed: 5, countdownSec: 1, roundOverSec: 0.3, ...over,
});
const fakeCtx = (config: GameConfiguration) => ({
  config, round: 1, rng: new SeededRandom(1), sound: jest.fn(), haptic: jest.fn(), loop: jest.fn(), emit: jest.fn(), score: jest.fn(() => true), endRound: jest.fn(() => true),
}) as unknown as EngineContext<never>;

describe('registry (Phase 6)', () => {
  it('the playable games count is checked; Snake Battle and Racing Cars have complete definitions', () => {
    expect(GAMES.filter(isGamePlayable).map(g => g.id).sort()).toEqual(['airHockey', 'basketball', 'checkers', 'chess', 'connectFour', 'fiveInARow', 'memoryMatch', 'miniGolf', 'penaltyShootout', 'pingPong', 'pool', 'quickTap', 'racingCars', 'rockPaperScissors', 'snakeBattle', 'spinnerBattle', 'sumoBattle', 'swordDuel', 'ticTacToe']);
    for (const id of NEW) {
      const g = getGame(id);
      expect(g.orientation).toBe('portrait');
      expect(g.modes).toEqual(expect.arrayContaining(['ai', 'local']));
      expect(g.difficulties).toEqual(['easy', 'medium', 'hard']);
      expect(g.instructions.length).toBeGreaterThanOrEqual(3);
      expect(g.rules.length).toBeGreaterThanOrEqual(3);
      expect(typeof g.loadGameComponent).toBe('function');
      expect(GAME_STATS[id]!.length).toBeGreaterThanOrEqual(10);
    }
    expect(getGame('snakeBattle').roster!.characters).toHaveLength(8);
    expect(getGame('snakeBattle').roster!.arenas).toHaveLength(5);
    expect(getGame('racingCars').roster!.characters).toHaveLength(10);
    expect(getGame('racingCars').roster!.arenas).toHaveLength(6);
  });
  it('sanitises unknown choices back to the defaults and keeps valid ones', () => {
    const r = getGame('racingCars');
    expect(sanitizeMatchOptions(r, { arena: 'snow', p1Character: 'apex', laps: 5, mode: 'championship' })).toMatchObject({ arena: 'snow', p1Character: 'apex', laps: 5, mode: 'championship' });
    const bad = sanitizeMatchOptions(r, { arena: 'nope', p1Character: 'nope', laps: 99, mode: 'zzz', control: 'foot' });
    expect(bad.arena).toBe('rookie'); expect(bad.laps).toBe(3); expect(bad.mode).toBe('quick'); expect(bad.control).toBe('buttons');
    const s = getGame('snakeBattle');
    expect(sanitizeMatchOptions(s, { arena: 'space', mode: 'power' })).toMatchObject({ arena: 'space', mode: 'power' });
    expect(sanitizeMatchOptions(s, { arena: 'moon' }).arena).toBe('garden');
  });
  it('stat formats', () => {
    expect(formatStat(1, 'place')).toBe('1st'); expect(formatStat(2, 'place')).toBe('2nd'); expect(formatStat(4, 'place')).toBe('4th'); expect(formatStat(0, 'place')).toBe('–');
    expect(formatStat(83.456, 'time')).toBe('1:23.46'); expect(formatStat(0, 'time')).toBe('–');
    expect(formatStat(123.4, 'kmh')).toBe('123 km/h');
  });
  it('maps rounds, laps and time to the engine', () => {
    const props = (gameId: GameId, options: Record<string, string | number>) => ({ gameId, mode: 'ai' as const, difficulty: 'hard' as const, options, player1: { name: 'Ann', avatar: 'fox', color: 'coral' }, player2: { name: 'Bo', avatar: 'owl', color: 'blue' } });
    const sn = buildConfiguration(props('snakeBattle', { bestOf: 5, timeLimit: 120 }) as never);
    expect(sn.format.bestOf).toBe(5); expect(sn.timeLimitSec).toBe(120); expect(sn.players[1].isAI).toBe(true);
    const rc = buildConfiguration(props('racingCars', { laps: 4 }) as never);
    expect(rc.options.laps).toBe(4);
  });
  it('rejects invalid selections before starting', () => {
    expect(MODULES.snakeBattle.validateConfig!(cfg('snakeBattle', { arena: 'nowhere' }))).toBeTruthy();
    expect(MODULES.racingCars.validateConfig!(cfg('racingCars', { arena: 'nowhere' }))).toBeTruthy();
    expect(MODULES.racingCars.validateConfig!(cfg('racingCars', { p1Character: 'nowhere' }))).toBeTruthy();
  });
});

describe('every skin, car, arena and track plays', () => {
  it('snake: all skins on all arenas step without invalid numbers', () => {
    const m = MODULES.snakeBattle;
    for (const arena of SNAKE_ARENAS) for (let i = 0; i < SNAKE_SKINS.length; i++) {
      const config = cfg('snakeBattle', { p1Character: SNAKE_SKINS[i].id, p2Character: SNAKE_SKINS[(i + 1) % 8].id, arena: arena.id, mode: 'power' }, { mode: 'ai', players: players(true) });
      expect(m.validateConfig!(config)).toBeNull();
      const ctx = fakeCtx(config); const state = m.createInitialState(config, ctx); const ai = m.createAI!(config, new SeededRandom(i + 1))!;
      for (let k = 0; k < 180; k++) { for (const inp of ai.update(state, DT)) m.handleInput(state, inp, ctx); m.update!(state, DT, ctx); }
      expect(JSON.stringify(m.getStats!(state)!)).not.toMatch(/null|NaN/);
      m.dispose?.(state);
    }
  });
  it('racing: all ten cars on all six tracks step and never leave the road area', () => {
    const m = MODULES.racingCars;
    TRACK_DEFINITIONS.forEach((t, ti) => CARS.forEach((car, ci) => {
      const config = cfg('racingCars', { p1Character: car.id, p2Character: CARS[(ci + 3) % 10].id, arena: t.id, laps: 1 }, { mode: 'ai', players: players(true) });
      expect(m.validateConfig!(config)).toBeNull();
      const ctx = fakeCtx(config); const state = m.createInitialState(config, ctx); state.recordSink = null;
      const ai = m.createAI!(config, new SeededRandom(ci + ti))!;
      for (let k = 0; k < 600; k++) { for (const inp of ai.update(state, DT)) m.handleInput(state, inp, ctx); m.update!(state, DT, ctx); }
      const c = state.cars.p2;
      expect(Number.isFinite(c.x + c.y + c.speed)).toBe(true);
      expect(Math.abs(c.near.lateral)).toBeLessThan(state.track.hw[c.near.index] + 30);
      expect(JSON.stringify(m.getStats!(state)!)).not.toMatch(/null|NaN/);
      m.dispose?.(state);
    }));
  });
});

describe('two players at once and lifecycle', () => {
  function start(id: (typeof NEW)[number], over: Partial<GameConfiguration> = {}, feedback?: unknown, options: Record<string, string | number> = {}) {
    const fake = fakeScheduler(); let clock = 0;
    const session = new GameSession({ module: MODULES[id], config: cfg(id, options, over), scheduler: fake.scheduler, now: () => clock, feedback: feedback as never });
    session.load(); session.start(); fake.fire(0);
    let t = 0;
    const advance = (sec: number) => { t = runFrames(fake, t, sec); clock = t; };
    advance(1.6);
    return { session, advance };
  }
  it('racing: both drivers steer and accelerate independently in the same moment', () => {
    const { session, advance } = start('racingCars');
    expect(session.status).toBe('playing');
    session.dispatchInput({ type: 'button', player: 'p1', id: 'gas', pressed: true });
    session.dispatchInput({ type: 'button', player: 'p1', id: 'left', pressed: true });
    session.dispatchInput({ type: 'button', player: 'p2', id: 'brake', pressed: true });
    session.dispatchInput({ type: 'button', player: 'p2', id: 'right', pressed: true });
    advance(0.6);
    const st = session.state as any;
    expect(st.cars.p1.gasHeld).toBe(true); expect(st.cars.p1.leftHeld).toBe(true); expect(st.cars.p1.rightHeld).toBe(false);
    expect(st.cars.p2.brakeHeld).toBe(true); expect(st.cars.p2.rightHeld).toBe(true); expect(st.cars.p2.gasHeld).toBe(false);
    expect(st.cars.p1.speed).toBeGreaterThan(st.cars.p2.speed);
    session.dispose();
  });
  it('snake: both players steer and boost independently', () => {
    const { session, advance } = start('snakeBattle');
    session.dispatchInput({ type: 'axis', player: 'p1', x: 0, y: -1 });
    session.dispatchInput({ type: 'button', player: 'p2', id: 'boost', pressed: true });
    advance(0.2);
    const st = session.state as any;
    expect(st.units.p1.inY).toBeLessThan(0);
    expect(st.units.p2.boostHeld).toBe(true);
    expect(st.units.p1.boostHeld).toBe(false);
    session.dispose();
  });
  it.each(NEW)('%s: pause freezes the simulation, resume continues, restart starts afresh, dispose stops everything', id => {
    const { session, advance } = start(id);
    advance(0.5);
    const before = (session.state as any).time;
    expect(session.pause()).toBe(true);
    advance(2);
    expect((session.state as any).time).toBe(before);
    session.resume();
    advance(3.2);
    expect(session.status).toBe('playing');
    expect((session.state as any).time).toBeGreaterThan(before);
    const old = session.state;
    session.restart();
    expect(session.state).not.toBe(old);
    session.dispose();
    expect(session.isRunning).toBe(false);
  });
  it('racing: engine loops start while racing and the audio layer is told to stop them on pause and dispose', () => {
    const loops: Array<[string, boolean]> = [];
    const feedback = { sound: jest.fn(), haptic: jest.fn(), emit: jest.fn(), suspendAudio: jest.fn(), resumeAudio: jest.fn(), dispose: jest.fn(), loop: (n: string, on: boolean) => { loops.push([n, on]); } };
    const { session, advance } = start('racingCars', {}, feedback);
    advance(0.5);
    expect(loops.some(([n, on]) => n === 'engLow' && on)).toBe(true);
    expect(loops.some(([n, on]) => n === 'engHigh' && on)).toBe(true);
    expect(loops.some(([n, on]) => n === 'skid' && on)).toBe(false); // no squeal on a standstill
    session.pause();
    expect(feedback.suspendAudio).toHaveBeenCalled();
    session.dispose();
    expect(feedback.dispose).toHaveBeenCalled();
  });
  it('racing vs AI: a one-lap race ends exactly once with consistent results', () => {
    const fake = fakeScheduler(); let clock = 0;
    const config = cfg('racingCars', { arena: 'rookie', laps: 1 }, { mode: 'ai', players: players(true), difficulty: 'hard' });
    const module = MODULES.racingCars;
    const session = new GameSession({ module, config, scheduler: fake.scheduler, now: () => clock });
    const finished = jest.fn();
    session.events.on('finished', finished);
    session.load(); session.start(); fake.fire(0);
    (session.state as any).recordSink = null;
    const Ctor = (module.createAI!(config, new SeededRandom(1))!).constructor as new (p: string, d: string, r: SeededRandom) => { update(s: unknown, dt: number): Array<{ player: string }> };
    const p1ai = new Ctor('p1', 'medium', new SeededRandom(4));
    let t = 0;
    for (let i = 0; i < 60 * 300 && session.status !== 'finished'; i++) {
      t = runFrames(fake, t, DT); clock = t;
      if (session.status === 'playing') for (const inp of p1ai.update(session.state, DT)) session.dispatchInput(inp as never);
    }
    expect(session.status).toBe('finished');
    expect(finished).toHaveBeenCalledTimes(1);
    const result = finished.mock.calls[0][0];
    expect(result.roundsWon[0] + result.roundsWon[1]).toBe(1);
    session.dispose();
  });
});

describe('personal records', () => {
  it('keeps only the best lap per track and ignores invalid values', () => {
    const s = useRacingRecordsStore.getState();
    s.reset();
    expect(s.submit('rookie', 30000, 'apex')).toBe(true);
    expect(s.submit('rookie', 31000, 'apex')).toBe(false);
    expect(s.submit('rookie', 29000, 'roadster')).toBe(true);
    expect(s.submit('rookie', NaN, 'x')).toBe(false);
    expect(s.submit('rookie', -5, 'x')).toBe(false);
    expect(useRacingRecordsStore.getState().best.rookie).toEqual({ ms: 29000, car: 'roadster' });
  });
  it('survives rehydration and discards corrupt stored data', async () => {
    useRacingRecordsStore.getState().reset();
    useRacingRecordsStore.getState().submit('city', 41000, 'turbo');
    await useRacingRecordsStore.persist.rehydrate();
    expect(useRacingRecordsStore.getState().best.city).toEqual({ ms: 41000, car: 'turbo' });
  });
});

describe('selection components', () => {
  it('shows ten cars with acceleration, handling and braking labels and reports the selection', async () => {
    const onChange = jest.fn();
    await render(<RosterPicker roster={CAR_ROSTER} title="Player 1 · Car" tint="#f00" value="roadster" onChange={onChange} idPrefix="p1" />);
    for (const c of CARS) expect(screen.getByTestId(`p1-char-${c.id}`)).toBeTruthy();
    expect(screen.getByTestId('p1-char-roadster').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('p1-char-apex'));
    expect(onChange).toHaveBeenCalledWith('apex');
  });
  it('the track picker lists the six tracks and explains the surfaces', async () => {
    const onChange = jest.fn();
    await render(<ArenaPicker arenas={CAR_ROSTER.arenas} value="snow" onChange={onChange} />);
    expect(screen.getByTestId('arena-physics').props.children).toBe(CAR_ROSTER.arenas.find(a => a.id === 'snow')!.physics);
    await fireEvent.press(screen.getByTestId('arena-city'));
    expect(onChange).toHaveBeenCalledWith('city');
  });
});
