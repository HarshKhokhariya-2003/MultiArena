import { MAX_POINTERS, TAP_SLOP_PX, type Pointer } from './InputTypes';

/** Tracks active fingers by their OS-assigned identifier. Records are pooled, so tracking never allocates per move. */
export class PointerTracker {
  private active = new Map<number, Pointer>();
  private free: Pointer[] = [];

  get size(): number { return this.active.size; }
  get(id: number): Pointer | undefined { return this.active.get(id); }
  forEach(fn: (p: Pointer) => void): void { this.active.forEach(fn); }

  add(id: number, x: number, y: number, time: number): Pointer | null {
    if (this.active.has(id)) this.remove(id); // a repeated "down" for the same id means we missed the "up"
    if (this.active.size >= MAX_POINTERS) return null;
    const p = this.free.pop() ?? { id, x, y, startX: x, startY: y, startTime: time, lastTime: time, zoneId: null, player: null, moved: false };
    p.id = id; p.x = x; p.y = y; p.startX = x; p.startY = y; p.startTime = time; p.lastTime = time;
    p.zoneId = null; p.player = null; p.moved = false;
    this.active.set(id, p);
    return p;
  }

  move(id: number, x: number, y: number, time: number): Pointer | null {
    const p = this.active.get(id);
    if (!p) return null;
    p.x = x; p.y = y; p.lastTime = time;
    if (!p.moved && Math.hypot(x - p.startX, y - p.startY) > TAP_SLOP_PX) p.moved = true;
    return p;
  }

  /** Remove and return the record's final state. The returned object is recycled on the next `add`. */
  remove(id: number): Pointer | null {
    const p = this.active.get(id);
    if (!p) return null;
    this.active.delete(id);
    this.free.push(p);
    return p;
  }

  clear(): void {
    this.active.forEach(p => this.free.push(p));
    this.active.clear();
  }
}
