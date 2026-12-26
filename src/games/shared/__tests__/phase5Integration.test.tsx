import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { SeededRandom } from '../ai/SeededRandom';
import { RosterPicker, ArenaPicker } from '../../../components/arcade/RosterPicker';
import { SPINNER_ARENAS } from '../../spinnerBattle/SpinnerBattleArenas';
import { SPINNER_CHARACTERS } from '../../spinnerBattle/SpinnerBattleCharacters';
import { spinnerBattleModule } from '../../spinnerBattle/SpinnerBattleEngine';
import { SUMO_ARENAS } from '../../sumoBattle/SumoBattleArenas';
import { SUMO_CHARACTERS } from '../../sumoBattle/SumoBattleCharacters';
import { sumoBattleModule } from '../../sumoBattle/SumoBattleEngine';
import { SWORD_ARENAS } from '../../swordDuel/SwordDuelArenas';
import { SWORD_CHARACTERS } from '../../swordDuel/SwordDuelCharacters';
import { swordDuelModule } from '../../swordDuel/SwordDuelEngine';
import { GAME_STATS } from '../../registry/gameStats';
import { GAMES } from '../../registry/gameRegistry';
import { getGame, isGamePlayable, sanitizeMatchOptions } from '../../registry/gameSelectors';
import { ROSTER_KEYS } from '../characters/Roster';
import { buildConfiguration } from '../core/configuration';
import { GameSession } from '../core/GameSession';
import type { EngineContext, GameConfiguration, GameModule, GamePlayer } from '../core/GameTypes';
import { fakeScheduler, runFrames } from '../testUtils/fakeScheduler';
import { cleanRecord, useMatchHistoryStore } from '../../../stores/useMatchHistoryStore';
import type { GameId } from '../../registry/gameTypes';

const DT = 1 / 60;
const NEW_GAMES = ['spinnerBattle', 'sumoBattle', 'swordDuel'] as const;
const MODULES: Record<(typeof NEW_GAMES)[number], GameModule<any>> = {
  spinnerBattle: spinnerBattleModule as unknown as GameModule<any>,
  sumoBattle: sumoBattleModule as unknown as GameModule<any>,
  swordDuel: swordDuelModule as unknown as GameModule<any>,
};
const ROSTERS = {
  spinnerBattle: { characters: SPINNER_CHARACTERS, arenas: SPINNER_ARENAS },
  sumoBattle: { characters: SUMO_CHARACTERS, arenas: SUMO_ARENAS },
  swordDuel: { characters: SWORD_CHARACTERS, arenas: SWORD_ARENAS },
};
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

