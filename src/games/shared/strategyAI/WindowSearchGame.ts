import type { BoardRules, PlayerNo } from '../turnBased/BoardTypes';
import { MATE, type SearchGame } from './Negamax';
import { Zobrist } from './Zobrist';

export type WindowEvalOptions = {
  /** Value of a window holding n of one player's pieces and none of the rival's. Index 0 is unused. */
  windowWeight: number[];
  /** Extra value of owning a cell (centre control). Length = cells, or null for none. */
  cellWeight: Float32Array | null;
  /** Bonus for a window one piece short of winning whose last gap can be filled right now (gravity boards). */
  playableThreat: number;
  /** Cap on the number of moves tried at each node (0 = all). */
  moveLimit: number;
};

/**
 * Search position for k-in-a-row games on small boards (Tic Tac Toe, Connect Four). Every possible winning window is
 * precomputed; piece counts per window and the running score are updated incrementally, so evaluating a position is
 * O(1) apart from the optional gravity-threat scan. Board changes go through the game's own BoardRules, so gravity
 * (Connect Four) is respected exactly as in play.
 */
export class WindowSearchGame implements SearchGame {
  toMove: 1 | 2;
  readonly board: Int8Array;
  protected readonly cfg: BoardRules['config'];
  protected readonly k: number;
  protected readonly w: number;
  protected readonly cells: number;
  private readonly windows: Int16Array; // window i occupies [i*k, i*k+k)
  private readonly cellWindows: Int16Array[]; // windows through each cell
  private readonly c1: Int8Array;
  private readonly c2: Int8Array;
  private total = 0;
  protected filled = 0;
  protected readonly stack: { cell: number; win: boolean }[] = [];
  protected lastWin = false;
  private lo = 0;
  private hi = 0;
  private readonly z: Zobrist;
  private static zCache = new Map<number, Zobrist>();

