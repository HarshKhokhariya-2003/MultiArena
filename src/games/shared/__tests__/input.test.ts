import { splitZones, validateZones } from '../input/ControlZones';
import type { ControlZone } from '../input/InputTypes';
import { InputManager } from '../input/InputManager';
import { PointerTracker } from '../input/PointerTracker';
import type { GameInput } from '../core/GameTypes';
import { deviceToGame, fitViewport, gameToDevice, insideLogical, orientationOf } from '../utils/coordinateUtils';

const W = 400;
const H = 800;

function make(zones: ControlZone[]) {
  const im = new InputManager(zones, W, H);
  const events: GameInput[] = [];
  im.subscribe(e => events.push(e));
  return { im, events };
}

const halves = () => splitZones('portrait', 'drag');

describe('PointerTracker', () => {
  it('tracks pointers by id and recycles records', () => {
    const t = new PointerTracker();
    const a = t.add(1, 10, 10, 0);
    t.add(2, 50, 50, 0);
    expect(t.size).toBe(2);
    t.remove(1);
    const c = t.add(3, 0, 0, 0);
    expect(c).toBe(a); // pooled
    expect(t.get(3)?.id).toBe(3);
  });

  it('marks a pointer as moved only beyond the slop distance', () => {
    const t = new PointerTracker();
    t.add(1, 0, 0, 0);
    t.move(1, 5, 0, 10);
    expect(t.get(1)?.moved).toBe(false);
    t.move(1, 30, 0, 20);
    expect(t.get(1)?.moved).toBe(true);
  });

  it('replaces a pointer whose "up" was missed', () => {
    const t = new PointerTracker();
    t.add(1, 0, 0, 0);
    t.add(1, 9, 9, 5);
    expect(t.size).toBe(1);
    expect(t.get(1)?.startX).toBe(9);
  });

  it('limits the number of simultaneous pointers', () => {
    const t = new PointerTracker();
    for (let i = 0; i < 10; i++) expect(t.add(i, 0, 0, 0)).not.toBeNull();
    expect(t.add(99, 0, 0, 0)).toBeNull();
  });
});

describe('InputManager: independent players', () => {
  it('lets both players drag at the same time without interference', () => {
    const { im, events } = make(halves());
    im.pointerDown(1, 200, 600, 0); // p1, bottom half
    im.pointerDown(2, 100, 200, 0); // p2, top half
    im.pointerMove(1, 220, 650, 10);
    im.pointerMove(2, 90, 150, 10);
    expect(im.getState('p1').dragging).toBe(true);
    expect(im.getState('p2').dragging).toBe(true);
    expect(im.getState('p1')).toMatchObject({ dragX: 220, dragY: 650 });
    expect(im.getState('p2')).toMatchObject({ dragX: 90, dragY: 150 });
    const moves = events.filter(e => e.type === 'drag' && e.phase === 'move');
    expect(moves.map(m => m.player).sort()).toEqual(['p1', 'p2']);
  });

  it('keeps pointer ownership when a finger crosses into the other player area', () => {
    const { im, events } = make(halves());
    im.pointerDown(1, 200, 600, 0);
    im.pointerMove(1, 200, 100, 10); // dragged into p2's half
    const last = events.filter(e => e.type === 'drag').pop();
    expect(last).toMatchObject({ player: 'p1', phase: 'move' });
    expect(im.getState('p2').dragging).toBe(false);
    expect(im.pointersOf('p1')).toBe(1);
    expect(im.pointersOf('p2')).toBe(0);
  });

  it('a second finger in the same single-pointer zone does not steal the first', () => {
    const { im } = make(halves());
    im.pointerDown(1, 100, 600, 0);
    im.pointerDown(2, 300, 700, 0); // same zone, already held
    im.pointerMove(2, 350, 750, 5);
    expect(im.getState('p1')).toMatchObject({ dragX: 100, dragY: 600 });
    expect(im.pointersOf('p1')).toBe(1);
  });

  it('releasing one player leaves the other untouched', () => {
    const { im } = make(halves());
    im.pointerDown(1, 100, 600, 0);
    im.pointerDown(2, 100, 200, 0);
    im.pointerUp(1, 100, 600, 50);
    expect(im.getState('p1').dragging).toBe(false);
    expect(im.getState('p2').dragging).toBe(true);
  });

  it('ignores touches outside every zone', () => {
    const { im, events } = make([{ id: 'only', player: 'p1', kind: 'drag', rect: { x: 0, y: 0, width: 0.5, height: 0.5 } }]);
    expect(im.pointerDown(1, 300, 700, 0)).toBe(false);
    im.pointerMove(1, 310, 710, 5);
    im.pointerUp(1, 310, 710, 10);
    expect(events).toHaveLength(0);
    expect(im.getState('p1').pointers).toBe(0);
  });
});