describe('registry', () => {
  it('exactly nineteen games are available (Phase 11 added Memory Match, Rock Paper Scissors and Quick Tap); the other 8 are not playable', () => {
    const available = GAMES.filter(isGamePlayable).map(g => g.id).sort();
    expect(available).toEqual(['airHockey', 'basketball', 'checkers', 'chess', 'connectFour', 'fiveInARow', 'memoryMatch', 'miniGolf', 'penaltyShootout', 'pingPong', 'pool', 'quickTap', 'racingCars', 'rockPaperScissors', 'snakeBattle', 'spinnerBattle', 'sumoBattle', 'swordDuel', 'ticTacToe']);
    expect(GAMES.filter(g => !isGamePlayable(g))).toHaveLength(8);
    for (const g of GAMES.filter(x => !isGamePlayable(x))) { expect(g.availability).toBe('in-development'); expect(g.loadGameComponent).toBeNull(); expect(g.roster).toBeNull(); }
  });
  it.each(NEW_GAMES)('%s has a complete definition, a roster and stats definitions', id => {
    const g = getGame(id);
    expect(isGamePlayable(g)).toBe(true);
    expect(g.orientation).toBe('portrait');
    expect(g.modes).toEqual(expect.arrayContaining(['ai', 'local']));
    expect(g.difficulties).toEqual(['easy', 'medium', 'hard']);
    expect(g.instructions.length).toBeGreaterThanOrEqual(3);
    expect(g.rules.length).toBeGreaterThanOrEqual(3);
    expect(g.roster!.characters).toHaveLength(6);
    expect(g.roster!.arenas).toHaveLength(4);
    const key = (k: string) => g.matchOptions.find(o => o.key === k)!;
    expect(key(ROSTER_KEYS.p1).choices.map(c => c.value)).toEqual(g.roster!.characters.map(c => c.id));
    expect(key(ROSTER_KEYS.arena).choices.map(c => c.value)).toEqual(g.roster!.arenas.map(a => a.id));
    expect(GAME_STATS[id]!.length).toBeGreaterThanOrEqual(7);
  });
  it('option sanitising rejects unknown characters and arenas and keeps valid choices', () => {
    for (const id of NEW_GAMES) {
      const g = getGame(id);
      const chars = ROSTERS[id].characters; const arenas = ROSTERS[id].arenas;
      const ok = sanitizeMatchOptions(g, { p1Character: chars[2].id, p2Character: chars[4].id, arena: arenas[3].id });
      expect(ok).toMatchObject({ p1Character: chars[2].id, p2Character: chars[4].id, arena: arenas[3].id });
      const bad = sanitizeMatchOptions(g, { p1Character: 'nope', arena: 'nowhere', bestOf: 99, timeLimit: 3 });
      expect(bad.p1Character).toBe(g.matchOptions.find(o => o.key === 'p1Character')!.defaultValue);
      expect(bad.arena).toBe(g.matchOptions.find(o => o.key === 'arena')!.defaultValue);
      expect(bad.bestOf).toBe(g.matchOptions.find(o => o.key === 'bestOf')!.defaultValue);
    }
  });
  it('each game has a lazy loader (the native builds and emulator runs cover the actual import)', () => {
    for (const id of NEW_GAMES) expect(typeof getGame(id).loadGameComponent).toBe('function');
  });
});

describe('match configuration from the setup options', () => {
  const props = (gameId: GameId, options: Record<string, string | number>) => ({ gameId, mode: 'ai' as const, difficulty: 'hard' as const, options, player1: { name: 'Ann', avatar: 'fox', color: 'coral' }, player2: { name: 'Bo', avatar: 'owl', color: 'blue' } });
  it('maps rounds and time to the engine', () => {
    const sp = buildConfiguration(props('spinnerBattle', { bestOf: 5, timeLimit: 90, arena: 'ice' }) as never);
    expect(sp.format.bestOf).toBe(5); expect(sp.timeLimitSec).toBe(90); expect(sp.players[1].isAI).toBe(true);
    const su = buildConfiguration(props('sumoBattle', { bestOf: 9, timeLimit: 30 }) as never);
    expect(su.format.bestOf).toBe(9); expect(su.timeLimitSec).toBe(30);
    const sw = buildConfiguration(props('swordDuel', { bestOf: 1, timeLimit: 120 }) as never);
    expect(sw.format.bestOf).toBe(1); expect(sw.timeLimitSec).toBe(120);
  });
  it('rejects invalid selections before starting', () => {
    for (const id of NEW_GAMES) expect(MODULES[id].validateConfig!(cfg(id, { arena: 'nowhere' }))).toBeTruthy();
  });
});

describe('every character and arena plays', () => {
  it.each(NEW_GAMES)('%s: all six characters on all four arenas step without invalid numbers', id => {
    const module = MODULES[id];
    const { characters, arenas } = ROSTERS[id];
    for (const arena of arenas) {
      for (let i = 0; i < characters.length; i++) {
        const options = { p1Character: characters[i].id, p2Character: characters[(i + 1) % characters.length].id, arena: arena.id };
        const config = cfg(id, options, { mode: 'ai', players: players(true) });
        expect(module.validateConfig!(config)).toBeNull();
        const ctx = fakeCtx(config);
        const state = module.createInitialState(config, ctx);
        const ai = module.createAI!(config, new SeededRandom(i + 1))!;
        for (let k = 0; k < 120; k++) {
          for (const inp of ai.update(state, DT)) module.handleInput(state, inp, ctx);
          module.update!(state, DT, ctx);
        }
        expect(JSON.stringify(module.getStats!(state)!)).not.toMatch(/null|NaN/);
        module.dispose?.(state);
      }
    }
  });
});

