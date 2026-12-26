import { SeededRandom } from '../shared/ai/SeededRandom';
import type { AiLevel } from './MemoryTypes';

/**
 * The computer opponent. It is deliberately isolated from the engine: this file imports nothing from MemoryEngine and
 * every decision function receives only (a) its own memory, which is fed solely by cards that were turned face up, and
 * (b) an `AiView`, which lists which positions are still available and carries no identities. The hidden board can
 * therefore never leak into a decision.
 */

/** Public information about the table: positions still face down. No identities. */
export interface AiView { readonly available: readonly number[] }

export interface AiProfile {
  /** Maximum number of observations kept (oldest are dropped first). */
  capacity: number;
  /** Chance each remembered card is forgotten at the end of every turn. */
  forget: number;
  /** Chance the computer acts on a known pair when it remembers one. */
  usePair: number;
  /** Chance it explores sensibly (unseen cards first, avoiding known mismatches) instead of a blind guess. */
  smart: number;
  /** Thinking delay range in milliseconds. */
  think: readonly [number, number];
}

export const AI_PROFILES: Readonly<Record<AiLevel, AiProfile>> = {
  beginner: { capacity: 2, forget: 0.35, usePair: 0.35, smart: 0.2, think: [750, 1100] },
  easy: { capacity: 4, forget: 0.18, usePair: 0.6, smart: 0.5, think: [650, 1000] },
  medium: { capacity: 8, forget: 0.07, usePair: 0.85, smart: 0.8, think: [550, 900] },
  hard: { capacity: 16, forget: 0.015, usePair: 1, smart: 0.97, think: [500, 800] },
  expert: { capacity: Number.POSITIVE_INFINITY, forget: 0, usePair: 1, smart: 1, think: [450, 700] },
};

export interface Observation { index: number; identity: number; seen: number }

/** What the computer remembers. Fed by `observe` only. */
export class AiMemory {
  private entries = new Map<number, Observation>();
  turn = 0;
  constructor(readonly profile: AiProfile) {}

  /** A card was legitimately turned face up for everyone to see. */
  observe(index: number, identity: number): void {
    this.entries.set(index, { index, identity, seen: this.turn });
    while (this.entries.size > this.profile.capacity) {
      let oldest: Observation | null = null;
      for (const e of this.entries.values()) if (!oldest || e.seen < oldest.seen || (e.seen === oldest.seen && e.index < oldest.index)) oldest = e;
      if (oldest) this.entries.delete(oldest.index);
    }
  }

  /** Cards that were collected can never be chosen again. */
  discard(indices: readonly number[]): void { for (const i of indices) this.entries.delete(i); }

  /** Call once at the end of every turn (either player's): each observation may be forgotten. */
  endTurn(rng: SeededRandom): void {
    this.turn++;
    if (this.profile.forget <= 0) return;
    for (const k of [...this.entries.keys()]) if (rng.chance(this.profile.forget)) this.entries.delete(k);
  }

  forgetAll(): void { this.entries.clear(); }
  has(index: number): boolean { return this.entries.has(index); }
  identityAt(index: number): number | null { return this.entries.get(index)?.identity ?? null; }
  get size(): number { return this.entries.size; }
  list(): Observation[] { return [...this.entries.values()].sort((a, b) => a.index - b.index); }

  /** Confidence 0..1 that an observation is still remembered: decays with age at the forgetting rate. */
  confidence(index: number): number {
    const e = this.entries.get(index);
    if (!e) return 0;
    return Math.pow(1 - this.profile.forget, Math.max(0, this.turn - e.seen));
  }

  /** Two remembered, available cards with the same identity. */
  knownPair(available: ReadonlySet<number>): [number, number] | null {
    const byId = new Map<number, number>();
    for (const e of this.list()) {
      if (!available.has(e.index)) continue;
      const other = byId.get(e.identity);
      if (other !== undefined) return [other, e.index];
      byId.set(e.identity, e.index);
    }
    return null;
  }

  /** A remembered available card with the given identity, other than `except`. */
  partnerOf(identity: number, except: number, available: ReadonlySet<number>): number | null {
    for (const e of this.list()) if (e.identity === identity && e.index !== except && available.has(e.index)) return e.index;
    return null;
  }

  toSave(): { turn: number; entries: Observation[] } { return { turn: this.turn, entries: this.list() }; }
  loadSave(s: { turn: number; entries: readonly Observation[] }): void {
    this.entries.clear(); this.turn = s.turn;
    for (const e of s.entries) this.entries.set(e.index, { ...e });
  }
}

/** Picks the first card of a turn. Returns an index from `view.available`. */
export function chooseFirst(memory: AiMemory, view: AiView, rng: SeededRandom): number {
  const avail = view.available;
  if (avail.length === 0) throw new Error('No card available');
  const set = new Set(avail);
  const p = memory.profile;
  const pair = memory.knownPair(set);
  if (pair && rng.chance(p.usePair)) return pair[0];
  if (rng.chance(p.smart)) {
    const unseen = avail.filter(i => !memory.has(i));
    if (unseen.length > 0) return rng.pick(unseen);
  }
  return rng.pick(avail);
}

/** Picks the second card given what the first card turned out to be. Never returns `first`. */
export function chooseSecond(memory: AiMemory, view: AiView, first: number, firstIdentity: number, rng: SeededRandom): number {
  const avail = view.available.filter(i => i !== first);
  if (avail.length === 0) throw new Error('No second card available');
  const set = new Set(avail);
  const p = memory.profile;
  const partner = memory.partnerOf(firstIdentity, first, set);
  if (partner !== null && rng.chance(p.usePair)) return partner;
  if (rng.chance(p.smart)) {
    const unseen = avail.filter(i => !memory.has(i));
    if (unseen.length > 0) return rng.pick(unseen);
    // Every other card is remembered and none matches: any choice is a known mismatch.
  }
  return rng.pick(avail);
}

/** Thinking time before a flip, in milliseconds. */
export function thinkMs(profile: AiProfile, rng: SeededRandom): number {
  return Math.round(rng.range(profile.think[0], profile.think[1]));
}

export interface CancelToken { cancelled: boolean }

/** Resolves true after `ms`, or false when the token was cancelled (so stale AI turns never act). */
export function waitCancellable(ms: number, token: CancelToken): Promise<boolean> {
  return new Promise<boolean>(resolve => { setTimeout(() => resolve(!token.cancelled), ms); });
}
