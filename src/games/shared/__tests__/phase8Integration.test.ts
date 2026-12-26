import AsyncStorage from '@react-native-async-storage/async-storage';
import { BOARD_GAME_KEY, SAVE_SCHEMA_VERSION, useBoardGameStore, type SavedMatch } from '../../../stores/useBoardGameStore';
import { GAMES } from '../../registry/gameRegistry';
import { getGame, isGamePlayable } from '../../registry/gameSelectors';
import { formatStat, GAME_STATS } from '../../registry/gameStats';
import { C4_BOARDS, C4_STYLES, C4_THEMES } from '../../connectFour/ConnectFourConfig';
import { connectFourModule } from '../../connectFour/ConnectFourGame';
import { GOMOKU_BOARDS, GOMOKU_STYLES, GOMOKU_THEMES } from '../../fiveInARow/GomokuConfig';
import { gomokuModule } from '../../fiveInARow/GomokuGame';
import { TTT_BOARDS, TTT_STYLES, TTT_THEMES } from '../../ticTacToe/TicTacToeConfig';
import { ticTacToeModule } from '../../ticTacToe/TicTacToeGame';
import { tttCenter } from '../../ticTacToe/TicTacToeScene';
import { arenaNoun } from '../characters/Roster';
import { buildConfiguration } from '../core/configuration';
import { selectControlsView } from '../turnBased/boardControlsView';
import { validateSave, settingsSignature } from '../turnBased/BoardGameEngine';
import { boardConfig, boot, type BoardRig } from '../turnBased/testkit/boardHarness';
import { ticTacToeDef } from '../../ticTacToe/TicTacToeDef';

const mem = (AsyncStorage as unknown as { __store: Map<string, string> }).__store;
const flush = () => new Promise<void>(r => setImmediate(r));
beforeEach(async () => { mem.clear(); useBoardGameStore.getState().resetAll(); await flush(); });

function tapCell(r: BoardRig, cell: number, n = 3): void { const { x, y } = tttCenter(n, cell); r.tap(x, y); r.advance(0.3); }