  constructor(readonly rules: BoardRules, board: Readonly<Int8Array>, toMove: PlayerNo, private readonly opt: WindowEvalOptions) {
    this.cfg = rules.config;
    this.k = this.cfg.winLength; this.w = this.cfg.width; this.cells = this.cfg.width * this.cfg.height;
    this.toMove = toMove;
    this.board = new Int8Array(board);
    const list: number[] = [];
    const h = this.cfg.height; const w = this.w; const k = this.k;
    const axes = [[0, 1], [1, 0], [1, 1], [1, -1]];
    for (const [dr, dc] of axes) {
      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          const er = r + dr * (k - 1); const ec = c + dc * (k - 1);
          if (er < 0 || er >= h || ec < 0 || ec >= w) continue;
          for (let i = 0; i < k; i++) list.push((r + dr * i) * w + (c + dc * i));
        }
      }
    }
    this.windows = Int16Array.from(list);
    const nw = list.length / k;
    const per: number[][] = Array.from({ length: this.cells }, () => []);
    for (let i = 0; i < nw; i++) for (let j = 0; j < k; j++) per[list[i * k + j]].push(i);
    this.cellWindows = per.map(a => Int16Array.from(a));
    this.c1 = new Int8Array(nw); this.c2 = new Int8Array(nw);
    let zc = WindowSearchGame.zCache.get(this.cells);
    if (!zc) { zc = new Zobrist(this.cells); WindowSearchGame.zCache.set(this.cells, zc); }
    this.z = zc;
    // Load the position.
    for (let cell = 0; cell < this.cells; cell++) {
      const p = this.board[cell];
      if (p === 0) continue;
      this.add(cell, p as PlayerNo);
      this.filled++;
      this.lo ^= this.z.a[cell * 2 + p - 1]; this.hi ^= this.z.b[cell * 2 + p - 1];
    }
  }

  private contrib(a: number, b: number): number {
    if (a > 0 && b > 0) return 0;
    if (a > 0) return this.opt.windowWeight[a] ?? 0;
    if (b > 0) return -(this.opt.windowWeight[b] ?? 0);
    return 0;
  }

  /** Update window counts and the running score for a piece appearing (+1) or disappearing (-1); returns true when it completes a window. */
  private add(cell: number, p: PlayerNo): boolean {
    let won = false;
    const ws = this.cellWindows[cell];
    const cw = this.opt.cellWeight;
    for (let i = 0; i < ws.length; i++) {
      const wi = ws[i];
      this.total -= this.contrib(this.c1[wi], this.c2[wi]);
      if (p === 1) { this.c1[wi]++; if (this.c1[wi] === this.k) won = true; } else { this.c2[wi]++; if (this.c2[wi] === this.k) won = true; }
      this.total += this.contrib(this.c1[wi], this.c2[wi]);
    }
    if (cw) this.total += p === 1 ? cw[cell] : -cw[cell];
    return won;
  }

  private sub(cell: number, p: PlayerNo): void {
    const ws = this.cellWindows[cell];
    const cw = this.opt.cellWeight;
    for (let i = 0; i < ws.length; i++) {
      const wi = ws[i];
      this.total -= this.contrib(this.c1[wi], this.c2[wi]);
      if (p === 1) this.c1[wi]--; else this.c2[wi]--;
      this.total += this.contrib(this.c1[wi], this.c2[wi]);
    }
    if (cw) this.total -= p === 1 ? cw[cell] : -cw[cell];
  }

  make(move: number): void {
    const p = this.toMove;
    const cell = this.rules.place(this.board, move, p);
    const win = this.add(cell, p);
    this.stack.push({ cell, win: this.lastWin });
    this.lastWin = win;
    this.filled++;
    this.lo ^= this.z.a[cell * 2 + p - 1]; this.hi ^= this.z.b[cell * 2 + p - 1];
    this.toMove = p === 1 ? 2 : 1;
  }

  unmake(): void {
    const e = this.stack.pop() as { cell: number; win: boolean };
    const p: PlayerNo = this.toMove === 1 ? 2 : 1; // the player who made the move being undone
    this.sub(e.cell, p);
    this.rules.remove(this.board, e.cell);
    this.lastWin = e.win;
    this.filled--;
    this.lo ^= this.z.a[e.cell * 2 + p - 1]; this.hi ^= this.z.b[e.cell * 2 + p - 1];
    this.toMove = p;
  }

  /** Did the move just made win? Games with special win rules (exactly five) override this. */
  protected justWon(): boolean { return this.lastWin; }

  terminalScore(ply: number): number | null {
    if (this.justWon()) return -(MATE - ply);
    if (this.filled >= this.cells) return 0;
    return null;
  }

  evaluate(): number {
    let s = this.total;
    const t = this.opt.playableThreat;
    if (t !== 0) s += this.threatScan(t);
    return this.toMove === 1 ? s : -s;
  }

  /** Windows one piece short of winning whose single gap could be played right now, for each side. */
  private threatScan(bonus: number): number {
    let s = 0;
    const k = this.k; const w = this.w; const n = this.c1.length;
    for (let i = 0; i < n; i++) {
      const a = this.c1[i]; const b = this.c2[i];
      if (!((a === k - 1 && b === 0) || (b === k - 1 && a === 0))) continue;
      for (let j = 0; j < k; j++) {
        const cell = this.windows[i * k + j];
        if (this.board[cell] !== 0) continue;
        const playable = !this.cfg.gravity || cell >= this.cells - w || this.board[cell + w] !== 0;
        if (playable) s += a > 0 ? bonus * 2 : -bonus * 2; else s += a > 0 ? bonus : -bonus;
        break;
      }
    }
    return s;
  }

  hashLo(): number { return this.lo ^ (this.toMove === 2 ? 0x9e3779b9 : 0); }
  hashHi(): number { return this.hi ^ (this.toMove === 2 ? 0x85ebca6b : 0); }

  /** Is `move` an immediate win for the side to move? (Tried and taken back.) */
  winsNow(move: number): boolean {
    this.make(move);
    const t = this.lastWin;
    this.unmake();
    return t;
  }

  moves(): number[] {
    const legal = this.rules.legalMoves(this.board);
    if (legal.length <= 1) return legal;
    // Order: winning moves, then moves that stop the rival winning, then by static centre value.
    const me = this.toMove;
    const scored: { m: number; s: number }[] = [];
    for (const m of legal) {
      let s = 0;
      const cell = this.cellFor(m);
      const ws = this.cellWindows[cell];
      for (let i = 0; i < ws.length; i++) {
        const mine = me === 1 ? this.c1[ws[i]] : this.c2[ws[i]];
        const theirs = me === 1 ? this.c2[ws[i]] : this.c1[ws[i]];
        if (theirs === 0 && mine === this.k - 1) s = Math.max(s, 1000000);
        else if (mine === 0 && theirs === this.k - 1) s = Math.max(s, 100000);
        else if (theirs === 0) s += mine * mine;
        else if (mine === 0) s += theirs;
      }
      const cw = this.opt.cellWeight;
      if (cw) s += cw[cell] * 0.5;
      scored.push({ m, s });
    }
    scored.sort((a, b) => b.s - a.s);
    const lim = this.opt.moveLimit;
    const out = (lim > 0 ? scored.slice(0, Math.max(lim, scored.filter(x => x.s >= 100000).length)) : scored).map(x => x.m);
    return out;
  }

  /** The cell a move would land on, without changing anything. */
  private cellFor(move: number): number {
    if (!this.cfg.gravity) return move;
    const w = this.w;
    for (let r = this.cfg.height - 1; r >= 0; r--) if (this.board[r * w + move] === 0) return r * w + move;
    return move;
  }
}
