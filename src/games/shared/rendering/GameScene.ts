import type { SkCanvas } from '@shopify/react-native-skia';
import type { RenderContext } from '../core/GameTypes';
import { Painter } from './Painter';

export type SceneLayer = 'background' | 'arena' | 'bodies' | 'effects' | 'hud';
const ORDER: readonly SceneLayer[] = ['background', 'arena', 'bodies', 'effects', 'hud'];
export type LayerDraw<S> = (canvas: SkCanvas, state: Readonly<S>, rc: RenderContext, painter: Painter) => void;

/** Ordered drawing layers so a game describes *what* to draw and the scene decides *when*. */
export class GameScene<S> {
  readonly painter = new Painter();
  private layers: Record<SceneLayer, LayerDraw<S>[]> = { background: [], arena: [], bodies: [], effects: [], hud: [] };

  add(layer: SceneLayer, fn: LayerDraw<S>): this {
    this.layers[layer].push(fn);
    return this;
  }

  draw(canvas: SkCanvas, state: Readonly<S>, rc: RenderContext): void {
    for (const l of ORDER) for (const fn of this.layers[l]) fn(canvas, state, rc, this.painter);
  }

  dispose(): void { this.painter.dispose(); }
}
