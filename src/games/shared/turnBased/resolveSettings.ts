import type { MatchOptions } from '../../registry/gameTypes';
import type { GameConfiguration } from '../core/GameTypes';
import type { BoardGameSettings } from './BoardGameTypes';
import type { BoardConfiguration } from './BoardTypes';

export const TURN_TIMER_CHOICES = [0, 10, 20, 30, 60] as const;

const str = (o: MatchOptions, k: string, fallback: string): string => (typeof o[k] === 'string' ? (o[k] as string) : fallback);
const num = (o: MatchOptions, k: string, fallback: number): number => (typeof o[k] === 'number' && Number.isFinite(o[k]) ? (o[k] as number) : fallback);
const on = (o: MatchOptions, k: string, fallback: boolean): boolean => (o[k] === 'on' ? true : o[k] === 'off' ? false : fallback);

export type ResolveArgs = {
  config: GameConfiguration;
  boardId: string;
  board: BoardConfiguration;
  themeIds: readonly string[];
  styleIds: readonly string[];
  variant?: string;
};

/** Read and clamp the shared match options. Anything missing or unknown falls back to a safe default, so a stale saved preference can never break a match. */
export function resolveCommon(a: ResolveArgs): BoardGameSettings {
  const { config } = a;
  const o = config.options;
  const timer = num(o, 'turnTimer', 0);
  const bestOf = config.format.bestOf;
  const practice = on(o, 'practice', false);
  const theme = str(o, 'arena', a.themeIds[0]);
  const style = str(o, 'p1Character', a.styleIds[0]);
  return {
    gameId: config.gameId as BoardGameSettings['gameId'],
    mode: config.mode,
    difficulty: config.difficulty,
    seed: config.seed,
    boardId: a.boardId,
    width: a.board.width, height: a.board.height, winLength: a.board.winLength, exact: a.board.exact, gravity: a.board.gravity,
    bestOf: bestOf >= 1 && bestOf % 2 === 1 ? bestOf : 1,
    turnLimit: practice ? 0 : (TURN_TIMER_CHOICES as readonly number[]).includes(timer) ? timer : 0,
    practice,
    undo: practice || on(o, 'undo', false),
    hints: practice || on(o, 'hints', false),
    style: a.styleIds.includes(style) ? style : a.styleIds[0],
    theme: a.themeIds.includes(theme) ? theme : a.themeIds[0],
    confirm: on(o, 'confirm', false),
    variant: a.variant ?? 'standard',
    names: [config.players[0].name, config.players[1].name],
  };
}

export const optionIn = (o: MatchOptions, key: string, allowed: readonly (string | number)[]): boolean => o[key] === undefined || allowed.includes(o[key]);
