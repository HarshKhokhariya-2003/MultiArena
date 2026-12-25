import type { Difficulty, MatchOptions } from '../registry/gameTypes';
import { STRATEGY_SCHEMA_VERSION, type StrategySave } from '../../stores/useStrategyStore';
import type { CheckersDifficulty } from './CheckersAI';
import { CheckersGame } from './CheckersEngine';
import { legalMoves } from './CheckersRules';
import { VARIANTS, type CheckersMove, type CheckersPosition, type Side, type Variant } from './CheckersTypes';

export const CK_LEVELS: readonly CheckersDifficulty[] = ['beginner', 'easy', 'medium', 'hard', 'expert'];
export const CK_LEVEL_NAMES: Record<CheckersDifficulty, string> = { beginner: 'Beginner', easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert' };

export interface CheckersSettings { variant: Variant; level: CheckersDifficulty; side: 'first' | 'second' | 'random'; theme: string; pieces: string; camera: 'top' | 'perspective'; practice: boolean }
export function parseCheckersOptions(o: MatchOptions, d: Difficulty): CheckersSettings {
  return {
    variant: o.variant === 'international' ? 'international' : 'american',
    level: (CK_LEVELS as readonly unknown[]).includes(o.level) ? (o.level as CheckersDifficulty) : d,
    side: o.side === 'second' || o.side === 'random' ? o.side : 'first',
    theme: typeof o.theme === 'string' ? o.theme : 'classicWood',
    pieces: typeof o.pieces === 'string' ? o.pieces : 'wooden',
    camera: o.camera === 'perspective' ? 'perspective' : 'top',
    practice: o.practice === 'on',
  };
}

/** Piece identities across moves (so pieces keep their identity while moving, jumping and crowning). */
export class CkIds {
  private frames: Int32Array[] = [];
  constructor(start: CheckersPosition) {
    const f = new Int32Array(start.board.length); let n = 1;
    for (let i = 0; i < f.length; i++) if (start.board[i] !== 0) f[i] = n++;
    this.frames.push(f);
  }
  at(ply: number): Int32Array { return this.frames[Math.max(0, Math.min(ply, this.frames.length - 1))]; }
  push(m: CheckersMove): void {
    const f = Int32Array.from(this.frames[this.frames.length - 1]);
    for (const c of m.captures) f[c] = 0;
    const end = m.path[m.path.length - 1];
    f[end] = f[m.from]; if (end !== m.from) f[m.from] = 0;
    this.frames.push(f);
  }
  pop(): void { if (this.frames.length > 1) this.frames.pop(); }
}

export const encodeMove = (m: CheckersMove): string => [m.from, ...m.path].join('>');
export const makeCkSave = (g: CheckersGame, sig: string, side: Side, stats: Record<string, number>): StrategySave =>
  ({ v: STRATEGY_SCHEMA_VERSION, gameId: 'checkers', sig, start: g.variant, moves: g.history.map(encodeMove), clocks: [], side: String(side), stats, savedAt: Date.now() });

export function restoreCheckers(save: StrategySave): CheckersGame | null {
  if (save.start !== 'american' && save.start !== 'international') return null;
  const g = new CheckersGame(save.start);
  for (const s of save.moves) {
    const parts = s.split('>').map(Number);
    if (parts.some(x => !Number.isInteger(x))) return null;
    const m = legalMoves(g.position).find(l => l.from === parts[0] && l.path.length === parts.length - 1 && l.path.every((q, i) => q === parts[i + 1]));
    if (!m || !g.play(m)) return null;
  }
  return g;
}

export function pieceCounts(pos: CheckersPosition): { first: number; second: number; firstKings: number; secondKings: number } {
  const r = { first: 0, second: 0, firstKings: 0, secondKings: 0 };
  for (const v of pos.board) { if (v > 0) { r.first++; if (v === 2) r.firstKings++; } else if (v < 0) { r.second++; if (v === -2) r.secondKings++; } }
  return r;
}
export const startCount = (v: Variant): number => VARIANTS[v].startRows * (VARIANTS[v].size / 2);

export interface CkLesson { id: string; title: string; text: string; variant: Variant; rows: readonly string[]; turn: Side; /** Moves are checked by the rules; the lesson only advances on a legal move. */ }
const R = (...r: string[]) => r;
export const CK_LESSONS: readonly CkLesson[] = [
  { id: 'move', title: 'Moving', text: 'You play the lower pieces. Men move one square diagonally forward onto an empty dark square. Make any move.', variant: 'american', turn: 1,
    rows: R('.x.x.x.x', 'x.x.x.x.', '.x.x.x.x', '........', '........', 'o.o.o.o.', '.o.o.o.o', 'o.o.o.o.') },
  { id: 'capture', title: 'Capturing is mandatory', text: 'Jump over an adjacent enemy piece into the empty square behind it. If you can capture, you must: it is the only legal move here.', variant: 'american', turn: 1,
    rows: R('........', '......x.', '........', '........', '...x....', '..o.....', '........', 'o.......') },
  { id: 'multi', title: 'Multiple jumps', text: 'After a jump, the same piece keeps jumping if it can. Tap each landing square in turn to complete the double jump.', variant: 'american', turn: 1,
    rows: R('.......x', '........', '........', '....x...', '........', '..x.....', '.o......', '........') },
  { id: 'king', title: 'Kings', text: 'Reach the far row to crown a king. Crowning ends your turn in American checkers. Move the man to the top row.', variant: 'american', turn: 1,
    rows: R('........', '..o.....', '........', '........', '........', '........', '.....x..', '........') },
  { id: 'kingmove', title: 'Kings move both ways', text: 'A king moves and captures diagonally forward and backward. Make any king move.', variant: 'american', turn: 1,
    rows: R('.x......', '........', '........', '....O...', '........', '........', '........', '......x.') },
];
export function lessonPosition(l: CkLesson): CheckersPosition {
  const n = VARIANTS[l.variant].size; const b = new Int8Array(n * n);
  l.rows.forEach((row, r) => [...row].forEach((ch, c) => { b[r * n + c] = ({ o: 1, O: 2, x: -1, X: -2 } as Record<string, number>)[ch] ?? 0; }));
  return { variant: l.variant, board: b, turn: l.turn, quiet: 0 };
}
