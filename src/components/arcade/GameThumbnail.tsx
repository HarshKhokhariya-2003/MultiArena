import React from 'react';
import { View } from 'react-native';
import Svg, { G, Rect } from 'react-native-svg';
import type { GameDefinition } from '../../games/registry/gameTypes';
import { radius as radii, sticker } from '../../theme';
import { StickerSurface } from '../common/StickerSurface';
import { SCENES } from './thumbnailScenes';
import { stickerize } from './stickerize';

const FACE = { flex: 1 } as const;

type Props = { game: GameDefinition; size?: number; width?: number; height?: number; rounded?: number };

/**
 * Original per-game artwork in the sticker-flat style: bright flat tile, ink outline, hard shadow plate.
 * `width`/`height` are the outer size including the shadow plate. Static, so it never animates or re-renders.
 */
export const GameThumbnail = React.memo(function GameThumbnail({ game, size, width, height, rounded = radii.lg }: Props) {
  const w = width ?? size ?? 100;
  const h = height ?? size ?? 100;
  const small = Math.min(w, h) < 96;
  const dx = small ? 2 : sticker.dx;
  const dy = small ? 3 : sticker.dy;
  const border = small ? 2.5 : sticker.border;
  const innerW = w - dx - border * 2;
  const innerH = h - dy - border * 2;

  // Fit the 100x100 scene inside any box without cropping; the backdrop extends to fill the extra area.
  const vbW = 100 * Math.max(1, innerW / innerH);
  const vbH = 100 * Math.max(1, innerH / innerW);
  const vbX = 50 - vbW / 2;
  const vbY = 50 - vbH / 2;
  const scene = SCENES[game.id](game.accent);

  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <StickerSurface color={game.background[0]} radius={rounded} small={small} style={{ width: w, height: h }} faceStyle={FACE}>
        <Svg width={innerW} height={innerH} viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`} preserveAspectRatio="xMidYMid meet">
          <Rect x={vbX} y={vbY} width={vbW} height={vbH} fill={game.background[0]} />
          <G transform="translate(3 4)">{stickerize(scene, true)}</G>
          <G>{stickerize(scene)}</G>
        </Svg>
      </StickerSurface>
    </View>
  );
});
