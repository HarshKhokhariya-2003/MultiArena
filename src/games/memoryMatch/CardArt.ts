import { ClipOp, Skia, type SkCanvas } from '@shopify/react-native-skia';
import type { Painter } from '../shared/rendering/Painter';
import { darken, lighten, type Gfx } from '../shared/rendering/premium/Gfx';
import { rngFrom } from '../shared/rendering/premium/Rng';
import { COLLECTION_IDS, type CardCollection, type CardFace, type CollectionId } from './CardArtTypes';
import { ANIMALS } from './collections/animals';
import { ARCADE } from './collections/arcade';
import { FANTASY } from './collections/fantasy';
import { FRUITS } from './collections/fruits';
import { OCEAN } from './collections/ocean';
import { SPACE } from './collections/space';
import { SPORTS } from './collections/sports';
import { VEHICLES } from './collections/vehicles';
import { OUT } from './collections/shapes';

const BY_ID: Record<CollectionId, CardCollection> = {
  animals: { id: 'animals', name: 'Animals', accent: '#FF9F1C', backA: '#F0702A', backB: '#8E2F1A', faces: ANIMALS },
  fruits: { id: 'fruits', name: 'Fruits', accent: '#EF3B4F', backA: '#E0384F', backB: '#7A1E5C', faces: FRUITS },
  space: { id: 'space', name: 'Space', accent: '#8F7BFF', backA: '#4B3AA8', backB: '#14123A', faces: SPACE },
  vehicles: { id: 'vehicles', name: 'Vehicles', accent: '#3FA9F5', backA: '#2F7BE5', backB: '#12327A', faces: VEHICLES },
  sports: { id: 'sports', name: 'Sports', accent: '#4CD07A', backA: '#2FA85A', backB: '#0F4A33', faces: SPORTS },
  ocean: { id: 'ocean', name: 'Ocean', accent: '#2FD0C8', backA: '#1FA8B8', backB: '#0B3F66', faces: OCEAN },
  fantasy: { id: 'fantasy', name: 'Fantasy', accent: '#C77DFF', backA: '#9B4FD6', backB: '#3A1A6B', faces: FANTASY },
  arcade: { id: 'arcade', name: 'Arcade', accent: '#FF5FA8', backA: '#E0388F', backB: '#2A1A66', faces: ARCADE },
};

/** The eight card collections, in COLLECTION_IDS order. */
export const COLLECTIONS: readonly CardCollection[] = COLLECTION_IDS.map(id => BY_ID[id]);

export function getCollection(id: string): CardCollection {
  return (BY_ID as Record<string, CardCollection | undefined>)[id] ?? BY_ID.animals;
}

/** Face for a pair index; wraps so any index is safe. */
export function faceFor(col: CardCollection, index: number): CardFace {
  const n = col.faces.length;
  return col.faces[((Math.trunc(index) % n) + n) % n];
}

const STOCK_TOP = '#FFFCF2';
const STOCK_BOT = '#F0E4C8';
const lift8 = (v: number): number => Math.round(Math.min(1, Math.max(0, v)) * 8) / 8;

/** Contact shadow under a card; grows and softens as the card lifts. */
export function drawCardShadow(c: SkCanvas, p: Painter, g: Gfx, x: number, y: number, w: number, h: number, lift: number, low: boolean): void {
  const l = lift8(lift);
  const r = w * 0.12;
  const dy = h * (0.025 + 0.09 * l);
  if (low) { p.roundRect(c, x + w * 0.01, y + dy, w, h, r, '#000000', 0.3 - 0.1 * l); return; }
  const sigma = Math.round((w * (0.025 + 0.1 * l)) * 2) / 2;
  const grow = w * 0.03 * l;
  g.dropShadow(c, x - grow, y - grow, w + grow * 2, h + grow * 2, r, dy, Math.max(1, sigma), 0.42 - 0.17 * l);
}

/** Visible card thickness: a darker slab offset below the card. */
export function drawCardEdge(c: SkCanvas, p: Painter, x: number, y: number, w: number, h: number, thickness: number): void {
  if (thickness <= 0) return;
  p.roundRect(c, x, y + thickness, w, h, w * 0.12, '#5C4F44');
  p.roundRect(c, x, y + thickness * 0.5, w, h, w * 0.12, '#85766A');
}

/** Pulsing ring around a matched pair. `t` runs 0..1 through one pulse. */
export function drawMatchedGlow(c: SkCanvas, p: Painter, x: number, y: number, w: number, h: number, t: number, accent: string): void {
  const k = Math.min(1, Math.max(0, t));
  const grow = w * (0.02 + 0.07 * k);
  const r = w * 0.12 + grow;
  p.roundRectOutline(c, x - grow, y - grow, w + grow * 2, h + grow * 2, r, w * 0.09, accent, 0.28 * (1 - k * 0.6));
  p.roundRectOutline(c, x - grow * 0.6, y - grow * 0.6, w + grow * 1.2, h + grow * 1.2, r * 0.9, w * 0.045, accent, 0.9 - 0.5 * k);
  p.roundRectOutline(c, x - grow * 0.6, y - grow * 0.6, w + grow * 1.2, h + grow * 1.2, r * 0.9, w * 0.015, '#FFFFFF', 0.7 - 0.5 * k);
}

