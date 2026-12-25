import { Skia, type SkCanvas, type SkPath } from '@shopify/react-native-skia';
import type { Painter } from '../shared/rendering/Painter';
import { Gfx, darken, lighten } from '../shared/rendering/premium/Gfx';

/** Original checkers piece artwork: stacked discs with visible thickness, drawn with Skia gradients and paths. Unit = one board cell. */
export type CheckersFinish = 'wood' | 'gloss' | 'metal' | 'marble' | 'crystal' | 'champion';
export interface CheckersTone { top: string; hi: string; side: string; edge: string; mark: string }
export interface CheckersPieceStyle { id: string; name: string; description: string; finish: CheckersFinish; first: CheckersTone; second: CheckersTone }

export const CHECKERS_PIECE_STYLES: readonly CheckersPieceStyle[] = [
  { id: 'wooden', name: 'Traditional Wooden', description: 'Turned cherry and ebony discs.', finish: 'wood',
    first: { top: '#C8553A', hi: '#E88E6E', side: '#7C2C1A', edge: '#44140A', mark: '#8E3220' }, second: { top: '#3A2E2A', hi: '#6B5A52', side: '#17100E', edge: '#080403', mark: '#54433C' } },
  { id: 'gloss', name: 'Polished Red and Black', description: 'High-gloss lacquer.', finish: 'gloss',
    first: { top: '#E23B34', hi: '#FF9A8F', side: '#8E1511', edge: '#4A0907', mark: '#B8231D' }, second: { top: '#23232B', hi: '#6E6E80', side: '#0B0B0F', edge: '#000000', mark: '#3A3A46' } },
  { id: 'metal', name: 'Metallic Coins', description: 'Struck gold and steel coins.', finish: 'metal',
    first: { top: '#E7BE4E', hi: '#FFF2B5', side: '#9B7416', edge: '#5C430A', mark: '#C9A031' }, second: { top: '#8C98A8', hi: '#E2E9F2', side: '#4A5360', edge: '#232932', mark: '#6C7888' } },
  { id: 'marble', name: 'Marble Stones', description: 'Carved white and black marble.', finish: 'marble',
    first: { top: '#EDEAE4', hi: '#FFFFFF', side: '#AEA89E', edge: '#6A655D', mark: '#A29C92' }, second: { top: '#2D2D36', hi: '#666676', side: '#101015', edge: '#030304', mark: '#C9B26A' } },
  { id: 'crystal', name: 'Crystal Tokens', description: 'Translucent faceted tokens.', finish: 'crystal',
    first: { top: '#FF8FA0', hi: '#FFE3E8', side: '#C24A60', edge: '#7A1F33', mark: '#FFFFFF' }, second: { top: '#6FB6FF', hi: '#E1F1FF', side: '#2F6DB8', edge: '#14407A', mark: '#FFFFFF' } },
  { id: 'champion', name: 'Championship Pieces', description: 'Tournament discs with a star crest.', finish: 'champion',
    first: { top: '#F2F0EA', hi: '#FFFFFF', side: '#B9B4A8', edge: '#5B574D', mark: '#D23B30' }, second: { top: '#2B3A55', hi: '#6C84B0', side: '#121B2C', edge: '#05080F', mark: '#F3C74A' } },
];
export const findCheckersPieceStyle = (id: unknown): CheckersPieceStyle => CHECKERS_PIECE_STYLES.find(s => s.id === id) ?? CHECKERS_PIECE_STYLES[0];

let crown: SkPath | null = null;
const crownPath = (): SkPath => {
  if (crown) return crown;
  const b = Skia.PathBuilder.Make();
  b.moveTo(-0.2, 0); b.lineTo(-0.23, -0.18); b.lineTo(-0.11, -0.08); b.lineTo(0, -0.22); b.lineTo(0.11, -0.08); b.lineTo(0.23, -0.18); b.lineTo(0.2, 0); b.close();
  crown = b.build();
  return crown;
};

const R = 0.37; const TH = 0.12; const SQ = 0.78;

