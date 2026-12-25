import type { GameInput, PlayerId } from '../core/GameTypes';
import { hitRect, resolveRect } from './ControlZones';
import {
  DEFAULT_HOLD_MS, DEFAULT_SWIPE_DIST, DEFAULT_TAP_MS,
  type ControlZone, type Pointer, type PlayerInputState, type PxRect,
} from './InputTypes';
import { PointerTracker } from './PointerTracker';

type ZoneRuntime = {
  zone: ControlZone;
  px: PxRect;
  pointers: number[];
  originX: number;
  originY: number;
  axisX: number;
  axisY: number;
  x: number;
  y: number;
  holdFired: boolean;
};

const PLAYERS: readonly PlayerId[] = ['p1', 'p2'];

/**
 * Turns raw multi-touch pointers into per-player input. A finger is bound to the zone it lands in and keeps that
 * owner until it lifts or is cancelled, even if it later crosses into the other player's area, so one player can
 * never steal or interrupt the other's gesture.
 */
export class InputManager {
  private readonly tracker = new PointerTracker();
  private runtimes: ZoneRuntime[] = [];
  private width = 1;
  private height = 1;
  private listener: ((input: GameInput) => void) | null = null;
  private mapper: ((x: number, y: number) => { x: number; y: number }) | null = null;
  private enabled = true;
  private readonly states: Record<PlayerId, PlayerInputState> = {
    p1: { axisX: 0, axisY: 0, dragging: false, dragX: 0, dragY: 0, pointers: 0 },
    p2: { axisX: 0, axisY: 0, dragging: false, dragX: 0, dragY: 0, pointers: 0 },
  };
  /** Virtual (on-screen widget) axes/buttons, keyed per player. */
  private readonly vAxis: Record<PlayerId, Map<string, [number, number]>> = { p1: new Map(), p2: new Map() };
  private readonly buttons: Record<PlayerId, Map<string, number>> = { p1: new Map(), p2: new Map() };