/** Small emblem for the middle of a card back, drawn in a -1..1 square. */
function emblem(c: SkCanvas, p: Painter, id: CollectionId, r: number, col: string): void {
  const fill = (path: string, color: string): void => {
    const sp = Skia.Path.MakeFromSVGString(path);
    if (sp) c.drawPath(sp, p.fillPaint(color));
  };
  c.save();
  c.scale(r, r);
  switch (id) {
    case 'animals': // paw
      c.drawOval(Skia.XYWHRect(-0.42, -0.02, 0.84, 0.7), p.fillPaint(col));
      [[-0.62, -0.2, 0.17], [-0.22, -0.55, 0.18], [0.22, -0.55, 0.18], [0.62, -0.2, 0.17]].forEach(([x, y, rr]) => c.drawCircle(x, y, rr, p.fillPaint(col)));
      break;
    case 'fruits': // leaf drop
      fill('M0 -0.8 Q0.7 -0.1 0.55 0.35 Q0.4 0.8 0 0.8 Q-0.4 0.8 -0.55 0.35 Q-0.7 -0.1 0 -0.8 Z', col);
      c.drawLine(0, -0.5, 0, 0.55, p.strokePaint('#00000055', 0.07), );
      break;
    case 'space': // four-point star
      fill('M0 -0.9 Q0.12 -0.12 0.9 0 Q0.12 0.12 0 0.9 Q-0.12 0.12 -0.9 0 Q-0.12 -0.12 0 -0.9 Z', col);
      break;
    case 'vehicles': { // wheel
      c.drawCircle(0, 0, 0.7, p.strokePaint(col, 0.2));
      for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4; c.drawLine(Math.cos(a) * 0.62, Math.sin(a) * 0.62, -Math.cos(a) * 0.62, -Math.sin(a) * 0.62, p.strokePaint(col, 0.1)); }
      c.drawCircle(0, 0, 0.16, p.fillPaint(col));
      break;
    }
    case 'sports': // ball with seams
      c.drawCircle(0, 0, 0.72, p.fillPaint(col));
      c.drawLine(-0.72, 0, 0.72, 0, p.strokePaint('#00000066', 0.08)); c.drawLine(0, -0.72, 0, 0.72, p.strokePaint('#00000066', 0.08));
      break;
    case 'ocean': // wave
      fill('M-0.85 0.1 Q-0.55 -0.5 -0.2 -0.1 Q0.15 -0.6 0.45 -0.2 Q0.7 -0.5 0.85 -0.1 L0.85 0.5 Q0.5 0.35 0.2 0.55 Q-0.2 0.3 -0.5 0.55 Q-0.7 0.4 -0.85 0.5 Z', col);
      break;
    case 'fantasy': // crown
      fill('M-0.75 0.5 L-0.85 -0.4 L-0.35 0.05 L0 -0.7 L0.35 0.05 L0.85 -0.4 L0.75 0.5 Z', col);
      break;
    default: // arcade: pixel diamond
      [[0, -0.6], [-0.4, -0.2], [0.4, -0.2], [-0.4, 0.2], [0.4, 0.2], [0, 0.6], [-0.8, 0], [0.8, 0]].forEach(([x, y]) => c.drawRect(Skia.XYWHRect(x - 0.17, y - 0.17, 0.34, 0.34), p.fillPaint(col)));
      c.drawRect(Skia.XYWHRect(-0.2, -0.2, 0.4, 0.4), p.fillPaint(col));
  }
  c.restore();
}

