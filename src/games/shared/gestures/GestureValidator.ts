import type { SwipeResult } from './SwipeAnalyzer';

export type SwipeLimits = {
  /** Shortest accepted swipe in logical px: anything shorter is an accidental tap. */
  minLength: number;
  /** Shortest accepted duration in seconds (guards against a single-sample jump). */
  minDuration: number;
  /** Longest accepted duration; a finger resting there for ages is not a shot. */
  maxDuration: number;
  minSamples: number;
  /** The swipe must travel at least this far upward (negative screen y). */
  minUp: number;
};

export type SwipeVerdict = { ok: true } | { ok: false; reason: 'tooShort' | 'tooQuick' | 'tooSlow' | 'fewSamples' | 'notUpward' | 'invalid' };

export function validateSwipe(r: SwipeResult, lim: SwipeLimits): SwipeVerdict {
  if (!Number.isFinite(r.length + r.duration + r.dy + r.dx)) return { ok: false, reason: 'invalid' };
  if (r.samples < lim.minSamples) return { ok: false, reason: 'fewSamples' };
  if (r.length < lim.minLength) return { ok: false, reason: 'tooShort' };
  if (r.duration < lim.minDuration) return { ok: false, reason: 'tooQuick' };
  if (r.duration > lim.maxDuration) return { ok: false, reason: 'tooSlow' };
  if (-r.dy < lim.minUp) return { ok: false, reason: 'notUpward' };
  return { ok: true };
}
