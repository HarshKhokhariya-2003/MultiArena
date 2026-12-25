import React, { useEffect, useRef } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Canvas, Picture, Skia, createPicture, type SkPicture } from '@shopify/react-native-skia';
import { useSharedValue } from 'react-native-reanimated';
import type { GameSession } from '../core/GameSession';
import type { RenderContext } from '../core/GameTypes';
import { useGameViewport } from '../hooks/useGameViewport';
import type { QualityProfile } from '../performance/GraphicsQuality';
import type { Insets } from '../utils/coordinateUtils';

type Props = {
  session: GameSession<any, any, any, any>;
  quality: React.MutableRefObject<QualityProfile>;
  style?: StyleProp<ViewStyle>;
  insets?: Partial<Insets>;
  /** Called with the measured viewport so overlays and input can map coordinates. */
  onViewport?: (vp: NonNullable<ReturnType<typeof useGameViewport>['viewport']>) => void;
};

const EMPTY: SkPicture = createPicture(() => undefined, Skia.XYWHRect(0, 0, 1, 1));

/**
 * The one Skia surface for a real-time game. Each frame the session's renderer records a picture in logical
 * coordinates (scaled and letterboxed into the container) and hands it to Skia through a shared value, so React
 * does not re-render per frame and the canvas never holds thousands of views.
 */
export const GameCanvas = React.memo(function GameCanvas({ session, quality, style, insets, onViewport }: Props) {
  const logical = session.module.logicalSize;
  const { viewport, onLayout } = useGameViewport(logical, insets);
  const picture = useSharedValue<SkPicture>(EMPTY);
  const vp = useRef(viewport);
  vp.current = viewport;

  useEffect(() => { if (viewport) onViewport?.(viewport); }, [viewport, onViewport]);

  useEffect(() => {
    const renderer = session.module.renderer;
    session.setRenderTarget((alpha, state, time) => {
      const v = vp.current;
      if (!v) return;
      const rc: RenderContext = { width: logical.width, height: logical.height, alpha, quality: quality.current, time };
      picture.value = createPicture(canvas => {
        canvas.save();
        canvas.translate(v.offsetX, v.offsetY);
        canvas.scale(v.scale, v.scale);
        renderer.draw(canvas, state, rc);
        canvas.restore();
      }, Skia.XYWHRect(0, 0, v.containerWidth, v.containerHeight));
    });
    return () => session.setRenderTarget(null);
  }, [session, picture, quality, logical.width, logical.height]);

  return (
    <View style={[styles.fill, style]} onLayout={onLayout} pointerEvents="none">
      <Canvas style={styles.fill}>
        <Picture picture={picture} />
      </Canvas>
    </View>
  );
});

const styles = StyleSheet.create({ fill: { flex: 1 } });
