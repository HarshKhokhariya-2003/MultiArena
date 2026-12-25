import React from 'react';
import { Circle, Ellipse, G, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { colors } from '../../theme';

type AnyProps = {
  fill?: string; stroke?: string; strokeWidth?: number; opacity?: number; children?: React.ReactNode;
  strokeLinecap?: string; strokeLinejoin?: string;
};
type El = React.ReactElement<AnyProps>;

const INK = colors.ink;
const PLATE = 'rgba(0,0,0,0.30)';
const OUTLINE = 3;

const isTranslucent = (c?: string) => typeof c === 'string' && c.startsWith('rgba');

/**
 * Turns a plain flat scene into the sticker style: ink outline on every solid shape, an ink underlay beneath thick
 * strokes, and (when `shadow` is set) a flat single-color copy used as the hard drop shadow.
 */
export function stickerize(node: React.ReactNode, shadow = false): React.ReactNode {
  return React.Children.map(node, child => {
    if (!React.isValidElement(child)) return child;
    const el = child as El;
    const p = el.props;
    if (el.type === G) return React.cloneElement(el, undefined, stickerize(p.children, shadow));
    if (el.type === SvgText) return shadow ? null : el;
    const isShape = el.type === Circle || el.type === Rect || el.type === Path || el.type === Polygon || el.type === Ellipse;
    const isLine = el.type === Line;
    if (!isShape && !isLine) return el;

    const solid = isShape && p.fill !== 'none' && !isTranslucent(p.fill);
    const stroked = !!p.stroke && !isTranslucent(p.stroke);
    const thick = stroked && (p.strokeWidth ?? 1) >= 4;

    if (shadow) {
      if ((p.opacity ?? 1) < 1) return null;
      if (solid) return React.cloneElement(el, { fill: PLATE, stroke: PLATE, strokeWidth: OUTLINE, strokeLinejoin: 'round', opacity: 1 });
      if (thick) return React.cloneElement(el, { stroke: PLATE, strokeWidth: (p.strokeWidth ?? 4) + 5, strokeLinecap: 'round', strokeLinejoin: 'round' });
      return null;
    }
    if (thick) {
      const w = (p.strokeWidth ?? 4) + 5;
      const under = React.cloneElement(el, { stroke: INK, strokeWidth: w, strokeLinecap: 'round', strokeLinejoin: 'round', opacity: 1 });
      return <G>{under}{el}</G>;
    }
    if (solid && !stroked) return React.cloneElement(el, { stroke: INK, strokeWidth: OUTLINE, strokeLinejoin: 'round' });
    return el;
  });
}
