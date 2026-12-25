import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AnimatedPressable } from '../../components/common/AnimatedPressable';
import { ArcadeButton } from '../../components/common/ArcadeButton';
import { CategoryChip } from '../../components/arcade/CategoryChip';
import type { RootScreenProps } from '../../navigation/types';
import { DEFAULT_P1, DEFAULT_P2 } from '../../stores/usePlayerStore';
import { gameColors as colors, radius, spacing, typography } from '../../theme';
import { GameplayContainer } from '../shared/components/GameplayContainer';
import { buildConfiguration } from '../shared/core/configuration';
import { TouchSurface } from '../shared/controls/TouchSurface';
import { useGameLifecycle } from '../shared/hooks/useGameLifecycle';
import { useGamePerformance, useGameQuality } from '../shared/hooks/useGamePerformance';
import { useGameSession } from '../shared/hooks/useGameSession';
import type { GameConfiguration } from '../shared/core/GameTypes';
import type { QualitySetting } from '../shared/performance/GraphicsQuality';
import { GameCanvas } from '../shared/rendering/GameCanvas';
import { GameDebugOverlay } from '../shared/rendering/GameDebugOverlay';
import { deviceToGame, type Viewport } from '../shared/utils/coordinateUtils';
import { DEFAULT_PARAMS, MAX_BALLS, PG_H, PG_W, fireFastBall, playgroundModule, resetPlayground, setBallCount, setMaterial, type PlaygroundParams } from './PlaygroundScene';

const QUALITY_CHOICES: ReadonlyArray<{ id: QualitySetting; label: string }> = [
  { id: 'auto', label: 'Auto' }, { id: 'low', label: 'Low' }, { id: 'medium', label: 'Medium' }, { id: 'high', label: 'High' },
];

const Stepper = ({ label, value, onMinus, onPlus, testID }: { label: string; value: string; onMinus: () => void; onPlus: () => void; testID: string }) => (
  <View style={styles.stepper}>
    <Text style={styles.stepLabel}>{label}</Text>
    <View style={styles.stepRow}>
      <AnimatedPressable testID={`${testID}-minus`} onPress={onMinus} accessibilityLabel={`Decrease ${label}`} style={styles.stepBtn}><Text style={styles.stepGlyph}>-</Text></AnimatedPressable>
      <Text style={styles.stepValue} testID={`${testID}-value`}>{value}</Text>
      <AnimatedPressable testID={`${testID}-plus`} onPress={onPlus} accessibilityLabel={`Increase ${label}`} style={styles.stepBtn}><Text style={styles.stepGlyph}>+</Text></AnimatedPressable>
    </View>
  </View>
);

