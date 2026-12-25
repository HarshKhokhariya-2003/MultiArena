import type { MatchOptions } from '../registry/gameTypes';
import type { Difficulty } from '../registry/gameTypes';
import type { ChessDifficulty } from './ChessAI';
import { ChessGame } from './ChessEngine';
import { legalMoves } from './ChessRules';
import { parseFen, toFen, uci } from './ChessNotation';
import { F_CASTLE_K, F_CASTLE_Q, F_EP, PAWN, type Color, type Move, type Position } from './ChessTypes';
import { PIECE_VALUE } from './ChessEvaluation';
import type { StrategySave } from '../../stores/useStrategyStore';
import { STRATEGY_SCHEMA_VERSION } from '../../stores/useStrategyStore';

export const LEVELS: readonly ChessDifficulty[] = ['beginner', 'easy', 'medium', 'hard', 'expert'];
export const LEVEL_NAMES: Record<ChessDifficulty, string> = { beginner: 'Beginner', easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert' };

export interface ClockPreset { id: string; label: string; initialMs: number; incrementMs: number }
export const CLOCK_PRESETS: readonly ClockPreset[] = [
  { id: 'none', label: 'Casual (no clock)', initialMs: 0, incrementMs: 0 },
  { id: '1+0', label: 'Bullet 1 min', initialMs: 60_000, incrementMs: 0 },
  { id: '3+2', label: 'Blitz 3 min + 2 s', initialMs: 180_000, incrementMs: 2000 },
  { id: '5+0', label: 'Blitz 5 min', initialMs: 300_000, incrementMs: 0 },
  { id: '10+0', label: 'Rapid 10 min', initialMs: 600_000, incrementMs: 0 },
  { id: '15+10', label: 'Rapid 15 min + 10 s', initialMs: 900_000, incrementMs: 10_000 },
  { id: '30+0', label: 'Classical 30 min', initialMs: 1_800_000, incrementMs: 0 },
];
export const clockPreset = (id: unknown): ClockPreset => CLOCK_PRESETS.find(c => c.id === id) ?? CLOCK_PRESETS[0];

export interface ChessSettings {
  level: ChessDifficulty;
  side: 'white' | 'black' | 'random';
  clock: ClockPreset;
  theme: string;
  pieces: string;
  camera: 'top' | 'perspective';
  practice: boolean;
}

const asLevel = (v: unknown, d: Difficulty): ChessDifficulty => (LEVELS as readonly unknown[]).includes(v) ? (v as ChessDifficulty) : d;
export function parseChessOptions(o: MatchOptions, d: Difficulty): ChessSettings {
  return {
    level: asLevel(o.level, d),
    side: o.side === 'black' || o.side === 'random' ? o.side : 'white',
    clock: clockPreset(o.clock),
    theme: typeof o.theme === 'string' ? o.theme : 'walnut',
    pieces: typeof o.pieces === 'string' ? o.pieces : 'staunton',
    camera: o.camera === 'perspective' ? 'perspective' : 'top',
    practice: o.practice === 'on',
  };
}

/** Piece identities across moves, so a piece keeps its identity (and animation) when it moves, castles, is captured or promotes. */
export class IdTracker {
  /** ids[ply][square] = piece id (0 = empty). */
  private frames: Int32Array[] = [];
  private nextId = 1;
  constructor(start: Position) {
    const f = new Int32Array(64);
    for (let i = 0; i < 64; i++) if (start.board[i] !== 0) f[i] = this.nextId++;
    this.frames.push(f);
  }
  get length(): number { return this.frames.length - 1; }
  at(ply: number): Int32Array { return this.frames[Math.max(0, Math.min(ply, this.frames.length - 1))]; }
  push(m: Move, mover: Color): void {
    const f = Int32Array.from(this.frames[this.frames.length - 1]);
    if (m.flag === F_EP) f[mover === 'w' ? m.to + 8 : m.to - 8] = 0;
    f[m.to] = f[m.from]; f[m.from] = 0;
    if (m.flag === F_CASTLE_K) { f[m.to - 1] = f[m.to + 1]; f[m.to + 1] = 0; }
    if (m.flag === F_CASTLE_Q) { f[m.to + 1] = f[m.to - 2]; f[m.to - 2] = 0; }
    this.frames.push(f);
  }
  pop(): void { if (this.frames.length > 1) this.frames.pop(); }
}

export const MATERIAL_ORDER = [5, 4, 3, 2, 1];
export interface Captured { w: number[]; b: number[]; diff: number }
/** Pieces each side has lost (by type) and the material balance in pawns (positive = white ahead), straight from the board. */
export function material(pos: Position): Captured {
  const have = { w: [0, 0, 0, 0, 0, 0, 0], b: [0, 0, 0, 0, 0, 0, 0] };
  let sw = 0; let sb = 0;
  for (let i = 0; i < 64; i++) {
    const v = pos.board[i]; if (v === 0) continue;
    const t = Math.abs(v);
    if (v > 0) { have.w[t]++; if (t !== 6) sw += PIECE_VALUE[t]; } else { have.b[t]++; if (t !== 6) sb += PIECE_VALUE[t]; }
  }
  const start = [0, 8, 2, 2, 2, 1, 1];
  const lost = (h: number[]): number[] => { const out: number[] = []; for (const t of MATERIAL_ORDER) for (let k = h[t]; k < start[t]; k++) out.push(t); return out; };
  return { w: lost(have.w), b: lost(have.b), diff: Math.round((sw - sb) / 100) };
}

export const moveRows = (sans: readonly string[]): Array<{ no: number; a: string; b?: string }> => {
  const rows: Array<{ no: number; a: string; b?: string }> = [];
  for (let i = 0; i < sans.length; i += 2) rows.push({ no: i / 2 + 1, a: sans[i], b: sans[i + 1] });
  return rows;
};

export const signature = (s: ChessSettings, mode: string): string => `${mode}|${s.level}|${s.clock.id}`;

export function makeSave(game: ChessGame, sig: string, side: string, clocks: number[], stats: Record<string, number>): StrategySave {
  return { v: STRATEGY_SCHEMA_VERSION, gameId: 'chess', sig, start: toFen(game.start), moves: game.history.map(uci), clocks, side, stats, savedAt: Date.now() };
}

/** Rebuilds a game from a save by replaying every move through the rules; returns null if anything is invalid. */
export function restoreGame(save: StrategySave): ChessGame | null {
  const start = parseFen(save.start);
  if (!start) return null;
  const g = new ChessGame(start);
  for (const u of save.moves) {
    const m = legalMoves(g.position).find(l => uci(l) === u);
    if (!m || !g.playMove(m)) return null;
  }
  return g;
}

export const isPawnMove = (m: Move): boolean => m.piece === PAWN;