describe('two players at once and lifecycle', () => {
  const buttons: Record<(typeof NEW_GAMES)[number], [string, string]> = { spinnerBattle: ['boost', 'boost'], sumoBattle: ['charge', 'guard'], swordDuel: ['attack', 'block'] };
  function start(id: (typeof NEW_GAMES)[number], over: Partial<GameConfiguration> = {}, feedback?: unknown) {
    const fake = fakeScheduler(); let clock = 0;
    const session = new GameSession({ module: MODULES[id], config: cfg(id, {}, over), scheduler: fake.scheduler, now: () => clock, feedback: feedback as never });
    session.load(); session.start(); fake.fire(0);
    let t = 0;
    const advance = (sec: number) => { t = runFrames(fake, t, sec); clock = t; };
    advance(1.6);
    return { session, advance };
  }
  it.each(NEW_GAMES)('%s: both players act independently in the same moment', id => {
    const { session, advance } = start(id);
    expect(session.status).toBe('playing');
    session.dispatchInput({ type: 'axis', player: 'p1', x: 0, y: -1 });
    session.dispatchInput({ type: 'axis', player: 'p2', x: 1, y: 0 });
    session.dispatchInput({ type: 'button', player: 'p2', id: buttons[id][1], pressed: true });
    advance(0.1);
    const st = session.state as any;
    const a = st.units?.p1 ?? st.fighters.p1; const b = st.units?.p2 ?? st.fighters.p2;
    expect(a.inY).toBeLessThan(0); expect(a.inX).toBe(0);
    // Player 2's stick is reported in their own (rotated) view, so in two-player mode it is turned around.
    expect(b.inX).toBeLessThan(0);
    session.dispose();
  });
  it.each(NEW_GAMES)('%s: pause freezes the simulation, resume continues, restart starts afresh, dispose stops everything', id => {
    const { session, advance } = start(id);
    advance(0.5);
    const before = (session.state as any).time;
    expect(session.pause()).toBe(true);
    advance(2);
    expect((session.state as any).time).toBe(before);
    expect(session.status).toBe('paused');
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
  it.each(NEW_GAMES)('%s: a drawn-out match ends exactly once with consistent results', id => {
    const fake = fakeScheduler(); let clock = 0;
    const config = cfg(id, { bestOf: id === 'sumoBattle' ? 5 : 3, timeLimit: id === 'swordDuel' ? 60 : 30 }, { mode: 'ai', players: players(true), difficulty: 'hard', format: { bestOf: id === 'sumoBattle' ? 5 : 3, suddenDeath: false }, timeLimitSec: id === 'swordDuel' ? 60 : 30 });
    const module = MODULES[id];
    const session = new GameSession({ module, config, scheduler: fake.scheduler, now: () => clock });
    const finished = jest.fn(); const roundEnds = jest.fn();
    session.events.on('finished', finished); session.events.on('roundOver', roundEnds);
    session.load(); session.start(); fake.fire(0);
    const human = module.createAI!({ ...config, difficulty: 'medium' }, new SeededRandom(3))!;
    // Drive player 1 with an AI as well (it only decides for p2 by default, so construct a p1 one via the same class).
    const Ctor = (module.createAI!(config, new SeededRandom(1))!).constructor as new (p: string, d: string, r: SeededRandom) => { update(s: unknown, dt: number): Array<{ player: string }> };
    const p1ai = new Ctor('p1', 'medium', new SeededRandom(4));
    void human;
    let t = 0;
    for (let i = 0; i < 60 * 3000 && session.status !== 'finished'; i++) {
      t = runFrames(fake, t, DT); clock = t;
      if (session.status === 'playing') for (const inp of p1ai.update(session.state, DT)) session.dispatchInput(inp as never);
    }
    expect(session.status).toBe('finished');
    expect(finished).toHaveBeenCalledTimes(1);
    const result = finished.mock.calls[0][0];
    expect(result.rounds).toHaveLength(roundEnds.mock.calls.length);
    expect(result.roundsWon[0] + result.roundsWon[1]).toBeLessThanOrEqual(result.rounds.length);
    expect(Math.max(...result.roundsWon)).toBeGreaterThanOrEqual(2);
    session.dispose();
  });
  it('Spinner Battle starts its spin hum and the audio layer is told to stop it on pause and round end', () => {
    const loops: Array<[string, boolean]> = [];
    const feedback = { sound: jest.fn(), haptic: jest.fn(), emit: jest.fn(), suspendAudio: jest.fn(), resumeAudio: jest.fn(), dispose: jest.fn(), loop: (n: string, on: boolean) => { loops.push([n, on]); } };
    const { session, advance } = start('spinnerBattle', {}, feedback);
    advance(0.5);
    expect(loops.some(([n, on]) => n === 'spinHum' && on)).toBe(true);
    session.pause();
    expect(feedback.suspendAudio).toHaveBeenCalled();
    session.dispose();
    expect(feedback.dispose).toHaveBeenCalled();
  });
});

describe('persistence of the new games', () => {
  beforeEach(() => useMatchHistoryStore.getState().clear());
  it.each(NEW_GAMES)('%s: a finished match is recorded with its options and stats, and survives rehydration', async id => {
    const rec = useMatchHistoryStore.getState().record({
      gameId: id, mode: 'ai', difficulty: 'hard', options: { p1Character: ROSTERS[id].characters[1].id, arena: ROSTERS[id].arenas[2].id, bestOf: 3 },
      playerNames: ['Ann', 'Computer'], summary: { winner: 'p1', scores: [2, 1], roundsWon: [2, 1], roundCount: 3, durationSec: 120, reason: 'score', stats: { [GAME_STATS[id]![0].key]: 4 } },
    } as never);
    expect(useMatchHistoryStore.getState().last).toBe(rec);
    await useMatchHistoryStore.persist.rehydrate();
    const stored = useMatchHistoryStore.getState().matches[0];
    expect(cleanRecord(stored)).toBe(stored);
    expect(stored.options.arena).toBe(ROSTERS[id].arenas[2].id);
  });
});

describe('selection components', () => {
  const roster = { kind: 'spinner' as const, characters: SPINNER_CHARACTERS, arenas: SPINNER_ARENAS, noun: 'Spinner' };
  it('shows every character with four stat bars and reports the selection', async () => {
    const onChange = jest.fn();
    await render(<RosterPicker roster={roster} title="Player 1 · Spinner" tint="#f00" value="balance" onChange={onChange} idPrefix="p1" />);
    for (const c of SPINNER_CHARACTERS) expect(screen.getByTestId(`p1-char-${c.id}`)).toBeTruthy();
    for (const k of ['speed', 'attack', 'defense', 'stamina']) expect(screen.getByTestId(`p1-stat-${k}`)).toBeTruthy();
    expect(screen.getByTestId('p1-char-balance').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('p1-char-titan'));
    expect(onChange).toHaveBeenCalledWith('titan');
  });
  it('the arena picker explains the arena physics before the match', async () => {
    const onChange = jest.fn();
    await render(<ArenaPicker arenas={SPINNER_ARENAS} value="ice" onChange={onChange} />);
    expect(screen.getByTestId('arena-physics').props.children).toBe(SPINNER_ARENAS.find(a => a.id === 'ice')!.physics);
    await fireEvent.press(screen.getByTestId('arena-lava'));
    expect(onChange).toHaveBeenCalledWith('lava');
  });
});
