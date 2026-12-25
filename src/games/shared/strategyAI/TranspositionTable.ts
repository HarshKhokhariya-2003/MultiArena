export type TTFlag = 0 | 1 | 2; // exact, lower bound, upper bound
export type TTEntry = { check: number; depth: number; score: number; flag: TTFlag; move: number };

/** A bounded cache of searched positions. When it fills up it is simply emptied, so memory never grows without limit. */
export class TranspositionTable {
  private map = new Map<number, TTEntry>();
  constructor(readonly maxEntries = 60000) {}
  get size(): number { return this.map.size; }
  clear(): void { this.map.clear(); }
  probe(key: number, check: number): TTEntry | undefined {
    const e = this.map.get(key);
    return e !== undefined && e.check === check ? e : undefined;
  }
  store(key: number, check: number, depth: number, score: number, flag: TTFlag, move: number): void {
    const old = this.map.get(key);
    if (old !== undefined && old.check === check && old.depth > depth) return;
    if (old === undefined && this.map.size >= this.maxEntries) this.map.clear();
    this.map.set(key, { check, depth, score, flag, move });
  }
}
