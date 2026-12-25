import type { GameRoster } from '../shared/characters/Roster';
import { SNAKE_ARENAS } from './SnakeBattleArenas';
import { SNAKE_SKINS } from './SnakeBattleSkins';

export const SNAKE_ROSTER: GameRoster = { kind: 'snake', characters: SNAKE_SKINS, arenas: SNAKE_ARENAS, noun: 'Skin', showStats: false };