describe('Phase 8 registry and content', () => {
  it.each(['ticTacToe', 'connectFour', 'fiveInARow'] as const)('%s is playable with a complete portrait definition', id => {
    const g = getGame(id);
    expect(isGamePlayable(g)).toBe(true);
    expect(g.orientation).toBe('portrait');
    expect(g.timing).toBe('turn-based');
    expect(g.modes).toEqual(expect.arrayContaining(['ai', 'local']));
    expect(g.difficulties).toEqual(['easy', 'medium', 'hard']);
    expect(g.roster?.shared).toBe(true);
    expect(typeof g.loadGameComponent).toBe('function');
    expect(GAME_STATS[id]!.length).toBeGreaterThanOrEqual(10);
    expect(g.instructions.length).toBeGreaterThanOrEqual(3);
  });
  it('the playable games count is checked and eleven are not', () => {
    expect(GAMES.filter(isGamePlayable)).toHaveLength(19);
    expect(GAMES.filter(g => !isGamePlayable(g))).toHaveLength(8);
  });
  it('content counts match the brief: five themes and six piece styles each, three boards', () => {
    expect([TTT_THEMES.length, C4_THEMES.length, GOMOKU_THEMES.length]).toEqual([5, 5, 5]);
    expect([TTT_STYLES.length, C4_STYLES.length, GOMOKU_STYLES.length]).toEqual([6, 6, 6]);
    expect([TTT_BOARDS.length, C4_BOARDS.length, GOMOKU_BOARDS.length]).toEqual([3, 3, 3]);
    for (const list of [TTT_THEMES, C4_THEMES, GOMOKU_THEMES]) expect(new Set(list.map(t => t.id)).size).toBe(5);
    expect(arenaNoun('gomoku')).toBe('theme');
  });
  it('defaults: Gomoku is 15×15 freestyle, one round; Tic Tac Toe and Connect Four are best of three', () => {
    const o = (id: 'ticTacToe' | 'connectFour' | 'fiveInARow', key: string) => getGame(id).matchOptions.find(x => x.key === key)!;
    expect(o('fiveInARow', 'board').defaultValue).toBe('standard');
    expect(o('fiveInARow', 'rules').defaultValue).toBe('freestyle');
    expect(o('fiveInARow', 'bestOf').defaultValue).toBe(1);
    expect(o('ticTacToe', 'bestOf').defaultValue).toBe(3);
    expect(o('connectFour', 'bestOf').choices.map(c => c.value)).toEqual([1, 3, 5, 7]);
    expect(o('fiveInARow', 'turnTimer').choices.map(c => c.value)).toEqual([0, 10, 20, 30, 60]);
    expect(o('fiveInARow', 'confirm').defaultValue).toBe('off');
  });
  it('statistics formats are safe for zero and missing values', () => {
    expect(formatStat(0, 'seconds')).toBe('–');
    expect(formatStat(0, 'count')).toBe('–');
    expect(formatStat(0, 'direction')).toBe('–');
    expect(formatStat(3, 'direction')).toBe('Diagonal ↘');
    expect(formatStat(2.46, 'seconds')).toBe('2.5 s');
    expect(formatStat(NaN, 'count')).toBe('–');
  });
  it('configuration: board games start quickly and keep the chosen match length', () => {
    const cfg = buildConfiguration({ gameId: 'connectFour', mode: 'ai', difficulty: 'hard', options: { bestOf: 5 }, player1: { name: 'A', avatar: 'fox', color: 'coral' }, player2: { name: 'B', avatar: 'owl', color: 'blue' } });
    expect(cfg.format.bestOf).toBe(5);
    expect(cfg.countdownSec).toBe(1);
  });
  it('invalid option values are rejected, and unknown ones fall back to safe defaults', () => {
    expect(ticTacToeDef.validate({ board: 'huge' })).toMatch(/board/i);
    expect(ticTacToeDef.validate({ turnTimer: 7 })).toMatch(/timer/i);
    expect(ticTacToeDef.validate({ board: 'expert', turnTimer: 30 })).toBeNull();
    const cfg = boardConfig('ticTacToe', { board: 'zzz', arena: 'nope', p1Character: 'nope', turnTimer: 99 });
    const s = ticTacToeDef.resolve(cfg);
    expect(s.boardId).toBe('classic');
    expect(s.theme).toBe(TTT_THEMES[0].id);
    expect(s.style).toBe(TTT_STYLES[0].id);
    expect(s.turnLimit).toBe(0);
  });
});

describe('every board and every rule set starts and plays a move', () => {
  const cases: Array<[string, typeof ticTacToeModule, string, Record<string, string | number>]> = [
    ...TTT_BOARDS.map(b => ['ticTacToe', ticTacToeModule, b.id, { board: b.id }] as [string, typeof ticTacToeModule, string, Record<string, string | number>]),
    ...C4_BOARDS.map(b => ['connectFour', connectFourModule, b.id, { board: b.id }] as [string, typeof ticTacToeModule, string, Record<string, string | number>]),
    ...GOMOKU_BOARDS.flatMap(b => ['freestyle', 'exact'].map(v => ['fiveInARow', gomokuModule, `${b.id}-${v}`, { board: b.id, rules: v }] as [string, typeof ticTacToeModule, string, Record<string, string | number>])),
  ];
  it.each(cases)('%s %s', (id, mod, _name, options) => {
    useBoardGameStore.getState().resetAll();
    const r = boot(mod, boardConfig(id as 'ticTacToe', options, 'ai', 'medium'));
    r.start();
    const moves = r.s.rules.legalMoves(r.s.board);
    r.button(`ai:${r.s.revision}:${moves[0]}`); // a stray AI id on a human turn must do nothing
    expect(r.s.history.length).toBe(0);
    expect(r.s.rules.isLegal(r.s.board, moves[0])).toBe(true);
    r.session.dispose();
  });
});