  constructor(zones: readonly ControlZone[] = [], width = 1, height = 1) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.setZones(zones);
  }

  get activePointerCount(): number { return this.tracker.size; }

  setZones(zones: readonly ControlZone[]): void {
    this.cancelAll();
    this.runtimes = zones.map(zone => ({
      zone, px: resolveRect(zone.rect, this.width, this.height), pointers: [], originX: 0, originY: 0,
      axisX: 0, axisY: 0, x: 0, y: 0, holdFired: false,
    }));
    this.runtimes.sort((a, b) => (b.zone.priority ?? 0) - (a.zone.priority ?? 0));
  }

  setSurface(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    for (const r of this.runtimes) r.px = resolveRect(r.zone.rect, this.width, this.height);
    // Geometry changed under the fingers (rotation / resize): drop them rather than misinterpret them.
    this.cancelAll();
  }

  /** Convert surface px to the coordinates reported in tap/drag events (e.g. logical game units). */
  setCoordinateMapper(fn: ((x: number, y: number) => { x: number; y: number }) | null): void { this.mapper = fn; }
  subscribe(fn: ((input: GameInput) => void) | null): void { this.listener = fn; }

  /** While disabled (paused, countdown, finished) new touches are ignored and any held input is cleared. */
  setEnabled(on: boolean): void {
    if (this.enabled === on) return;
    this.enabled = on;
    if (!on) this.cancelAll();
  }
  get isEnabled(): boolean { return this.enabled; }

  // ---- raw pointer events -------------------------------------------------------------------------------------

  pointerDown(id: number, x: number, y: number, time: number): boolean {
    if (!this.enabled) return false;
    const p = this.tracker.add(id, x, y, time);
    if (!p) return false;
    const rt = this.pick(x, y);
    if (!rt) return false; // outside every control zone: tracked only so a later "up" is harmless
    p.zoneId = rt.zone.id;
    p.player = rt.zone.player;
    rt.pointers.push(id);
    const z = rt.zone;
    rt.x = x; rt.y = y;
    if (z.kind === 'joystick') {
      rt.originX = z.floating ? x : rt.px.x + rt.px.width / 2;
      rt.originY = z.floating ? y : rt.px.y + rt.px.height / 2;
      this.updateJoystick(rt);
    } else if (z.kind === 'button' || z.kind === 'hold') {
      this.pressButton(z.player, z.buttonId ?? z.id, true);
      rt.holdFired = false;
    } else if (z.kind === 'drag' || z.kind === 'area') {
      this.emitDrag(z.player, p, 'start', 0, 0);
    }
    this.refresh(z.player);
    return true;
  }

  pointerMove(id: number, x: number, y: number, time: number): void {
    const p = this.tracker.move(id, x, y, time);
    if (!p || !p.zoneId || !p.player) return;
    const rt = this.runtimeFor(p.zoneId);
    if (!rt) return;
    const px = rt.x;
    const py = rt.y;
    rt.x = x; rt.y = y;
    const k = rt.zone.kind;
    if (k === 'joystick') this.updateJoystick(rt);
    else if (k === 'drag' || k === 'area') this.emitDrag(p.player, p, 'move', x - px, y - py);
    this.refresh(p.player);
  }

  pointerUp(id: number, x: number, y: number, time: number): void {
    this.release(id, x, y, time, false);
  }

  pointerCancel(id: number): void {
    const p = this.tracker.get(id);
    this.release(id, p?.x ?? 0, p?.y ?? 0, p?.lastTime ?? 0, true);
  }

  /** Clear every finger and every held virtual input (pause, restart, unmount, backgrounding). */
  cancelAll(): void {
    const ids: number[] = [];
    this.tracker.forEach(p => ids.push(p.id));
    for (const id of ids) this.pointerCancel(id);
    this.tracker.clear();
    for (const rt of this.runtimes) { rt.pointers.length = 0; rt.axisX = 0; rt.axisY = 0; }
    for (const pl of PLAYERS) {
      this.vAxis[pl].clear();
      for (const [id, n] of this.buttons[pl]) if (n > 0) this.emitButton(pl, id, false);
      this.buttons[pl].clear();
      this.refresh(pl);
    }
  }

  releasePlayer(player: PlayerId): void {
    const ids: number[] = [];
    this.tracker.forEach(p => { if (p.player === player) ids.push(p.id); });
    for (const id of ids) this.pointerCancel(id);
    this.vAxis[player].clear();
    for (const [id, n] of this.buttons[player]) if (n > 0) this.emitButton(player, id, false);
    this.buttons[player].clear();
    this.refresh(player);
  }

  /** Advance time-based gestures (hold). Call once per simulation step. */
  update(now: number): void {
    for (const rt of this.runtimes) {
      if (rt.zone.kind !== 'hold' || rt.holdFired || rt.pointers.length === 0) continue;
      const p = this.tracker.get(rt.pointers[0]);
      if (!p) continue;
      const dur = now - p.startTime;
      if (dur >= (rt.zone.holdMs ?? DEFAULT_HOLD_MS)) {
        rt.holdFired = true;
        this.listener?.({ type: 'hold', player: rt.zone.player, id: rt.zone.buttonId ?? rt.zone.id, durationMs: dur });
      }
    }
  }

  // ---- virtual (widget) inputs --------------------------------------------------------------------------------

  setVirtualAxis(player: PlayerId, source: string, x: number, y: number): void {
    if (!this.enabled) return;
    if (x === 0 && y === 0) this.vAxis[player].delete(source);
    else this.vAxis[player].set(source, [x, y]);
    this.refresh(player);
    this.listener?.({ type: 'axis', player, x: this.states[player].axisX, y: this.states[player].axisY });
  }

  setVirtualButton(player: PlayerId, id: string, pressed: boolean): void {
    if (!this.enabled && pressed) return;
    this.pressButton(player, id, pressed);
  }

  /** Report a discrete input produced by a widget (tap pad, drag pad). Ignored while input is disabled. */
  emit(input: GameInput): void {
    if (this.enabled) this.listener?.(input);
  }

  // ---- queries ------------------------------------------------------------------------------------------------

  getState(player: PlayerId): Readonly<PlayerInputState> { return this.states[player]; }
  isPressed(player: PlayerId, id: string): boolean { return (this.buttons[player].get(id) ?? 0) > 0; }
  pointersOf(player: PlayerId): number { return this.states[player].pointers; }
  /** Normalised drag target (0..1 within the zone) for the player's active drag zone, or null. */
  zoneAxis(zoneId: string): { x: number; y: number } | null {
    const rt = this.runtimeFor(zoneId);
    return rt ? { x: rt.axisX, y: rt.axisY } : null;
  }

  // ---- internals ----------------------------------------------------------------------------------------------

  private runtimeFor(id: string): ZoneRuntime | undefined { return this.runtimes.find(r => r.zone.id === id); }

  private pick(x: number, y: number): ZoneRuntime | null {
    for (const rt of this.runtimes) {
      if (!hitRect(rt.px, x, y)) continue;
      const k = rt.zone.kind;
      const cap = rt.zone.maxPointers ?? (k === 'joystick' || k === 'drag' ? 1 : Infinity);
      if (rt.pointers.length >= cap) continue; // a second finger falls through to the next zone, if any
      return rt;
    }
    return null;
  }

  private release(id: number, x: number, y: number, time: number, cancelled: boolean): void {
    const p = this.tracker.get(id);
    if (!p) return;
    const zoneId = p.zoneId;
    const player = p.player;
    const startTime = p.startTime;
    const startX = p.startX;
    const startY = p.startY;
    const moved = p.moved;
    this.tracker.remove(id);
    if (!zoneId || !player) return;
    const rt = this.runtimeFor(zoneId);
    if (!rt) return;
    const i = rt.pointers.indexOf(id);
    if (i >= 0) rt.pointers.splice(i, 1);
    const z = rt.zone;
    if (z.kind === 'joystick') {
      if (rt.pointers.length === 0) { rt.axisX = 0; rt.axisY = 0; }
    } else if (z.kind === 'button' || z.kind === 'hold') {
      this.pressButton(player, z.buttonId ?? z.id, false);
    } else if (z.kind === 'drag' || z.kind === 'area') {
      const m = this.map(x, y);
      this.listener?.({ type: 'drag', player, x: m.x, y: m.y, dx: 0, dy: 0, phase: 'end', id, cancelled });
    }
    if (!cancelled && (z.kind === 'tap' || z.kind === 'area')) {
      const dur = time - startTime;
      const dist = Math.hypot(x - startX, y - startY);
      if (!moved && dur <= (z.tapMaxMs ?? DEFAULT_TAP_MS)) {
        const m = this.map(x, y);
        this.listener?.({ type: 'tap', player, x: m.x, y: m.y, id });
      } else if (z.kind === 'area' && dist >= (z.swipeMinDist ?? DEFAULT_SWIPE_DIST) && dur > 0) {
        this.listener?.({ type: 'swipe', player, dx: x - startX, dy: y - startY, speed: (dist / dur) * 1000 });
      }
    }
    this.refresh(player);
  }

  private updateJoystick(rt: ZoneRuntime): void {
    const z = rt.zone;
    const range = Math.max(1, z.maxRange ?? Math.min(this.width, this.height) * 0.15);
    const dx = rt.x - rt.originX;
    const dy = rt.y - rt.originY;
    const len = Math.hypot(dx, dy);
    const dead = z.deadZone ?? 0.12;
    const n = Math.min(len / range, 1);
    if (len < 1e-6 || n < dead) { rt.axisX = 0; rt.axisY = 0; return; }
    const mag = Math.min(1, ((n - dead) / (1 - dead)) * (z.sensitivity ?? 1));
    rt.axisX = (dx / len) * mag;
    rt.axisY = (dy / len) * mag;
  }

  private emitDrag(player: PlayerId, p: Pointer, phase: 'start' | 'move', dx: number, dy: number): void {
    const m = this.map(p.x, p.y);
    const s = this.states[player];
    s.dragging = true;
    this.listener?.({ type: 'drag', player, x: m.x, y: m.y, dx, dy, phase, id: p.id });
  }

  private pressButton(player: PlayerId, id: string, pressed: boolean): void {
    const map = this.buttons[player];
    const before = map.get(id) ?? 0;
    const after = Math.max(0, before + (pressed ? 1 : -1));
    if (after === 0) map.delete(id); else map.set(id, after);
    if ((before === 0) !== (after === 0)) this.emitButton(player, id, after > 0);
  }

  private emitButton(player: PlayerId, id: string, pressed: boolean): void {
    this.listener?.({ type: 'button', player, id, pressed });
  }

  private map(x: number, y: number): { x: number; y: number } { return this.mapper ? this.mapper(x, y) : { x, y }; }

  /** Recompute a player's aggregate state from zones and virtual widgets. */
  private refresh(player: PlayerId): void {
    const s = this.states[player];
    let ax = 0;
    let ay = 0;
    let dragging = false;
    let dx = s.dragX;
    let dy = s.dragY;
    let pointers = 0;
    for (const rt of this.runtimes) {
      if (rt.zone.player !== player) continue;
      pointers += rt.pointers.length;
      if (rt.zone.kind === 'joystick') { ax += rt.axisX; ay += rt.axisY; }
      if ((rt.zone.kind === 'drag' || rt.zone.kind === 'area') && rt.pointers.length > 0) {
        dragging = true; dx = rt.x; dy = rt.y;
      }
    }
    for (const [vx, vy] of this.vAxis[player].values()) { ax += vx; ay += vy; }
    const len = Math.hypot(ax, ay);
    if (len > 1) { ax /= len; ay /= len; }
    s.axisX = ax; s.axisY = ay; s.dragging = dragging; s.dragX = dx; s.dragY = dy; s.pointers = pointers;
  }
}
