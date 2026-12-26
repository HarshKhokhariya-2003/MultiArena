import { BOARDS } from './MemoryConfig';
import type { BoardId, EngineConfig } from './MemoryTypes';

/** One rung of the 30-level challenge ladder. Every challenge is solo; limits are always achievable (limit >= pairs). */
export interface MemoryChallenge {
  id: string;
  level: number;
  title: string;
  board: BoardId;
  previewMs: number;
  timeLimitSec: number | null;
  moveLimit: number | null;
}

type Row = readonly [board: BoardId, previewMs: number, timeLimitSec: number | null, moveLimit: number | null, title: string];

const ROWS: readonly Row[] = [
  ['beginner', 0, null, null, 'First flip'],
  ['beginner', 3000, null, null, 'Quick glance'],
  ['beginner', 0, null, 8, 'Eight tries'],
  ['easy', 0, null, null, 'Warm up'],
  ['easy', 4000, null, null, 'Photographic'],
  ['easy', 0, 60, null, 'One minute'],
  ['easy', 0, null, 14, 'Fourteen tries'],
  ['medium', 0, null, null, 'Sharp eyes'],
  ['medium', 5000, null, null, 'Study hall'],
  ['medium', 0, 75, null, 'Beat the clock'],
  ['medium', 0, null, 18, 'Careful flips'],
  ['medium', 3000, null, 16, 'Glance and count'],
  ['hard', 0, null, null, 'Big table'],
  ['hard', 7000, null, null, 'Long look'],
  ['hard', 0, 120, null, 'Two minutes'],
  ['hard', 0, null, 30, 'Thirty tries'],
  ['medium', 0, 45, null, 'Speed round'],
  ['hard', 5000, null, 26, 'Memorise and plan'],
  ['expert', 0, null, null, 'Grand table'],
  ['expert', 10000, null, null, 'Ten seconds'],
  ['expert', 0, 180, null, 'Three minutes'],
  ['expert', 0, null, 40, 'Forty tries'],
  ['hard', 0, 90, null, 'Ninety seconds'],
  ['hard', 0, null, 24, 'Tight hands'],
  ['expert', 7000, null, 36, 'Glance and plan'],
  ['medium', 0, 35, null, 'Lightning'],
  ['hard', 4000, 100, null, 'Peek then race'],
  ['expert', 0, 150, null, 'Expert sprint'],
  ['expert', 0, null, 32, 'Near perfect'],
  ['expert', 5000, 200, 30, 'Grand master'],
];

export const CHALLENGES: readonly MemoryChallenge[] = ROWS.map((r, i) => ({
  id: `c${String(i + 1).padStart(2, '0')}`, level: i + 1, title: r[4], board: r[0], previewMs: r[1], timeLimitSec: r[2], moveLimit: r[3],
}));

export const CHALLENGE_COUNT = CHALLENGES.length;

/** Clamps a level index (1-based) into the ladder. */
export const challengeAt = (level: number): MemoryChallenge => CHALLENGES[Math.min(CHALLENGES.length, Math.max(1, Math.floor(level || 1))) - 1];

export function challengeEngineConfig(ch: MemoryChallenge, seed: number): EngineConfig {
  const b = BOARDS[ch.board];
  return { rows: b.rows, cols: b.cols, players: 1, turnRule: 'again', previewMs: ch.previewMs, timeLimitMs: ch.timeLimitSec === null ? null : ch.timeLimitSec * 1000, moveLimit: ch.moveLimit, seed };
}

/** Short description of the extra rules of a challenge, e.g. "Preview 3s, 14 tries". */
export function describeChallenge(ch: MemoryChallenge): string {
  const parts: string[] = [BOARDS[ch.board].label];
  if (ch.previewMs > 0) parts.push(`Preview ${Math.round(ch.previewMs / 1000)}s`);
  if (ch.timeLimitSec !== null) parts.push(`${ch.timeLimitSec}s limit`);
  if (ch.moveLimit !== null) parts.push(`${ch.moveLimit} tries`);
  return parts.join(', ');
}