export function drawCheckersPiece(c: SkCanvas, p: Painter, g: Gfx, king: boolean, first: boolean, style: CheckersPieceStyle, cx: number, baseY: number, size: number, alpha = 1, low = false): void {
  const t = first ? style.first : style.second;
  c.save(); c.translate(cx, baseY); c.scale(size, size);
  const sw = Math.max(0.012, 1.4 / size);
  const disc = (lift: number): void => {
    const y = -lift;
    // side wall
    c.drawRect(Skia.XYWHRect(-R, y - TH, R * 2, TH), g.linearPaint(-R, 0, R, 0, [[0, darken(t.side, 0.2)], [0.35, lighten(t.side, 0.15)], [1, darken(t.side, 0.45)]], alpha));
    c.drawOval(Skia.XYWHRect(-R, y - R * SQ, R * 2, R * SQ * 2), g.linearPaint(-R, 0, R, 0, [[0, darken(t.side, 0.2)], [0.35, lighten(t.side, 0.15)], [1, darken(t.side, 0.45)]], alpha));
    // top face
    c.save(); c.translate(0, y - TH);
    c.drawOval(Skia.XYWHRect(-R, -R * SQ, R * 2, R * SQ * 2), g.radialPaint(-R * 0.3, -R * 0.35, R * 1.6, [[0, t.hi], [0.45, t.top], [1, darken(t.top, 0.3)]], alpha));
    c.drawOval(Skia.XYWHRect(-R, -R * SQ, R * 2, R * SQ * 2), p.strokePaint(t.edge, sw, alpha * 0.9));
    c.drawOval(Skia.XYWHRect(-R * 0.68, -R * SQ * 0.68, R * 1.36, R * SQ * 1.36), p.strokePaint(t.mark, sw * 1.4, alpha * 0.8));
    if (!low) {
      if (style.finish === 'metal') {
        c.drawOval(Skia.XYWHRect(-R * 0.84, -R * SQ * 0.84, R * 1.68, R * SQ * 1.68), p.strokePaint(t.hi, sw, alpha * 0.55));
        c.drawOval(Skia.XYWHRect(-R * 0.45, -R * SQ * 0.45, R * 0.9, R * SQ * 0.9), p.strokePaint(t.edge, sw, alpha * 0.4));
      } else if (style.finish === 'marble') {
        c.drawLine(-R * 0.6, R * SQ * 0.2, R * 0.2, -R * SQ * 0.7, p.strokePaint(first ? '#8D8A86' : t.mark, sw, alpha * 0.55));
        c.drawLine(-R * 0.1, R * SQ * 0.5, R * 0.6, -R * SQ * 0.1, p.strokePaint(first ? '#8D8A86' : t.mark, sw, alpha * 0.4));
      } else if (style.finish === 'crystal') {
        c.drawLine(-R * 0.5, 0, R * 0.5, 0, p.strokePaint('#FFFFFF', sw, alpha * 0.5));
        c.drawLine(0, -R * SQ * 0.55, 0, R * SQ * 0.55, p.strokePaint('#FFFFFF', sw, alpha * 0.5));
        c.drawLine(-R * 0.35, -R * SQ * 0.4, R * 0.35, R * SQ * 0.4, p.strokePaint('#FFFFFF', sw, alpha * 0.35));
      } else if (style.finish === 'champion') {
        const b = Skia.PathBuilder.Make();
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const rr = i % 2 === 0 ? R * 0.34 : R * 0.15; const px = Math.cos(a) * rr; const py = Math.sin(a) * rr * SQ; if (i === 0) b.moveTo(px, py); else b.lineTo(px, py); }
        b.close(); c.drawPath(b.build(), p.fillPaint(t.mark, alpha));
      } else if (style.finish === 'wood') {
        for (let i = -2; i <= 2; i++) c.drawLine(-R * 0.55, i * R * SQ * 0.22, R * 0.55, i * R * SQ * 0.22 + 0.01, p.strokePaint(darken(t.top, 0.5), sw * 0.8, alpha * 0.22));
      } else {
        c.drawOval(Skia.XYWHRect(-R * 0.55, -R * SQ * 0.75, R * 0.5, R * SQ * 0.3), p.fillPaint('#FFFFFF', alpha * 0.4));
      }
    }
    c.restore();
  };
  disc(0);
  if (king) {
    disc(TH * 1.15);
    c.save(); c.translate(0, -TH * 2.15 - 0.03);
    c.drawPath(crownPath(), p.fillPaint(first ? '#FFD54A' : '#FFD54A', alpha));
    c.drawPath(crownPath(), p.strokePaint(darken('#9A6A00', 0.2), sw, alpha));
    c.drawCircle(0, -0.24, 0.028, p.fillPaint('#FFF3B0', alpha));
    c.restore();
  }
  c.restore();
}
