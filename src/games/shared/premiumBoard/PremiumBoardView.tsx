import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { Canvas, Picture, Skia, createPicture, type SkCanvas, type SkPicture } from '@shopify/react-native-skia';
import { useSharedValue } from 'react-native-reanimated';
import { Painter } from '../rendering/Painter';
import { Gfx } from '../rendering/premium/Gfx';
import { drawBoardBase, dotOnSquare, ringOnSquare, tintSquare } from './BoardRenderer';
import { createProjection, fromDisplay, toDisplay, type Projection, type ViewMode } from './BoardProjection';
import type { BoardTheme } from './BoardThemes';

export type PieceDraw = (c: SkCanvas, p: Painter, g: Gfx, cx: number, baseY: number, size: number, alpha: number, lift: number) => void;

export interface BoardPiece { key: string; sq: number; draw: PieceDraw }
export interface PieceMotion { key: string; from: number; to: number; start: number; duration: number; /** Extra lift (in cells) at mid-flight: a knight hop or a jump. */ arc?: number }
export interface Ghost { key: string; sq: number; draw: PieceDraw; start: number; duration: number }
export interface BoardMarks {
  selected?: number | null;
  lastMove?: readonly number[];
  check?: number | null;
  legal?: readonly number[];
  captures?: readonly number[];
  hint?: readonly number[];
  /** Squares that may be picked up (forced-capture emphasis in checkers). */
  movable?: readonly number[];
}

export interface PremiumBoardViewProps {
  n: number;
  theme: BoardTheme;
  mode: ViewMode;
  flipped: boolean;
  labels: { files: string[]; ranks: string[] } | null;
  lowQuality?: boolean;
  pieces: readonly BoardPiece[];
  motions?: readonly PieceMotion[];
  ghosts?: readonly Ghost[];
  marks: BoardMarks;
  interactive: boolean;
  /** Which squares hold a piece the current user may pick up (enables drag). */
  canGrab: (sq: number) => boolean;
  onTap: (sq: number) => void;
  onGrab?: (sq: number) => void;
  onDrop: (from: number, to: number | null) => void;
  onMotionsDone?: () => void;
  /** Where a piece's base sits below its square's centre, in cells (tall pieces ~0.3, flat discs ~0.12). */
  anchor?: number;
  testID?: string;
}

const EMPTY: SkPicture = createPicture(() => undefined, Skia.XYWHRect(0, 0, 1, 1));
const SLOP = 9;
const ease = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));

interface Layout { w: number; h: number }

/**
 * The board surface shared by Chess and Checkers: draws the cached board, highlights and pieces into a single Skia picture, runs a
 * frame loop only while something is animating or being dragged, and turns touches into squares through the exact inverse
 * projection (so perspective picking is accurate). Pieces are rendered *from state*: animation never decides the game.
 */