describe('save, restore and corrupt saves', () => {
  const opts = { board: 'classic' };
  const settingsFor = () => ticTacToeDef.resolve(boardConfig('ticTacToe', opts));
  function save(over: Partial<SavedMatch> = {}): SavedMatch {
    const s = settingsFor();
    return { v: SAVE_SCHEMA_VERSION, gameId: 'ticTacToe', sig: settingsSignature(s), round: 1, starter: 1, roundsWon: [0, 0], draws: 0, moves: [[1, 4, 1, 1, 400], [2, 0, 0, 0, 900]], turnUsed: 0, stats: {}, savedAt: 1, ...over };
  }

  it('an unfinished match is saved after every move and offered again; continuing restores it exactly', () => {
    const a = boot(ticTacToeModule, boardConfig('ticTacToe', opts));
    a.start();
    tapCell(a, 4); tapCell(a, 0); tapCell(a, 8);
    expect(useBoardGameStore.getState().getSave('ticTacToe')?.moves).toHaveLength(3);
    const boardBefore = Array.from(a.s.board);
    a.session.dispose();
    const b = boot(ticTacToeModule, boardConfig('ticTacToe', opts));
    b.start();
    expect(b.s.restorePrompt).not.toBeNull();
    tapCell(b, 2);
    expect(b.s.history.length).toBe(0); // the question must be answered first
    b.button('ui:restore');
    expect(Array.from(b.s.board)).toEqual(boardBefore);
    expect(b.s.turn).toBe(2);
    expect(b.s.restored).toBe(true);
    tapCell(b, 2);
    expect(b.s.history.length).toBe(4);
    b.session.dispose();
  });
  it('starting a new match discards the save', () => {
    useBoardGameStore.getState().save(save());
    const r = boot(ticTacToeModule, boardConfig('ticTacToe', opts));
    r.start();
    r.button('ui:discard');
    expect(useBoardGameStore.getState().getSave('ticTacToe')).toBeNull();
    tapCell(r, 4);
    expect(r.s.history.length).toBe(1);
    r.session.dispose();
  });
  it('restarting from the pause menu gives a fresh game without asking again', () => {
    useBoardGameStore.getState().save(save());
    const r = boot(ticTacToeModule, boardConfig('ticTacToe', opts));
    r.start();
    r.button('ui:restore');
    expect(r.s.history.length).toBe(2);
    r.session.pause();
    r.session.restart();
    r.advance(1.5);
    expect(r.s.restorePrompt).toBeNull();
    expect(r.s.history.length).toBe(0);
    expect(useBoardGameStore.getState().getSave('ticTacToe')).toBeNull();
    r.session.dispose();
  });
  it('a best-of-three save restores the finished rounds into the session score', () => {
    useBoardGameStore.getState().save(save({ sig: settingsSignature(ticTacToeDef.resolve(boardConfig('ticTacToe', opts, 'local', 'medium', 3))), round: 2, starter: 2, roundsWon: [1, 0], moves: [[2, 4, 1, 1, 300]] }));
    const r = boot(ticTacToeModule, boardConfig('ticTacToe', opts, 'local', 'medium', 3));
    r.start();
    r.button('ui:restore');
    expect(r.session.scoring.rounds).toHaveLength(1);
    expect(r.session.scoring.match.roundsWon).toEqual([1, 0]);
    expect(r.s.round).toBe(2);
    expect(r.s.turn).toBe(1);
    r.session.dispose();
  });
  it.each([
    ['an unsupported schema version', { v: 99 }],
    ['settings that differ from this match', { sig: 'ticTacToe|expert|standard|local|-|1' }],
    ['an illegal move (occupied square)', { moves: [[1, 4, 1, 1, 1], [2, 4, 1, 1, 2]] }],
    ['moves by the wrong player', { moves: [[2, 4, 1, 1, 1]] }],
    ['coordinates that do not match the move', { moves: [[1, 4, 0, 0, 1]] }],
    ['a position that is already won', { moves: [[1, 0, 0, 0, 1], [2, 3, 1, 0, 2], [1, 1, 0, 1, 3], [2, 4, 1, 1, 4], [1, 2, 0, 2, 5]] }],
    ['an impossible score', { roundsWon: [5, 0], round: 6 }],
    ['rounds that do not add up', { round: 3, roundsWon: [0, 0] }],
    ['a negative timer', { turnUsed: -4 }],
  ])('refuses %s and starts a normal match', (_name, over) => {
    expect(validateSave(ticTacToeDef, settingsFor(), save(over as Partial<SavedMatch>))).not.toBeNull();
    useBoardGameStore.getState().save(save(over as Partial<SavedMatch>));
    const r = boot(ticTacToeModule, boardConfig('ticTacToe', opts));
    r.start();
    expect(r.s.restorePrompt).toBeNull();
    expect(useBoardGameStore.getState().getSave('ticTacToe')).toBeNull();
    tapCell(r, 4);
    expect(r.s.history.length).toBe(1);
    r.session.dispose();
  });
  it('a good save validates', () => { expect(validateSave(ticTacToeDef, settingsFor(), save())).toBeNull(); });

  it('damaged stored data is dropped on load rather than crashing', async () => {
    mem.set(BOARD_GAME_KEY, JSON.stringify({ state: { saves: { ticTacToe: { v: 1, sig: 5, moves: 'x' }, good: save({ gameId: 'ticTacToe' }), worse: 12 }, replays: { ticTacToe: { rounds: [{ moves: [['a']] }] }, x: null } }, version: 1 }));
    await useBoardGameStore.persist.rehydrate();
    const st = useBoardGameStore.getState();
    expect(Object.keys(st.saves)).toEqual(['good']);
    expect(st.replays.ticTacToe).toBeUndefined();
    mem.set(BOARD_GAME_KEY, '{not json');
    await expect(useBoardGameStore.persist.rehydrate()).resolves.not.toThrow();
  });
});

