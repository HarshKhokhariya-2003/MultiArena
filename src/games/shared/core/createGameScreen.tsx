import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GAME_BY_ID } from '../../registry/gameRegistry';
import type { GameScreenProps } from '../../registry/gameTypes';
import { GameplayContainer } from '../components/GameplayContainer';
import { TouchSurface } from '../controls/TouchSurface';
import { useGameLifecycle } from '../hooks/useGameLifecycle';
import { useGameQuality } from '../hooks/useGamePerformance';
import { useGameSession } from '../hooks/useGameSession';
import { GameCanvas } from '../rendering/GameCanvas';
import { deviceToGame, orientationOf, type Viewport } from '../utils/coordinateUtils';
import { buildConfiguration } from './configuration';
import type { GameConfiguration, GameModule } from './GameTypes';

/**
 * Turns a GameModule into the component the Phase 2 registry expects (`loadGameComponent`), so a finished game is
 * registered by exporting `createGameScreen(module)` as its default export. No second registry is needed.
 */
export function createGameScreen<S, A, E, C extends GameConfiguration>(module: GameModule<S, A, E, C>): React.ComponentType<GameScreenProps> {
  function GameScreen(props: GameScreenProps) {
    const { gameId, mode, difficulty, options, player1, player2, onExit, onFinish } = props;
    const config = useMemo(
      () => buildConfiguration({ gameId, mode, difficulty, options, player1, player2 }) as C,
      [gameId, mode, difficulty, options, player1, player2],
    );
    const { session, snapshot } = useGameSession(module, config);
    useGameLifecycle(session);
    const { quality } = useGameQuality(session);
    const definition = GAME_BY_ID[gameId];

    useEffect(() => {
      if (!session) return undefined;
      return session.events.on('finished', r => onFinish?.(r.winner, {
        winner: r.winner, scores: r.totalScores, roundsWon: r.roundsWon, roundCount: r.rounds.length,
        durationSec: r.durationSec, reason: r.reason, stats: r.stats,
      }));
    }, [session, onFinish]);

    const [bodyHeight, setBodyHeight] = useState(0);
    // Same band size the arena controls use, so the canvas sits exactly between them.
    const band = Math.min(170, Math.max(96, bodyHeight * 0.22)) + 8;
    const canvasInsets = module.reserveControlBands && bodyHeight > 0 ? { bottom: band, top: config.mode === 'local' ? band : 0 } : undefined;

    const onViewport = useCallback((vp: Viewport) => {
      if (!session) return;
      session.input.setCoordinateMapper((x, y) => deviceToGame(vp, x, y));
      const zones = module.createZones?.(orientationOf({ width: vp.containerWidth, height: vp.containerHeight }), session.config);
      if (zones) session.input.setZones(zones);
    }, [session]);

    return (
      <GameplayContainer session={session} snapshot={snapshot} title={definition?.title ?? module.id} definition={definition} onExit={onExit}>
        {session ? (
          <View style={styles.fill} onLayout={e => setBodyHeight(e.nativeEvent.layout.height)}>
            <TouchSurface input={session.input} testID="game-touch-surface">
              <GameCanvas session={session} quality={quality} onViewport={onViewport} insets={canvasInsets} />
            </TouchSurface>
            {module.Controls ? <View style={styles.controls} pointerEvents="box-none"><module.Controls session={session} input={session.input} /></View> : null}
          </View>
        ) : null}
      </GameplayContainer>
    );
  }
  GameScreen.displayName = `GameScreen(${module.id})`;
  return GameScreen;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  controls: { ...StyleSheet.absoluteFill },
});
