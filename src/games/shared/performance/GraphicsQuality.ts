export type GraphicsQuality = 'low' | 'medium' | 'high';
export type QualitySetting = GraphicsQuality | 'auto';
export const QUALITY_ORDER: readonly GraphicsQuality[] = ['low', 'medium', 'high'];

/** Visual-only knobs. None of these may change gameplay or physics. */
export type QualityProfile = {
  level: GraphicsQuality;
  maxParticles: number;
  shadows: boolean;
  shadowOffset: number;
  gradients: boolean;
  decorations: boolean;
  /** Spawn multiplier for burst effects. */
  particleScale: number;
};

export const QUALITY_PROFILES: Record<GraphicsQuality, QualityProfile> = {
  low: { level: 'low', maxParticles: 24, shadows: false, shadowOffset: 0, gradients: false, decorations: false, particleScale: 0.3 },
  medium: { level: 'medium', maxParticles: 96, shadows: true, shadowOffset: 3, gradients: true, decorations: true, particleScale: 0.7 },
  high: { level: 'high', maxParticles: 240, shadows: true, shadowOffset: 4, gradients: true, decorations: true, particleScale: 1 },
};

export const isQualitySetting = (v: unknown): v is QualitySetting => v === 'auto' || v === 'low' || v === 'medium' || v === 'high';

export type AdaptiveOptions = {
  /** Frames per measurement window. */
  windowFrames?: number;
  downFps?: number;
  upFps?: number;
  /** Consecutive bad windows before stepping down. */
  downWindows?: number;
  /** Consecutive good windows before stepping up (higher, so we do not flap). */
  upWindows?: number;
  /** Minimum frames between two changes. */
  cooldownFrames?: number;
  targetFps?: number;
};

/**
 * Automatic quality control with hysteresis: it measures whole windows rather than single frames, needs several
 * consecutive bad windows to drop and many good ones to rise, and waits between changes.
 */
export class AdaptiveQuality {
  level: GraphicsQuality;
  private frames = 0;
  private ms = 0;
  private bad = 0;
  private good = 0;
  private sinceChange = Infinity;
  private readonly o: Required<AdaptiveOptions>;

  constructor(start: GraphicsQuality = 'high', ceiling: GraphicsQuality = 'high', options: AdaptiveOptions = {}) {
    this.level = start;
    this.ceiling = ceiling;
    this.o = { windowFrames: 90, downFps: 50, upFps: 57, downWindows: 2, upWindows: 4, cooldownFrames: 300, targetFps: 60, ...options };
  }
  ceiling: GraphicsQuality;

  /** Feed one frame duration (ms). Returns the new level when it changed, else null. */
  record(frameMs: number): GraphicsQuality | null {
    this.frames++;
    this.sinceChange++;
    this.ms += Math.min(frameMs, 250);
    if (this.frames < this.o.windowFrames) return null;
    const fps = (this.frames / this.ms) * 1000;
    this.frames = 0;
    this.ms = 0;
    if (fps < this.o.downFps) { this.bad++; this.good = 0; }
    else if (fps >= this.o.upFps) { this.good++; this.bad = 0; }
    else { this.bad = 0; this.good = 0; }
    if (this.sinceChange < this.o.cooldownFrames) return null;
    const i = QUALITY_ORDER.indexOf(this.level);
    if (this.bad >= this.o.downWindows && i > 0) return this.change(QUALITY_ORDER[i - 1]);
    if (this.good >= this.o.upWindows && i < QUALITY_ORDER.indexOf(this.ceiling)) return this.change(QUALITY_ORDER[i + 1]);
    return null;
  }

  private change(to: GraphicsQuality): GraphicsQuality {
    this.level = to;
    this.bad = 0;
    this.good = 0;
    this.sinceChange = 0;
    return to;
  }
}