describe('finished match results and replay', () => {
  it('reports the statistics the result screen shows, and stores the replay for review', () => {
    const r = boot(ticTacToeModule, boardConfig('ticTacToe', { hints: 'on' }, 'local', 'medium', 1));
    r.start();
    r.button('ui:hint'); r.advance(0.5);
    for (const c of [0, 3, 1, 4, 2]) tapCell(r, c);
    r.advance(3);
    expect(r.finished).toHaveLength(1);
    const summary = r.finished[0] as { winner: string; stats: Record<string, number>; roundsWon: number[] };
    expect(summary.winner).toBe('p1');
    expect(summary.stats).toMatchObject({ roundsWon: 1, roundsLost: 0, roundsDrawn: 0, totalMoves: 5, winLength: 3, winDirection: 1, hintsUsed: 1, undoCount: 0 });
    expect(summary.stats.avgMoveTime).toBeGreaterThan(0);
    expect(summary.stats.fastestWin).toBe(5);
    const rec = useBoardGameStore.getState().getReplay('ticTacToe');
    expect(rec?.rounds[0].moves).toHaveLength(5);
    expect(rec?.rounds[0].combos[0].cells).toEqual([0, 1, 2]);
    r.session.dispose();
  });
  it('a drawn round is not counted as a win for anyone', () => {
    const r = boot(ticTacToeModule, boardConfig('ticTacToe', {}, 'local', 'medium', 1));
    r.start();
    for (const c of [0, 1, 2, 4, 3, 5, 7, 6, 8]) tapCell(r, c);
    r.advance(3);
    const summary = r.finished[0] as { winner: string; stats: Record<string, number> };
    expect(summary.winner).toBe('draw');
    expect(summary.stats).toMatchObject({ roundsWon: 0, roundsLost: 0, roundsDrawn: 1 });
    r.session.dispose();
  });
  it('the controls view exposes undo, hint and history state for the on-screen buttons', () => {
    const r = boot(ticTacToeModule, boardConfig('ticTacToe', { practice: 'on' }, 'local'));
    r.start();
    expect(selectControlsView(r.s)).toMatchObject({ canUndo: false, canHint: true, practice: true, moves: 0 });
    tapCell(r, 4);
    const v = selectControlsView(r.s);
    expect(v.canUndo).toBe(true);
    expect(v.history).toEqual(['1. Ann: B2']);
    r.session.dispose();
  });
});
