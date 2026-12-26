import { SeededRandom } from '../../shared/ai/SeededRandom';
import { TIMING } from '../QuickTapConfig';
import type { Owner, PlayMode } from '../QuickTapTypes';
import { ReactionDuel, type PlannedAction, type ReactionConfig, type TapVerdict } from './ReactionDuel';

export const COLOR_COUNT = 6;
export const SHAPE_COUNT = 6;
/** Colour-blind safe: the target is defined by a colour AND a shape, and decoys always differ in at least one of them. */
export const COLOR_NAMES = ['Red', 'Blue', 'Green', 'Yellow', 'Purple', 'Orange'] as const;
export const SHAPE_NAMES = ['Circle', 'Square', 'Triangle', 'Diamond', 'Star', 'Hexagon'] as const;

export type ColorItem = { color: number; shape: number; x: number; y: number; size: number };
export type ColorBoard = { target: { color: number; shape: number }; targetIndex: number; items: ColorItem[]; promptY: number };

export const itemCountFor = (round: number, extra = 0): number => Math.min(9, 4 + Math.floor((Math.max(1, round) - 1) / 2) + extra);

/** Builds one round's board in a player's local coordinates. Same seed + round = same board for both players. */
export function buildColorBoard(seed: number, round: number, play: { x: number; y: number; w: number; h: number }, extra = 0): ColorBoard {
  const rng = new SeededRandom(seed * 7919 + round * 104729 + 17);
  const n = itemCountFor(round, extra);
  const target = { color: rng.int(0, COLOR_COUNT), shape: rng.int(0, SHAPE_COUNT) };
  const used = new Set<number>([target.color * 10 + target.shape]);
  const picks: Array<{ color: number; shape: number }> = [target];
  const sameColor = (): { color: number; shape: number } => ({ color: target.color, shape: (target.shape + 1 + rng.int(0, SHAPE_COUNT - 1)) % SHAPE_COUNT });
  const sameShape = (): { color: number; shape: number } => ({ color: (target.color + 1 + rng.int(0, COLOR_COUNT - 1)) % COLOR_COUNT, shape: target.shape });
  let guard = 0;
  while (picks.length < n && guard++ < 400) {
    const roll = picks.length % 3;
    const c = roll === 1 ? sameColor() : roll === 2 ? sameShape() : { color: rng.int(0, COLOR_COUNT), shape: rng.int(0, SHAPE_COUNT) };
    const key = c.color * 10 + c.shape;
    if (used.has(key)) continue;
    used.add(key);
    picks.push(c);
  }
  // Fisher-Yates with the seeded generator.
  const order = picks.map((p, i) => ({ p, i }));
  for (let i = order.length - 1; i > 0; i--) { const j = rng.int(0, i + 1); [order[i], order[j]] = [order[j], order[i]]; }
  const promptH = Math.min(play.h * 0.2, 84);
  const gridTop = play.y + promptH;
  const gridH = play.h - promptH;
  const cols = n <= 4 ? 2 : 3;
  const rows = Math.ceil(n / cols);
  const cw = play.w / cols;
  const ch = gridH / rows;
  const size = Math.min(cw, ch) * 0.76;
  const items: ColorItem[] = order.map(({ p }, k) => {
    const col = k % cols;
    const row = Math.floor(k / cols);
    const inRow = row === rows - 1 ? n - row * cols : cols;
    const off = (cols - inRow) * cw * 0.5;
    return { color: p.color, shape: p.shape, x: play.x + off + cw * (col + 0.5), y: gridTop + ch * (row + 0.5), size };
  });
  return { target, targetIndex: order.findIndex(o => o.i === 0), items, promptY: play.y + promptH * 0.5 };
}

/** Color Reflex: the same round machine as the duel, but at GO the board appears and only the matching item counts. */
export class ColorReflex extends ReactionDuel {
  override readonly kind: PlayMode = 'color';
  board: ColorBoard | null = null;
  private readonly extra: number;

  constructor(cfg: ReactionConfig, extraItems = 0) {
    super(cfg);
    this.extra = extraItems;
  }

  protected override onPrepare(): void {
    this.board = buildColorBoard(this.cfg.seed, this.round, this.cfg.area.play, this.extra);
  }

  private hitItem(x: number, y: number): number {
    const b = this.board;
    if (!b) return -1;
    let best = -1;
    let bestD = Infinity;
    b.items.forEach((it, i) => {
      const d = Math.hypot(x - it.x, y - it.y);
      if (d <= it.size * 0.62 && d < bestD) { best = i; bestD = d; }
    });
    return best;
  }

  protected override judgeTap(_owner: Owner, x: number, y: number): TapVerdict {
    const i = this.hitItem(x, y);
    if (i < 0) return 'none';
    return i === this.board!.targetIndex ? 'correct' : 'wrong';
  }

  protected override planOpponent(): PlannedAction[] {
    const b = this.board;
    if (!b) return [];
    const pt = (i: number) => ({ x: b.items[i].x, y: b.items[i].y });
    if (this.cfg.opponent === 'ai' && this.ai) {
      const p = this.ai.colorPlan(b.items.length);
      const wrongs = b.items.map((_, i) => i).filter(i => i !== b.targetIndex);
      if (p.wrongFirst && wrongs.length) {
        const w = wrongs[Math.min(wrongs.length - 1, Math.floor(p.wrongPick * wrongs.length))];
        return [{ at: p.delayMs, ...pt(w), done: false }, { at: p.delayMs + TIMING.lockMs + p.recoverMs, ...pt(b.targetIndex), done: false }];
      }
      return [{ at: p.delayMs, ...pt(b.targetIndex), done: false }];
    }
    if (this.cfg.opponent === 'ghost') return [{ at: (this.cfg.ghostMs ?? 700) + this.aiRng.noise(12), ...pt(b.targetIndex), done: false }];
    return [];
  }
}