/** Developer-only engine test bench. Registered in navigation only when __DEV__ is true. */
export function EnginePlaygroundScreen({ navigation }: RootScreenProps<'EnginePlayground'>) {
  const config = useMemo<GameConfiguration>(() => ({
    ...buildConfiguration({ gameId: 'pingPong', mode: 'local', difficulty: 'medium', options: {}, player1: DEFAULT_P1, player2: DEFAULT_P2 }),
    gameId: 'enginePlayground',
    countdownSec: 1,
  }), []);
  const { session, snapshot } = useGameSession(playgroundModule, config);
  useGameLifecycle(session);
  const [qualitySetting, setQualitySetting] = useState<QualitySetting>('auto');
  const { quality, level } = useGameQuality(session, qualitySetting);
  const [debug, setDebug] = useState(true);
  const [params, setParams] = useState<PlaygroundParams>(DEFAULT_PARAMS);
  const perf = useGamePerformance(session, debug);

  const onViewport = useCallback((vp: Viewport) => {
    if (!session) return;
    session.input.setCoordinateMapper((x, y) => deviceToGame(vp, x, y));
    // Two independent drag zones: the top and bottom halves of the arena, expressed relative to the touch surface.
    const arenaTop = vp.offsetY / vp.containerHeight;
    const arenaH = (PG_H * vp.scale) / vp.containerHeight;
    const left = vp.offsetX / vp.containerWidth;
    const width = (PG_W * vp.scale) / vp.containerWidth;
    session.input.setZones([
      { id: 'p2-area', player: 'p2', kind: 'drag', rect: { x: left, y: arenaTop, width, height: arenaH / 2 } },
      { id: 'p1-area', player: 'p1', kind: 'drag', rect: { x: left, y: arenaTop + arenaH / 2, width, height: arenaH / 2 } },
    ]);
  }, [session]);

  useEffect(() => { if (session?.state) session.state.debug = debug; }, [session, debug, snapshot.status]);

  const material = (patch: Partial<PlaygroundParams>) => {
    const s = session?.state;
    if (!s) return;
    setMaterial(s, patch);
    setParams({ ...s.params });
  };
  const balls = (n: number) => {
    const s = session?.state;
    if (!s || !session) return;
    setBallCount(s, n, { rng: session.rng });
    setParams({ ...s.params });
  };
  const round = (v: number) => Math.round(v * 100) / 100;
  const s = session?.state;
  const extra = s ? `${snapshot.status}  t=${snapshot.elapsed.toFixed(1)}s  collisions ${s.collisions}  goals ${s.goalHits}  substeps ${s.world.stats.substeps}` : undefined;
  if (session && s) { session.monitor.bodies = s.world.bodies.length; session.monitor.collisionChecks = s.world.stats.collisionChecks; session.monitor.particles = s.particles.active; }

  return (
    <GameplayContainer session={session} snapshot={snapshot} title="Engine playground" onExit={navigation.goBack}>
      <View style={styles.fill}>
        <View style={styles.canvas}>
          {session ? (
            <TouchSurface input={session.input} testID="playground-surface">
              <GameCanvas session={session} quality={quality} onViewport={onViewport} />
            </TouchSurface>
          ) : null}
          <GameDebugOverlay snapshot={perf} quality={level} extra={extra} />
        </View>
        <ScrollView style={styles.panel} contentContainerStyle={styles.panelContent} testID="playground-panel">
          <View style={styles.grid}>
            <Stepper testID="pg-speed" label="Launch speed" value={`x${round(params.speed)}`} onMinus={() => material({ speed: Math.max(0.25, round(params.speed - 0.25)) })} onPlus={() => material({ speed: Math.min(5, round(params.speed + 0.25)) })} />
            <Stepper testID="pg-rest" label="Restitution" value={round(params.restitution).toFixed(2)} onMinus={() => material({ restitution: Math.max(0, round(params.restitution - 0.1)) })} onPlus={() => material({ restitution: Math.min(1, round(params.restitution + 0.1)) })} />
            <Stepper testID="pg-fric" label="Friction" value={round(params.friction).toFixed(2)} onMinus={() => material({ friction: Math.max(0, round(params.friction - 0.1)) })} onPlus={() => material({ friction: Math.min(1, round(params.friction + 0.1)) })} />
            <Stepper testID="pg-balls" label="Balls" value={String(params.balls)} onMinus={() => balls(params.balls - 1)} onPlus={() => balls(params.balls + 1)} />
          </View>
          <Text style={styles.section}>Stress test</Text>
          <View style={styles.chips}>
            {[6, 25, 100, MAX_BALLS].map(n => <CategoryChip key={n} testID={`pg-count-${n}`} label={String(n)} selected={params.balls === n} onPress={() => balls(n)} />)}
          </View>
          <Text style={styles.section}>Graphics quality</Text>
          <View style={styles.chips}>
            {QUALITY_CHOICES.map(q => <CategoryChip key={q.id} testID={`pg-quality-${q.id}`} label={q.label} selected={qualitySetting === q.id} onPress={() => setQualitySetting(q.id)} />)}
          </View>
          <View style={styles.actions}>
            <View style={styles.flex}><ArcadeButton testID="pg-fast" label="Fire fast ball" variant="secondary" compact onPress={() => s && fireFastBall(s)} /></View>
            <View style={styles.flex}><ArcadeButton testID="pg-reset" label="Reset scene" variant="ghost" compact onPress={() => { if (session?.state) { resetPlayground(session.state, session.context); setParams({ ...session.state.params }); } }} /></View>
          </View>
          <View style={styles.actions}>
            <View style={styles.flex}><ArcadeButton testID="pg-debug" label={debug ? 'Debug on' : 'Debug off'} variant={debug ? 'primary' : 'ghost'} compact onPress={() => setDebug(d => !d)} /></View>
          </View>
        </ScrollView>
      </View>
    </GameplayContainer>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  canvas: { flex: 1, minHeight: 200 },
  panel: { maxHeight: 250, borderTopWidth: 3, borderTopColor: colors.ink, backgroundColor: colors.card },
  panelContent: { padding: spacing.md, gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  stepper: { width: '48.5%', backgroundColor: colors.cardRaised, borderRadius: radius.md, borderWidth: 3, borderColor: colors.ink, padding: spacing.sm },
  stepLabel: { ...typography.caption, fontSize: 12, color: colors.textMuted, textTransform: 'uppercase' },
  stepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  stepBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accent, borderWidth: 3, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  stepGlyph: { ...typography.title, fontSize: 20, color: colors.ink, lineHeight: 24 },
  stepValue: { ...typography.heading, fontSize: 18, color: colors.text },
  section: { ...typography.heading, fontSize: 16, color: colors.text, marginTop: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
