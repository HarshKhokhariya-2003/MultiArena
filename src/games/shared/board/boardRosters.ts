import type { GameRoster, RosterArena, RosterCharacter } from '../characters/Roster';
import type { BoardPieceStyle, BoardTheme } from './BoardTheme';
import { C4_STYLES, C4_THEMES } from '../../connectFour/ConnectFourConfig';
import { GOMOKU_STYLES, GOMOKU_THEMES } from '../../fiveInARow/GomokuConfig';
import { TTT_STYLES, TTT_THEMES } from '../../ticTacToe/TicTacToeConfig';

const FLAT = { speed: 5, attack: 5, defense: 5, stamina: 5 } as const;

/** Piece styles are shown with the colours of the theme they look best in; the player still picks any theme. */
const characters = (styles: readonly BoardPieceStyle[], themes: readonly BoardTheme[]): RosterCharacter[] =>
  styles.map((s, i) => ({ id: s.id, name: s.name, description: s.description, stats: FLAT, primary: themes[i % themes.length].p1, secondary: themes[i % themes.length].p2 }));
const arenas = (themes: readonly BoardTheme[]): RosterArena[] => themes.map(t => ({ id: t.id, name: t.name, description: t.description, physics: t.description }));

export const TTT_ROSTER: GameRoster = { kind: 'tictactoe', characters: characters(TTT_STYLES, TTT_THEMES), arenas: arenas(TTT_THEMES), noun: 'Symbols', showStats: false, shared: true };
export const C4_ROSTER: GameRoster = { kind: 'connect4', characters: characters(C4_STYLES, C4_THEMES), arenas: arenas(C4_THEMES), noun: 'Discs', showStats: false, shared: true };
export const GOMOKU_ROSTER: GameRoster = { kind: 'gomoku', characters: characters(GOMOKU_STYLES, GOMOKU_THEMES), arenas: arenas(GOMOKU_THEMES), noun: 'Stones', showStats: false, shared: true };