describe('InputManager: joystick', () => {
  const stick: ControlZone = { id: 'js', player: 'p1', kind: 'joystick', rect: { x: 0, y: 0.5, width: 0.5, height: 0.5 }, maxRange: 50, deadZone: 0.2 };
  const cx = 100;
  const cy = 600;

  it('reports a normalised axis and rests at zero', () => {
    const { im } = make([stick]);
    im.pointerDown(1, cx, cy, 0);
    expect(im.getState('p1')).toMatchObject({ axisX: 0, axisY: 0 });
    im.pointerMove(1, cx + 50, cy, 5);
    expect(im.getState('p1').axisX).toBeCloseTo(1);
    im.pointerMove(1, cx + 500, cy, 6);
    expect(im.getState('p1').axisX).toBeCloseTo(1); // clamped at max range
    im.pointerUp(1, cx, cy, 10);
    expect(im.getState('p1')).toMatchObject({ axisX: 0, axisY: 0 });
  });

  it('applies the dead zone and rescales beyond it', () => {
    const { im } = make([stick]);
    im.pointerDown(1, cx, cy, 0);
    im.pointerMove(1, cx + 5, cy, 1); // 10% of range < 20% dead zone
    expect(im.getState('p1').axisX).toBe(0);
    im.pointerMove(1, cx + 30, cy, 2); // 60% -> (0.6-0.2)/(0.8) = 0.5
    expect(im.getState('p1').axisX).toBeCloseTo(0.5);
  });

  it('scales by sensitivity but never exceeds 1', () => {
    const { im } = make([{ ...stick, sensitivity: 3 }]);
    im.pointerDown(1, cx, cy, 0);
    im.pointerMove(1, cx + 30, cy, 1);
    expect(im.getState('p1').axisX).toBeCloseTo(1);
  });

  it('can use a floating origin at the first touch', () => {
    const { im } = make([{ ...stick, floating: true }]);
    im.pointerDown(1, 20, 700, 0);
    im.pointerMove(1, 20, 650, 1);
    expect(im.getState('p1').axisY).toBeCloseTo(-1);
  });

  it('reports diagonal output with magnitude at most 1', () => {
    const { im } = make([stick]);
    im.pointerDown(1, cx, cy, 0);
    im.pointerMove(1, cx + 200, cy + 200, 1);
    const s = im.getState('p1');
    expect(Math.hypot(s.axisX, s.axisY)).toBeLessThanOrEqual(1 + 1e-9);
  });
});

