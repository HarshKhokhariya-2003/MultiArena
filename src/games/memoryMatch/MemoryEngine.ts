import { SeededRandom } from '../shared/ai/SeededRandom';
import type { Card, EndReason, EngineConfig, EnginePhase, MemorySaveData, MemoryOutcome, ResolveResult, Seat, SelectResult, TickResult } from './MemoryTypes';

/** Seeded Fisher-Yates over the numbers 0..n-1. */
export function seededOrder(n: number, seed: number): number[] {
  const rng = new SeededRandom(seed);
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = rng.int(0, i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}

/** Builds the identity layout: exactly two cards per identity, shuffled by the seed. */
export function generateLayout(cardCount: number, seed: number): number[] {
  if (cardCount < 2 || cardCount % 2 !== 0) throw new Error('Card count must be even and at least 2');
  const ids: number[] = [];
  for (let p = 0; p < cardCount / 2; p++) ids.push(p, p);
  return seededOrder(cardCount, seed).map(i => ids[i]);
}

export const isValidConfig = (c: EngineConfig): boolean =>
  Number.isInteger(c.rows) && Number.isInteger(c.cols) && c.rows >= 1 && c.cols >= 1 && (c.rows * c.cols) % 2 === 0 && c.rows * c.cols <= 64
  && (c.players === 1 || c.players === 2) && (c.turnRule === 'again' || c.turnRule === 'alternate')
  && Number.isFinite(c.previewMs) && c.previewMs >= 0 && Number.isFinite(c.seed)
  && (c.timeLimitMs === null || (Number.isFinite(c.timeLimitMs) && c.timeLimitMs > 0))
  && (c.moveLimit === null || (Number.isInteger(c.moveLimit) && c.moveLimit >= (c.rows * c.cols) / 2));

/**
 * Memory Match rules as a pure state machine. The screen drives it: `select` flips a card, and after the flip animation
 * the screen calls `resolve`. While a pair is pending (`resolving`) every further selection is refused. The game clock only
 * advances through `tick`, so pausing is simply not calling it.
 */
export class MemoryEngine {
  readonly config: EngineConfig;
  readonly cards: Card[];
  phase: EnginePhase;
  current: Seat = 0;
  scores: [number, number] = [0, 0];
  attemptsBy: [number, number] = [0, 0];
  streak: [number, number] = [0, 0];
  longest: [number, number] = [0, 0];
  attempts = 0;
  clockMs = 0;
  previewLeftMs: number;
  endReason: EndReason | null = null;
  private first: number | null = null;
  private pending: { a: number; b: number } | null = null;

  constructor(config: EngineConfig, layout?: readonly number[]) {
    if (!isValidConfig(config)) throw new Error('Invalid Memory Match configuration');
    this.config = { ...config };
    const n = config.rows * config.cols;
    const ids = layout ?? generateLayout(n, config.seed);
    this.cards = ids.map(identity => ({ identity, state: 'down', owner: -1 }));
    this.previewLeftMs = config.previewMs;
    this.phase = config.previewMs > 0 ? 'preview' : 'playing';
    if (config.previewMs > 0) for (const c of this.cards) c.state = 'up';
  }

  get pairs(): number { return this.cards.length / 2; }
  get matchedPairs(): number { return this.scores[0] + this.scores[1]; }
  get remainingPairs(): number { return this.pairs - this.matchedPairs; }
  get resolving(): boolean { return this.pending !== null; }
  get firstIndex(): number | null { return this.first; }
  get pendingPair(): { a: number; b: number } | null { return this.pending ? { ...this.pending } : null; }
  get over(): boolean { return this.phase === 'over'; }
  get movesLeft(): number | null { return this.config.moveLimit === null ? null : Math.max(0, this.config.moveLimit - this.attempts); }
  get timeLeftMs(): number | null { return this.config.timeLimitMs === null ? null : Math.max(0, this.config.timeLimitMs - this.clockMs); }
  /** Indices of cards still face down (public information, safe to give to any player). */
  faceDownIndices(): number[] { const r: number[] = []; this.cards.forEach((c, i) => { if (c.state === 'down') r.push(i); }); return r; }

  canSelect(i: number): boolean { return this.refusal(i) === null; }
  private refusal(i: number): Extract<SelectResult, { ok: false }>['reason'] | null {
    if (this.phase !== 'playing') return 'notPlaying';
    if (this.pending) return 'resolving';
    if (!Number.isInteger(i) || i < 0 || i >= this.cards.length) return 'badIndex';
    const c = this.cards[i];
    if (c.state === 'matched') return 'matched';
    if (c.state === 'up') return 'alreadyUp';
    return null;
  }

  /** Flips a card face up. The second flip of a turn locks the board until `resolve`. */
  select(i: number): SelectResult {
    const why = this.refusal(i);
    if (why) return { ok: false, reason: why };
    const card = this.cards[i];
    card.state = 'up';
    if (this.first === null) { this.first = i; return { ok: true, stage: 'first', index: i, identity: card.identity, pair: null }; }
    const a = this.first; this.first = null;
    this.pending = { a, b: i };
    this.attempts++; this.attemptsBy[this.current]++;
    return { ok: true, stage: 'second', index: i, identity: card.identity, pair: { a, b: i, match: this.cards[a].identity === card.identity } };
  }

  /** Applies the result of the pending pair: a match is collected, a mismatch turns face down. */
  resolve(): ResolveResult | null {
    const p = this.pending;
    if (!p) return null;
    this.pending = null;
    const seat = this.current;
    const A = this.cards[p.a]; const B = this.cards[p.b];
    const match = A.identity === B.identity;
    if (match) {
      A.state = 'matched'; B.state = 'matched'; A.owner = seat; B.owner = seat;
      this.scores[seat]++;
      this.streak[seat]++;
      if (this.streak[seat] > this.longest[seat]) this.longest[seat] = this.streak[seat];
    } else {
      A.state = 'down'; B.state = 'down';
      this.streak[seat] = 0;
    }
    let next: Seat = seat;
    if (this.config.players === 2 && (!match || this.config.turnRule === 'alternate')) next = seat === 0 ? 1 : 0;
    this.current = next;
    let ended: EndReason | null = null;
    if (this.remainingPairs === 0) ended = 'complete';
    else if (this.config.moveLimit !== null && this.attempts >= this.config.moveLimit) ended = 'moves';
    if (ended) this.finish(ended);
    return { match, a: p.a, b: p.b, seat, next, streak: this.streak[seat], ended };
  }

  /** Advances the game clock (and the preview countdown). Call only while the game is actually running. */
  tick(ms: number): TickResult {
    const out: TickResult = { previewEnded: false, ended: null, autoResolved: null };
    if (!(ms > 0) || this.phase === 'over') return out;
    if (this.phase === 'preview') {
      this.previewLeftMs -= ms;
      if (this.previewLeftMs <= 0) { this.endPreview(); out.previewEnded = true; }
      return out;
    }
    this.clockMs += ms;
    if (this.config.timeLimitMs !== null && this.clockMs >= this.config.timeLimitMs) {
      this.clockMs = this.config.timeLimitMs;
      if (this.pending) out.autoResolved = this.resolve();
      if ((this.phase as EnginePhase) !== 'over') this.finish('timeout');
      out.ended = this.endReason;
    }
    return out;
  }

  /** Ends the preview early (all cards turn face down) and starts play. */
  endPreview(): void {
    if (this.phase !== 'preview') return;
    for (const c of this.cards) if (c.state === 'up') c.state = 'down';
    this.previewLeftMs = 0;
    this.phase = 'playing';
  }

  private finish(reason: EndReason): void {
    this.phase = 'over';
    this.endReason = reason;
  }

  outcome(): MemoryOutcome | null {
    if (this.phase !== 'over' || !this.endReason) return null;
    const completed = this.endReason === 'complete';
    if (this.config.players === 1) return { winner: completed ? 0 : 'none', reason: this.endReason, completed };
    const [a, b] = this.scores;
    return { winner: a === b ? 'draw' : a > b ? 0 : 1, reason: this.endReason, completed };
  }

  /** True when the position can be saved: nothing face up, nothing resolving, game running. */
  isStable(): boolean { return this.phase === 'playing' && this.pending === null && this.first === null; }

  save(sig: string, extra: { ai: MemorySaveData['ai']; challenge: number; now: number }): MemorySaveData | null {
    if (!this.isStable()) return null;
    return {
      v: 1, sig, config: { ...this.config },
      cards: this.cards.map(c => ({ identity: c.identity, state: c.state === 'matched' ? 'matched' : 'down', owner: c.owner })),
      current: this.current, scores: [...this.scores], attemptsBy: [...this.attemptsBy], streak: [...this.streak], longest: [...this.longest],
      attempts: this.attempts, clockMs: this.clockMs, ai: extra.ai, challenge: extra.challenge, savedAt: extra.now,
    };
  }

  /** Rebuilds an engine from a save, or returns null when the data is malformed or inconsistent. */
  static restore(data: unknown): MemoryEngine | null {
    const d = parseSave(data);
    if (!d) return null;
    const e = new MemoryEngine({ ...d.config, previewMs: 0 }, d.cards.map(c => c.identity));
    d.cards.forEach((c, i) => { e.cards[i].state = c.state; e.cards[i].owner = c.owner; });
    e.config.previewMs = d.config.previewMs;
    e.current = d.current; e.scores = [...d.scores]; e.attemptsBy = [...d.attemptsBy]; e.streak = [...d.streak]; e.longest = [...d.longest];
    e.attempts = d.attempts; e.clockMs = d.clockMs; e.phase = 'playing'; e.previewLeftMs = 0;
    return e;
  }
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isPair = (v: unknown): v is [number, number] => Array.isArray(v) && v.length === 2 && isNum(v[0]) && isNum(v[1]) && v[0] >= 0 && v[1] >= 0 && Number.isInteger(v[0]) && Number.isInteger(v[1]);

/** Validates untrusted save data. Never throws. */
export function parseSave(data: unknown): MemorySaveData | null {
  try {
    if (!data || typeof data !== 'object') return null;
    const d = data as Record<string, unknown>;
    if (d.v !== 1 || typeof d.sig !== 'string') return null;
    const cfg = d.config as EngineConfig | undefined;
    if (!cfg || typeof cfg !== 'object' || !isValidConfig(cfg)) return null;
    const n = cfg.rows * cfg.cols;
    if (!Array.isArray(d.cards) || d.cards.length !== n) return null;
    const count = new Map<number, number>();
    const matchedBy: [number, number] = [0, 0];
    let matchedCards = 0;
    const cards: MemorySaveData['cards'] = [];
    for (const raw of d.cards as unknown[]) {
      if (!raw || typeof raw !== 'object') return null;
      const c = raw as Record<string, unknown>;
      if (!isNum(c.identity) || !Number.isInteger(c.identity) || c.identity < 0 || c.identity >= n / 2) return null;
      if (c.state !== 'down' && c.state !== 'matched') return null;
      if (c.owner !== -1 && c.owner !== 0 && c.owner !== 1) return null;
      if (c.state === 'down' && c.owner !== -1) return null;
      if (c.state === 'matched') { if (c.owner === -1 || (cfg.players === 1 && c.owner !== 0)) return null; matchedBy[c.owner]++; matchedCards++; }
      count.set(c.identity, (count.get(c.identity) ?? 0) + 1);
      cards.push({ identity: c.identity, state: c.state, owner: c.owner });
    }
    for (let id = 0; id < n / 2; id++) if (count.get(id) !== 2) return null;
    // Matched cards must come in complete pairs.
    for (let id = 0; id < n / 2; id++) { const m = cards.filter(c => c.identity === id && c.state === 'matched'); if (m.length === 1) return null; if (m.length === 2 && m[0].owner !== m[1].owner) return null; }
    if (matchedCards >= n) return null; // a finished game is never saved
    if (d.current !== 0 && d.current !== 1) return null;
    if (cfg.players === 1 && d.current !== 0) return null;
    const scores = d.scores; const attemptsBy = d.attemptsBy; const streak = d.streak; const longest = d.longest;
    if (!isPair(scores) || !isPair(attemptsBy) || !isPair(streak) || !isPair(longest)) return null;
    if (scores[0] !== matchedBy[0] / 2 || scores[1] !== matchedBy[1] / 2) return null;
    if (!isNum(d.attempts) || !Number.isInteger(d.attempts) || d.attempts < 0 || d.attempts !== attemptsBy[0] + attemptsBy[1]) return null;
    if (d.attempts < scores[0] + scores[1]) return null;
    if (cfg.moveLimit !== null && d.attempts >= cfg.moveLimit) return null;
    for (let s = 0; s < 2; s++) { if (streak[s] > longest[s] || longest[s] > scores[s] || attemptsBy[s] < scores[s]) return null; }
    if (!isNum(d.clockMs) || d.clockMs < 0 || (cfg.timeLimitMs !== null && d.clockMs >= cfg.timeLimitMs)) return null;
    let ai: MemorySaveData['ai'] = null;
    if (d.ai !== null && d.ai !== undefined) {
      const a = d.ai as { turn?: unknown; entries?: unknown };
      if (!isNum(a.turn) || !Array.isArray(a.entries) || a.entries.length > n) return null;
      const entries: Array<{ index: number; identity: number; seen: number }> = [];
      for (const raw of a.entries) {
        const e = raw as Record<string, unknown> | null;
        if (!e || !isNum(e.index) || !isNum(e.identity) || !isNum(e.seen) || !Number.isInteger(e.index) || e.index < 0 || e.index >= n) return null;
        if (cards[e.index].identity !== e.identity || cards[e.index].state !== 'down') return null;
        entries.push({ index: e.index, identity: e.identity, seen: e.seen });
      }
      ai = { turn: a.turn, entries };
    }
    if (!isNum(d.challenge) || d.challenge < 0 || !isNum(d.savedAt)) return null;
    return {
      v: 1, sig: d.sig, config: { ...cfg }, cards, current: d.current, scores: [scores[0], scores[1]], attemptsBy: [attemptsBy[0], attemptsBy[1]],
      streak: [streak[0], streak[1]], longest: [longest[0], longest[1]], attempts: d.attempts, clockMs: d.clockMs, ai, challenge: Math.floor(d.challenge), savedAt: d.savedAt,
    };
  } catch { return null; }
}
