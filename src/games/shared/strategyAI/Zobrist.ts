import { SeededRandom } from '../ai/SeededRandom';

/** Two independent 32-bit random keys per (cell, player), so a position hash is 64 bits wide (one used as the map key, one to verify). */
export class Zobrist {
  readonly a: Int32Array;
  readonly b: Int32Array;
  constructor(cells: number, seed = 0x5eed) {
    const rng = new SeededRandom(seed);
    this.a = new Int32Array(cells * 2);
    this.b = new Int32Array(cells * 2);
    for (let i = 0; i < this.a.length; i++) {
      this.a[i] = Math.floor(rng.next() * 4294967296) | 0;
      this.b[i] = Math.floor(rng.next() * 4294967296) | 0;
    }
  }
}