describe('InputManager: buttons, taps, holds, swipes', () => {
  const button: ControlZone = { id: 'fire', player: 'p2', kind: 'button', rect: { x: 0.5, y: 0, width: 0.5, height: 0.3 } };

  it('tracks pressed state with simultaneous fingers on one button', () => {
    const { im, events } = make([button]);
    im.pointerDown(1, 300, 50, 0);
    im.pointerDown(2, 320, 60, 0);
    expect(im.isPressed('p2', 'fire')).toBe(true);
    im.pointerUp(1, 300, 50, 20);
    expect(im.isPressed('p2', 'fire')).toBe(true); // still held by finger 2
    im.pointerUp(2, 320, 60, 30);
    expect(im.isPressed('p2', 'fire')).toBe(false);
    const presses = events.filter(e => e.type === 'button');
    expect(presses.map(e => (e as { pressed: boolean }).pressed)).toEqual([true, false]); // no duplicate events
  });

  it('releases a button on cancellation', () => {
    const { im } = make([button]);
    im.pointerDown(1, 300, 50, 0);
    im.pointerCancel(1);
    expect(im.isPressed('p2', 'fire')).toBe(false);
  });

  it('detects taps and rejects slow or moving touches', () => {
    const { im, events } = make([{ id: 't', player: 'p1', kind: 'tap', rect: { x: 0, y: 0, width: 1, height: 1 } }]);
    im.pointerDown(1, 50, 50, 0); im.pointerUp(1, 52, 51, 100);
    im.pointerDown(2, 50, 50, 0); im.pointerUp(2, 50, 50, 900); // too slow
    im.pointerDown(3, 50, 50, 0); im.pointerMove(3, 150, 50, 20); im.pointerUp(3, 150, 50, 100); // moved
    expect(events.filter(e => e.type === 'tap')).toHaveLength(1);
  });

  it('counts rapid repeated taps individually', () => {
    const { im, events } = make([{ id: 't', player: 'p1', kind: 'tap', rect: { x: 0, y: 0, width: 1, height: 1 } }]);
    for (let i = 0; i < 20; i++) { im.pointerDown(i, 10, 10, i * 30); im.pointerUp(i, 10, 10, i * 30 + 20); }
    expect(events.filter(e => e.type === 'tap')).toHaveLength(20);
    expect(im.activePointerCount).toBe(0);
  });

  it('does not tap on cancellation', () => {
    const { im, events } = make([{ id: 't', player: 'p1', kind: 'tap', rect: { x: 0, y: 0, width: 1, height: 1 } }]);
    im.pointerDown(1, 10, 10, 0);
    im.pointerCancel(1);
    expect(events.filter(e => e.type === 'tap')).toHaveLength(0);
  });

  it('fires hold once after the hold time', () => {
    const { im, events } = make([{ id: 'h', player: 'p1', kind: 'hold', rect: { x: 0, y: 0, width: 1, height: 1 }, holdMs: 400 }]);
    im.pointerDown(1, 10, 10, 1000);
    im.update(1200);
    expect(events.filter(e => e.type === 'hold')).toHaveLength(0);
    im.update(1450);
    im.update(1600);
    expect(events.filter(e => e.type === 'hold')).toHaveLength(1);
  });

  it('detects a fast swipe', () => {
    const { im, events } = make([{ id: 'a', player: 'p1', kind: 'area', rect: { x: 0, y: 0, width: 1, height: 1 } }]);
    im.pointerDown(1, 100, 400, 0);
    im.pointerMove(1, 250, 400, 40);
    im.pointerUp(1, 300, 400, 80);
    const swipe = events.find(e => e.type === 'swipe');
    expect(swipe).toMatchObject({ type: 'swipe', player: 'p1', dx: 200, dy: 0 });
  });

  it('maps tap and drag coordinates through the coordinate mapper', () => {
    const { im, events } = make([{ id: 't', player: 'p1', kind: 'tap', rect: { x: 0, y: 0, width: 1, height: 1 } }]);
    im.setCoordinateMapper((x, y) => ({ x: x / 2, y: y / 2 }));
    im.pointerDown(1, 100, 60, 0);
    im.pointerUp(1, 100, 60, 50);
    expect(events.find(e => e.type === 'tap')).toMatchObject({ x: 50, y: 30 });
  });
});

