import type { Difficulty } from '../../registry/gameTypes';

export type AIProfile = {
  /** Seconds between observing something and reacting to it. */
  reactionDelay: number;
  /** Seconds between decisions (decision frequency). */
  decisionInterval: number;
  /** 0..1: how precisely it aims or moves toward its target. */
  accuracy: number;
  /** 0..1: how well it predicts where a moving object will be. */
  prediction: number;
  /** 0..1: fraction of the human speed limit it may use. It can never exceed 1. */
  speed: number;
  /** Turn-based: milliseconds of "thinking" before a move. */
  thinkTimeMs: number;
};

export const AI_PROFILES: Record<Difficulty, AIProfile> = {
  easy: { reactionDelay: 0.32, decisionInterval: 0.18, accuracy: 0.55, prediction: 0.2, speed: 0.6, thinkTimeMs: 900 },
  medium: { reactionDelay: 0.18, decisionInterval: 0.1, accuracy: 0.8, prediction: 0.55, speed: 0.85, thinkTimeMs: 600 },
  hard: { reactionDelay: 0.08, decisionInterval: 0.05, accuracy: 0.95, prediction: 0.9, speed: 1, thinkTimeMs: 350 },
};

export const profileFor = (d: Difficulty): AIProfile => AI_PROFILES[d];
