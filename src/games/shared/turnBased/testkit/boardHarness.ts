import { SeededRandom } from '../../ai/SeededRandom';
import { GameSession } from '../../core/GameSession';
import type { GameConfiguration, GameModule, GamePlayer } from '../../core/GameTypes';
import type { BoardEvent, BoardGameState } from '../BoardGameTypes';
import { fakeScheduler, runFrames } from '../../testUtils/fakeScheduler';

const players = (ai: boolean): [GamePlayer, GamePlayer] => [
  { id: 'p1', name: 'Ann', avatar: 'fox', colorId: 'coral', color: '#f00', isAI: false },
  { id: 'p2', name: ai ? 'Computer' : 'Ben', avatar: 'owl', colorId: 'blue', color: '#00f', isAI: ai },
];

export function boardConfig(gameId: 'ticTacToe' | 'connectFour' | 'fiveInARow', options: Record<string, string | number> = {}, mode: 'ai' | 'local' = 'local', difficulty: 'easy' | 'medium' | 'hard' = 'medium', bestOf = 1, seed = 11): GameConfiguration {
  return { gameId, mode, difficulty, options, players: players(mode === 'ai'), format: { bestOf, suddenDeath: false }, seed, countdownSec: 1, roundOverSec: 1 };
}

export type BoardRig = ReturnType<typeof boot>;

/** A real GameSession driven by a manual frame clock, with touch input going through the real InputManager. */
export function boot(module: GameModule<BoardGameState, never, BoardEvent>, config: GameConfiguration) {
  const fake = fakeScheduler();
  const clock = { t: 0 };
  const session = new GameSession<BoardGameState, never, BoardEvent>({ module, config, scheduler: fake.scheduler, now: () => clock.t });
  const events: BoardEvent[] = [];
  const finished: unknown[] = [];
  session.load();
  session.input.setSurface(720, 1000);
  session.input.setZones(module.createZones?.('portrait', config) ?? []);
  session.onGameEvent((e: BoardEvent) => events.push(e));
  session.events.on('finished', r => finished.push(r));
  let pid = 1;
  const rig = {
    session, fake, events, finished,
    get s(): BoardGameState { return session.state as BoardGameState; },
    advance(seconds: number): void { clock.t = runFrames(fake, clock.t, seconds); },
    start(): void { session.start(); rig.advance(1.3); },
    /** Tap at logical coordinates with a short press. */
    tap(x: number, y: number): void {
      const id = pid++; const t = clock.t;
      session.input.pointerDown(id, x, y, t);
      session.input.pointerUp(id, x, y, t + 40);
    },
    button(id: string): void { session.dispatchInput({ type: 'button', player: 'p1', id, pressed: true }); },
    rng: new SeededRandom(1),
  };
  return rig;
}