export const PremiumBoardView = React.memo(function PremiumBoardView(props: PremiumBoardViewProps) {
  const { n, mode, interactive, testID } = props;
  const picture = useSharedValue<SkPicture>(EMPTY);
  const layout = useRef<Layout>({ w: 0, h: 0 });
  const painter = useMemo(() => new Painter(), []);
  const gfx = useMemo(() => new Gfx(), []);
  const latest = useRef(props); latest.current = props;
  const proj = useRef<Projection | null>(null);
  const raf = useRef<number | null>(null);
  const drag = useRef<{ from: number; x: number; y: number; sx: number; sy: number; active: boolean } | null>(null);
  const doneNotified = useRef<readonly PieceMotion[] | undefined>(undefined);

  useEffect(() => () => { if (raf.current !== null) cancelAnimationFrame(raf.current); painter.dispose(); gfx.dispose(); }, [painter, gfx]);

  const draw = useCallback((): boolean => {
    const pr = latest.current; const L = layout.current;
    if (L.w <= 0 || L.h <= 0) return false;
    const pj = proj.current ?? (proj.current = createProjection({ width: L.w, height: L.h, n: pr.n, mode: pr.mode }));
    const now = Date.now();
    const dragging = drag.current?.active ? drag.current : null;
    let animating = dragging !== null;
    const motionOf = new Map<string, PieceMotion>();
    for (const m of pr.motions ?? []) { if (now < m.start + m.duration) { if (!motionOf.has(m.key)) motionOf.set(m.key, m); animating = true; } }
    const ghosts = (pr.ghosts ?? []).filter(gh => now < gh.start + gh.duration);
    if (ghosts.length) animating = true;
    const low = pr.lowQuality === true;
    const key = `${pr.theme.id}|${pr.n}|${pr.mode}|${L.w}x${L.h}|${low}|${pr.labels ? pr.labels.files.join('') + pr.labels.ranks.join('') : ''}`;

    picture.value = createPicture(c => {
      gfx.cached(c, `bg|${key}`, L.w, L.h, cc => {
        // table backdrop
        cc.drawRect(Skia.XYWHRect(-600, -1200, L.w + 1200, L.h + 2400), gfx.linearPaint(0, 0, 0, L.h, [[0, pr.theme.table[0]], [1, pr.theme.table[1]]]));
        if (!low) cc.drawCircle(L.w / 2, L.h * 0.45, Math.max(L.w, L.h) * 0.75, gfx.radialPaint(L.w / 2, L.h * 0.45, Math.max(L.w, L.h) * 0.75, [[0, '#FFFFFF'], [1, '#FFFFFF00']], 0.07));
        drawBoardBase(cc, painter, gfx, pj, pr.theme, pr.labels, low);
      });
      const m = pr.marks;
      const tint = (sq: number | null | undefined, color: string, a: number) => {
        if (sq === null || sq === undefined) return;
        const d = toDisplay(sq, pr.n, pr.flipped); tintSquare(c, painter, pj, d.col, d.row, color, a);
      };
      for (const sq of m.lastMove ?? []) tint(sq, pr.theme.lastMove, 0.38);
      for (const sq of m.hint ?? []) tint(sq, pr.theme.hint, 0.5);
      if (m.check !== null && m.check !== undefined) {
        const d = toDisplay(m.check, pr.n, pr.flipped);
        const pt = pj.point(d.col + 0.5, d.row + 0.5); const s = pj.cell * pj.scaleAt(d.row + 0.5);
        c.drawCircle(pt.x, pt.y, s * 0.62, gfx.radialPaint(pt.x, pt.y, s * 0.62, [[0, pr.theme.check], [1, `${pr.theme.check}00`]], 0.85));
        tint(m.check, pr.theme.check, 0.25);
      }
      for (const sq of m.movable ?? []) tint(sq, pr.theme.select, 0.18);
      tint(m.selected, pr.theme.select, 0.5);
      for (const sq of m.legal ?? []) { const d = toDisplay(sq, pr.n, pr.flipped); dotOnSquare(c, painter, pj, d.col, d.row, pr.theme.hint, 0.78); }
      for (const sq of m.captures ?? []) { const d = toDisplay(sq, pr.n, pr.flipped); ringOnSquare(c, painter, pj, d.col, d.row, pr.theme.check, 0.85, 0.46, 3.5); }

      // collect drawables with a depth for painter's ordering
      interface Item { y: number; x: number; baseY: number; size: number; alpha: number; lift: number; draw: PieceDraw; shadow: boolean; key: string }
      const items: Item[] = [];
      const place = (sq: number, lift: number): { x: number; baseY: number; size: number; row: number } => {
        const d = toDisplay(sq, pr.n, pr.flipped);
        return placeAt(pj, d.col + 0.5, d.row + 0.5, lift, pr.anchor ?? 0.3);
      };
      for (const pc of pr.pieces) {
        if (dragging && pc.sq === dragging.from) continue;
        const mo = motionOf.get(pc.key);
        let x: number; let baseY: number; let size: number; let lift = 0; let row: number;
        if (mo) {
          const t = ease((now - mo.start) / mo.duration);
          const a = toDisplay(mo.from, pr.n, pr.flipped); const b = toDisplay(mo.to, pr.n, pr.flipped);
          const u = a.col + (b.col - a.col) * t + 0.5; const v = a.row + (b.row - a.row) * t + 0.5;
          lift = (mo.arc ?? 0) * Math.sin(Math.PI * t);
          const q = placeAt(pj, u, v, lift, pr.anchor ?? 0.3); x = q.x; baseY = q.baseY; size = q.size; row = v;
        } else { const q = place(pc.sq, 0); x = q.x; baseY = q.baseY; size = q.size; row = q.row + 0.5; }
        items.push({ y: row + (mo ? 0.6 : 0), x, baseY, size, alpha: 1, lift, draw: pc.draw, shadow: true, key: pc.key });
      }
      for (const gh of ghosts) {
        const t = (now - gh.start) / gh.duration; const q = place(gh.sq, 0);
        items.push({ y: q.row + 0.5, x: q.x, baseY: q.baseY, size: q.size * (1 - 0.1 * t), alpha: 1 - ease(t), lift: 0, draw: gh.draw, shadow: false, key: gh.key });
      }
      items.sort((a, b) => a.y - b.y);
      for (const it of items) {
        if (it.shadow && !low) shadowAt(c, gfx, it.x, it.baseY, it.size, it.lift);
        it.draw(c, painter, gfx, it.x, it.baseY - it.lift * it.size, it.size, it.alpha, it.lift);
      }
      if (dragging) {
        const pc = pr.pieces.find(p => p.sq === dragging.from);
        if (pc) {
          const size = (pj.mode === 'top' ? pj.cell : pj.cell * 0.9) * 1.12;
          const hover = toSq(pj, dragging.x, dragging.y, pr);
          if (hover !== null) { const d = toDisplay(hover, pr.n, pr.flipped); tintSquare(c, painter, pj, d.col, d.row, pr.theme.select, 0.28); }
          if (!low) shadowAt(c, gfx, dragging.x, dragging.y + size * 0.1, size, 0.35);
          pc.draw(c, painter, gfx, dragging.x, dragging.y - size * 0.3, size, 1, 0.35);
        }
      }
    }, Skia.XYWHRect(0, 0, L.w, L.h));
    return animating;
  }, [picture, painter, gfx]);

  const loop = useCallback(() => {
    raf.current = null;
    const animating = draw();
    if (animating) raf.current = requestAnimationFrame(loop);
    else {
      const ms = latest.current.motions;
      if (ms && ms.length && doneNotified.current !== ms) { doneNotified.current = ms; latest.current.onMotionsDone?.(); }
    }
  }, [draw]);

  const kick = useCallback(() => { if (raf.current === null) raf.current = requestAnimationFrame(loop); }, [loop]);

  // redraw whenever the drawing inputs change
  useEffect(() => { proj.current = null; }, [n, mode]);
  useEffect(() => { draw(); kick(); }, [props.pieces, props.marks, props.motions, props.ghosts, props.theme, props.flipped, props.labels, props.lowQuality, n, mode, draw, kick]);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    layout.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height };
    proj.current = null; gfx.clearPictures(); draw(); kick();
  }, [draw, gfx, kick]);

  const squareAtEvent = (e: GestureResponderEvent): { sq: number | null; x: number; y: number } => {
    const { locationX: x, locationY: y } = e.nativeEvent;
    const pj = proj.current;
    return { sq: pj ? toSq(pj, x, y, latest.current) : null, x, y };
  };

  const onStart = (e: GestureResponderEvent) => {
    if (!latest.current.interactive) return;
    const { sq, x, y } = squareAtEvent(e);
    drag.current = sq !== null && latest.current.canGrab(sq) ? { from: sq, x, y, sx: x, sy: y, active: false } : { from: -1, x, y, sx: x, sy: y, active: false };
  };
  const onMove = (e: GestureResponderEvent) => {
    const d = drag.current; if (!d || d.from < 0) return;
    const { x, y } = squareAtEvent(e);
    d.x = x; d.y = y;
    if (!d.active && Math.hypot(x - d.sx, y - d.sy) > SLOP) { d.active = true; latest.current.onGrab?.(d.from); }
    if (d.active) kick();
  };
  const finish = (e: GestureResponderEvent, cancelled: boolean) => {
    const d = drag.current; drag.current = null;
    if (!d) return;
    const { sq } = squareAtEvent(e);
    if (d.active) { latest.current.onDrop(d.from, cancelled ? null : sq); draw(); kick(); return; }
    if (!cancelled && sq !== null && latest.current.interactive) latest.current.onTap(sq);
  };

  return (
    <View style={styles.fill} onLayout={onLayout} testID={testID}
      onStartShouldSetResponder={() => interactive} onMoveShouldSetResponder={() => interactive}
      onResponderGrant={onStart} onResponderMove={onMove} onResponderRelease={e => finish(e, false)} onResponderTerminate={e => finish(e, true)}
      onResponderTerminationRequest={() => false}>
      <Canvas style={styles.fill} pointerEvents="none"><Picture picture={picture} /></Canvas>
    </View>
  );
});

function placeAt(pj: Projection, u: number, v: number, _lift: number, anchor: number): { x: number; baseY: number; size: number; row: number } {
  const pt = pj.point(u, v + anchor);
  return { x: pt.x, baseY: pt.y, size: pj.cell * pj.scaleAt(v) * (pj.mode === 'top' ? 0.88 : 0.84), row: Math.floor(v) };
}

function shadowAt(c: SkCanvas, g: Gfx, x: number, y: number, size: number, lift: number): void {
  g.shadow(c, x + size * 0.04, y, size * (0.34 + lift * 0.1), size * 0.11, size * 0.06, Math.max(0.15, 0.42 - lift * 0.18));
}

function toSq(pj: Projection, x: number, y: number, pr: PremiumBoardViewProps): number | null {
  // pieces stand above their squares, so aim at the visual centre of the piece body for a natural feel
  const cell = pj.squareAt(x, y);
  return cell ? fromDisplay(cell.col, cell.row, pr.n, pr.flipped) : null;
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