describe('InputManager: lifecycle and cleanup', () => {
  it('cancelAll clears fingers, axes, buttons and virtual inputs', () => {
    const { im } = make([
      { id: 'js', player: 'p1', kind: 'joystick', rect: { x: 0, y: 0.5, width: 0.5, height: 0.5 }, maxRange: 50 },
      { id: 'b', player: 'p2', kind: 'button', rect: { x: 0.5, y: 0, width: 0.5, height: 0.3 } },
    ]);
    im.pointerDown(1, 100, 600, 0);
    im.pointerMove(1, 150, 600, 1);
    im.pointerDown(2, 300, 50, 0);
    im.setVirtualAxis('p1', 'pad', 1, 0);
    im.setVirtualButton('p2', 'jump', true);
    im.cancelAll();
    expect(im.activePointerCount).toBe(0);
    expect(im.getState('p1')).toMatchObject({ axisX: 0, axisY: 0, pointers: 0 });
    expect(im.isPressed('p2', 'b')).toBe(false);
    expect(im.isPressed('p2', 'jump')).toBe(false);
  });

  it('emits a release for every held button when cleared (no stuck buttons)', () => {
    const { im, events } = make([{ id: 'b', player: 'p2', kind: 'button', rect: { x: 0, y: 0, width: 1, height: 1 } }]);
    im.pointerDown(1, 10, 10, 0);
    events.length = 0;
    im.cancelAll();
    expect(events).toContainEqual({ type: 'button', player: 'p2', id: 'b', pressed: false });
  });

  it('ignores new touches while disabled and clears held input when disabled', () => {
    const { im } = make(halves());
    im.pointerDown(1, 100, 600, 0);
    im.setEnabled(false);
    expect(im.activePointerCount).toBe(0);
    expect(im.pointerDown(2, 100, 600, 0)).toBe(false);
    im.setVirtualButton('p1', 'x', true);
    expect(im.isPressed('p1', 'x')).toBe(false);
    im.setEnabled(true);
    expect(im.pointerDown(3, 100, 600, 0)).toBe(true);
  });

  it('ignores moves and ups for unknown pointers', () => {
    const { im, events } = make(halves());
    im.pointerMove(42, 1, 1, 0);
    im.pointerUp(42, 1, 1, 0);
    im.pointerCancel(42);
    expect(events).toHaveLength(0);
  });

  it('drops fingers when the surface is resized or rotated', () => {
    const { im } = make(halves());
    im.pointerDown(1, 100, 600, 0);
    im.setSurface(800, 400);
    expect(im.activePointerCount).toBe(0);
  });

  it('merges virtual axes from several widgets and keeps them per player', () => {
    const { im } = make([]);
    im.setVirtualAxis('p1', 'a', 1, 0);
    im.setVirtualAxis('p1', 'b', 1, 0); // sum = 2 -> normalised to 1
    im.setVirtualAxis('p2', 'a', 0, -1);
    expect(im.getState('p1').axisX).toBeCloseTo(1);
    expect(im.getState('p2').axisY).toBe(-1);
    im.setVirtualAxis('p1', 'a', 0, 0);
    expect(im.getState('p1').axisX).toBeCloseTo(1); // b still held
    im.releasePlayer('p1');
    expect(im.getState('p1').axisX).toBe(0);
    expect(im.getState('p2').axisY).toBe(-1); // untouched
  });

  it('releasePlayer cancels only that player\'s fingers', () => {
    const { im } = make(halves());
    im.pointerDown(1, 100, 600, 0);
    im.pointerDown(2, 100, 200, 0);
    im.releasePlayer('p1');
    expect(im.pointersOf('p1')).toBe(0);
    expect(im.pointersOf('p2')).toBe(1);
  });
});