/** Premium card back: cream border, gradient field, diamond lattice, central medallion, specular edge. */
export function drawCardBack(c: SkCanvas, p: Painter, g: Gfx, x: number, y: number, w: number, h: number, col: CardCollection, low: boolean): void {
  const r = w * 0.12;
  const b = Math.max(2, w * 0.055);
  p.roundRect(c, x, y, w, h, r, OUT);
  g.vGradRRect(c, x + w * 0.012, y + w * 0.012, w - w * 0.024, h - w * 0.024, r * 0.92, [[0, '#FFFFFF'], [1, '#E9DDBF']]);
  const ix = x + b; const iy = y + b; const iw = w - b * 2; const ih = h - b * 2; const ir = r * 0.7;
  g.dGradRRect(c, ix, iy, iw, ih, ir, [[0, col.backA], [1, col.backB]]);
  // lattice
  c.save();
  c.clipRRect(Skia.RRectXY(Skia.XYWHRect(ix, iy, iw, ih), ir, ir), ClipOp.Intersect, true);
  const s = Math.max(6, w * 0.17);
  const lw = Math.max(0.8, w * 0.012);
  const diag = iw + ih;
  for (let k = -ih; k < diag; k += s) {
    c.drawLine(ix + k, iy, ix + k + ih, iy + ih, p.strokePaint('#FFFFFF', lw, 0.2));
    c.drawLine(ix + k + ih, iy, ix + k, iy + ih, p.strokePaint('#FFFFFF', lw, 0.2));
  }
  if (!low) {
    for (let a = 0; a < iw + s; a += s) for (let bb = 0; bb < ih + s; bb += s) {
      if ((Math.round(a / s) + Math.round(bb / s)) % 2 === 0) p.circle(c, ix + a, iy + bb, Math.max(0.8, w * 0.016), '#FFFFFF', 0.22);
    }
    c.drawRect(Skia.XYWHRect(ix, iy, iw, ih * 0.5), g.linearPaint(0, iy, 0, iy + ih * 0.5, [[0, '#FFFFFF2E'], [1, '#FFFFFF00']]));
  }
  c.restore();
  // inner frame
  p.roundRectOutline(c, ix + w * 0.035, iy + w * 0.035, iw - w * 0.07, ih - w * 0.07, ir * 0.7, Math.max(1, w * 0.016), lighten(col.accent, 0.35), 0.8);
  // medallion
  const cx = x + w / 2; const cy = y + h / 2; const mr = Math.min(w, h) * 0.27;
  p.circle(c, cx, cy + mr * 0.08, mr * 1.06, '#000000', 0.25);
  g.sphere(c, cx, cy, mr, darken(col.backB, 0.1));
  p.ring(c, cx, cy, mr, Math.max(1.4, w * 0.03), lighten(col.accent, 0.2));
  p.ring(c, cx, cy, mr * 0.78, Math.max(0.8, w * 0.012), '#FFFFFF', 0.55);
  c.save(); c.translate(cx, cy);
  emblem(c, p, col.id, mr * 0.5, lighten(col.accent, 0.3));
  c.restore();
  // specular edge
  if (!low) p.line(c, x + r * 0.9, y + w * 0.02, x + w - r * 0.9, y + w * 0.02, Math.max(1, w * 0.012), '#FFFFFF', 0.55);
  p.roundRectOutline(c, x, y, w, h, r, Math.max(1.4, w * 0.03), OUT, 0.9);
}

/** Cream card stock with a face illustration, a hairline accent border and corner pips. */
export function drawCardFront(c: SkCanvas, p: Painter, g: Gfx, x: number, y: number, w: number, h: number, face: CardFace, col: CardCollection, low: boolean): void {
  const r = w * 0.12;
  p.roundRect(c, x, y, w, h, r, OUT);
  g.vGradRRect(c, x + w * 0.02, y + w * 0.02, w - w * 0.04, h - w * 0.04, r * 0.88, [[0, STOCK_TOP], [1, STOCK_BOT]]);
  if (!low) {
    const rng = rngFrom(Math.round(w * 31 + h * 17));
    for (let i = 0; i < 46; i++) p.circle(c, x + w * 0.06 + rng() * w * 0.88, y + w * 0.06 + rng() * (h - w * 0.12), Math.max(0.4, w * 0.006 + rng() * w * 0.006), '#8A6A3A', 0.07 + rng() * 0.05);
  }
  p.roundRectOutline(c, x + w * 0.065, y + w * 0.065, w - w * 0.13, h - w * 0.13, r * 0.6, Math.max(0.8, w * 0.014), col.accent, 0.55);
  const size = Math.min(w, h) * 0.7;
  face.draw(c, p, g, x + w / 2, y + h / 2, size);
  const pip = Math.max(1.6, w * 0.04);
  const px = x + w * 0.145; const py = y + w * 0.145;
  p.circle(c, px, py, pip, col.accent); p.circle(c, px - pip * 0.25, py - pip * 0.25, pip * 0.35, '#FFFFFF', 0.7);
  p.circle(c, x + w - w * 0.145, y + h - w * 0.145, pip, col.accent); p.circle(c, x + w - w * 0.145 - pip * 0.25, y + h - w * 0.145 - pip * 0.25, pip * 0.35, '#FFFFFF', 0.7);
  if (!low) p.line(c, x + r * 0.9, y + w * 0.024, x + w - r * 0.9, y + w * 0.024, Math.max(1, w * 0.01), '#FFFFFF', 0.8);
  p.roundRectOutline(c, x, y, w, h, r, Math.max(1.4, w * 0.03), OUT, 0.9);
}
