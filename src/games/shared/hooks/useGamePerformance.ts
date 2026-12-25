import { useEffect, useRef, useState } from 'react';
import type { GameSession } from '../core/GameSession';
import { AdaptiveQuality, QUALITY_PROFILES, type GraphicsQuality, type QualityProfile, type QualitySetting } from '../performance/GraphicsQuality';
import type { PerformanceSnapshot } from '../performance/PerformanceMonitor';
import { useSettingsStore } from '../../../stores/useSettingsStore';

/**
 * Resolves the quality profile from the user's setting. In `auto` mode it adapts to measured frame times with
 * hysteresis. The profile lives in a ref (read by the renderer every frame); React state only changes when the
 * level changes, which is rare.
 */
export function useGameQuality(session: GameSession<any, any, any, any> | null, override?: QualitySetting): { quality: React.MutableRefObject<QualityProfile>; level: GraphicsQuality } {
  const setting = useSettingsStore(s => s.graphicsQuality);
  const lowEffects = useSettingsStore(s => s.lowEffects);
  const chosen: QualitySetting = override ?? setting;
  const ceiling: GraphicsQuality = lowEffects ? 'low' : 'high';
  const start: GraphicsQuality = chosen === 'auto' ? (lowEffects ? 'low' : 'high') : chosen;
  const quality = useRef<QualityProfile>(QUALITY_PROFILES[start]);
  const [level, setLevel] = useState<GraphicsQuality>(start);

  useEffect(() => {
    quality.current = QUALITY_PROFILES[start];
    setLevel(start);
    if (!session || chosen !== 'auto') return undefined;
    const adaptive = new AdaptiveQuality(start, ceiling);
    session.frameListener = ms => {
      const next = adaptive.record(ms);
      if (next) { quality.current = QUALITY_PROFILES[next]; setLevel(next); }
    };
    return () => { session.frameListener = null; };
  }, [session, chosen, start, ceiling]);

  return { quality, level };
}

/** Polls the performance monitor at a low rate for debug displays (never per frame). */
export function useGamePerformance(session: GameSession<any, any, any, any> | null, enabled: boolean, intervalMs = 500): PerformanceSnapshot | null {
  const [snap, setSnap] = useState<PerformanceSnapshot | null>(null);
  useEffect(() => {
    if (!session || !enabled) { setSnap(null); return undefined; }
    const id = setInterval(() => setSnap(session.monitor.snapshot()), intervalMs);
    return () => clearInterval(id);
  }, [session, enabled, intervalMs]);
  return snap;
}