describe('control zones', () => {
  it('validates well-formed zones and rejects bad ones', () => {
    expect(validateZones(halves())).toBeNull();
    expect(validateZones([{ id: 'a', player: 'p1', kind: 'tap', rect: { x: 0, y: 0, width: 0, height: 1 } }])).toMatch(/empty/);
    expect(validateZones([{ id: 'a', player: 'p1', kind: 'tap', rect: { x: 0.8, y: 0, width: 0.5, height: 1 } }])).toMatch(/outside/);
    expect(validateZones([{ id: 'a', player: 'p1', kind: 'tap', rect: { x: NaN, y: 0, width: 1, height: 1 } }])).toMatch(/invalid/);
    const dup: ControlZone = { id: 'a', player: 'p1', kind: 'tap', rect: { x: 0, y: 0, width: 1, height: 1 } };
    expect(validateZones([dup, dup])).toMatch(/Duplicate/);
  });

  it('splits a portrait screen top/bottom and a landscape screen left/right', () => {
    const portrait = splitZones('portrait');
    expect(portrait.find(z => z.player === 'p2')?.rect.y).toBe(0);
    expect(portrait.find(z => z.player === 'p1')?.rect.y).toBe(0.5);
    const landscape = splitZones('landscape', 'drag', 0.4);
    expect(landscape.find(z => z.player === 'p1')?.rect.width).toBeCloseTo(0.4);
    expect(landscape.find(z => z.player === 'p2')?.rect.x).toBeCloseTo(0.4);
  });

  it('prefers the higher-priority zone where zones overlap', () => {
    const { im } = make([
      { id: 'low', player: 'p1', kind: 'drag', rect: { x: 0, y: 0, width: 1, height: 1 } },
      { id: 'high', player: 'p2', kind: 'button', priority: 5, rect: { x: 0, y: 0, width: 0.5, height: 0.5 } },
    ]);
    im.pointerDown(1, 50, 50, 0);
    expect(im.pointersOf('p2')).toBe(1);
    expect(im.pointersOf('p1')).toBe(0);
  });
});

describe('coordinate system', () => {
  it('letterboxes a portrait arena inside a wide container, preserving aspect ratio', () => {
    const vp = fitViewport({ width: 1000, height: 500 }, { width: 360, height: 480 });
    expect(vp.scale).toBeCloseTo(500 / 480);
    expect(vp.offsetY).toBeCloseTo(0);
    expect(vp.offsetX).toBeCloseTo((1000 - 360 * vp.scale) / 2);
  });

  it('uses the same scale on both axes so circles stay circular', () => {
    const vp = fitViewport({ width: 411, height: 700 }, { width: 360, height: 480 });
    const a = gameToDevice(vp, 0, 0);
    const b = gameToDevice(vp, 100, 100);
    expect(b.x - a.x).toBeCloseTo(b.y - a.y);
  });

  it('round-trips device and game coordinates', () => {
    const vp = fitViewport({ width: 390, height: 640 }, { width: 360, height: 480 }, { top: 40, bottom: 20 });
    for (const [x, y] of [[0, 0], [180, 240], [360, 480], [12.5, 301.25]]) {
      const d = gameToDevice(vp, x, y);
      const g = deviceToGame(vp, d.x, d.y);
      expect(g.x).toBeCloseTo(x);
      expect(g.y).toBeCloseTo(y);
    }
  });

  it('keeps game distances the same on a phone and a tablet', () => {
    const phone = fitViewport({ width: 390, height: 700 }, { width: 360, height: 480 });
    const tablet = fitViewport({ width: 1024, height: 1366 }, { width: 360, height: 480 });
    const gameDist = (vp: typeof phone) => {
      const a = deviceToGame(vp, vp.offsetX + 50 * vp.scale, vp.offsetY);
      const b = deviceToGame(vp, vp.offsetX + 150 * vp.scale, vp.offsetY);
      return b.x - a.x;
    };
    expect(gameDist(phone)).toBeCloseTo(100);
    expect(gameDist(tablet)).toBeCloseTo(100);
  });

  it('respects safe-area insets and detects touches outside the arena', () => {
    const vp = fitViewport({ width: 400, height: 800 }, { width: 400, height: 400 }, { top: 100, bottom: 100 });
    expect(vp.offsetY).toBeCloseTo(200);
    const outside = deviceToGame(vp, 10, 50);
    expect(insideLogical(vp, outside.x, outside.y)).toBe(false);
    const inside = deviceToGame(vp, 200, 400);
    expect(insideLogical(vp, inside.x, inside.y)).toBe(true);
  });

  it('copes with a tiny or zero-sized container', () => {
    const vp = fitViewport({ width: 0, height: 0 }, { width: 360, height: 480 });
    expect(Number.isFinite(vp.scale) && vp.scale > 0).toBe(true);
  });

  it('chooses orientation from the container shape', () => {
    expect(orientationOf({ width: 400, height: 800 })).toBe('portrait');
    expect(orientationOf({ width: 800, height: 400 })).toBe('landscape');
  });
});
