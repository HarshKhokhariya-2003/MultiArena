import type { RosterCharacter } from '../shared/characters/Roster';

/** Gameplay stats on the 1..10 scale from the design table. `attack` = acceleration, `defense` = handling, `stamina` = braking in the shared roster shape. */
export type CarStats = { speed: number; acceleration: number; handling: number; braking: number };

export type CarModel = RosterCharacter & {
  car: CarStats;
  /** Relative mass (collisions only). */
  mass: number;
  /** How easily the rear steps out during a deliberate handbrake slide: 0.4 = very, 0.75 = barely. */
  driftGrip: number;
  /** Body proportions for drawing. */
  body: { length: number; width: number; nose: number; cabin: number; spoiler: boolean; stripe: boolean; wheel: number };
  /** Metadata for the future garage and economy. Everything is unlocked in Phase 6. */
  unlock: { order: number; coins: number; unlockedByDefault: boolean };
  /** Four colour variants; player 1 and player 2 use different ones so two identical cars never look the same. */
  variants: readonly [string, string, string, string];
};

const mk = (
  id: string, name: string, description: string, s: number, a: number, h: number, b: number, primary: string, secondary: string, mass: number, driftGrip: number,
  body: CarModel['body'], order: number, coins: number, variants: CarModel['variants'],
): CarModel => ({
  id, name, description, stats: { speed: s, attack: a, defense: h, stamina: b }, car: { speed: s, acceleration: a, handling: h, braking: b },
  primary, secondary, mass, driftGrip, body, unlock: { order, coins, unlockedByDefault: true }, variants,
});

export const CARS: readonly CarModel[] = [
  mk('rookie', 'Street Rookie', 'Friendly and forgiving. Not the quickest, but easy to place in a corner.', 5, 6, 8, 7, '#4DA3FF', '#FFFFFF', 1.0, 0.6, { length: 30, width: 16, nose: 0.8, cabin: 0, spoiler: false, stripe: false, wheel: 4.2 }, 1, 0, ['#4DA3FF', '#FF5A5A', '#47D17B', '#FFC93C']),
  mk('roadster', 'Roadster', 'Open-top all-rounder with strong pickup and balanced handling.', 7, 8, 7, 6, '#FF7A3D', '#FFE9C7', 0.95, 0.6, { length: 31, width: 16, nose: 0.7, cabin: 0.06, spoiler: false, stripe: true, wheel: 4.3 }, 2, 150, ['#FF7A3D', '#4DA3FF', '#C77DFF', '#F5F5F5']),
  mk('rally', 'Rally Pro', 'Planted, grippy and great on loose ground. Brakes late.', 6, 7, 9, 8, '#2DBE4E', '#F5F5F5', 1.05, 0.55, { length: 30, width: 17, nose: 0.85, cabin: -0.02, spoiler: true, stripe: false, wheel: 4.6 }, 3, 250, ['#2DBE4E', '#FFC93C', '#FF5A5A', '#4DA3FF']),
  mk('turbo', 'Turbo GT', 'Fast and quick off the line, but needs care in tight corners.', 8, 8, 6, 7, '#E63946', '#FFD6D9', 1.0, 0.6, { length: 32, width: 16, nose: 0.62, cabin: 0.04, spoiler: true, stripe: true, wheel: 4.3 }, 4, 400, ['#E63946', '#F5F5F5', '#4DA3FF', '#2B2D42']),
  mk('muscle', 'Muscle X', 'Huge top speed and weight, but a loose, heavy chassis.', 8, 6, 4, 6, '#7B2FF7', '#F5D142', 1.35, 0.72, { length: 34, width: 18, nose: 0.9, cabin: 0.1, spoiler: false, stripe: true, wheel: 4.8 }, 5, 600, ['#7B2FF7', '#E63946', '#2DBE4E', '#F5F5F5']),
  mk('drift', 'Drift King', 'Light on its rear tyres. Made for long, controlled slides.', 7, 7, 8, 6, '#FF3DA1', '#1B1B2F', 0.92, 0.42, { length: 31, width: 16, nose: 0.66, cabin: 0.02, spoiler: true, stripe: false, wheel: 4.3 }, 6, 750, ['#FF3DA1', '#3DD6FF', '#F5D142', '#F5F5F5']),
  mk('falcon', 'Falcon R', 'Sleek high-speed machine with excellent acceleration.', 9, 8, 7, 6, '#F5F5F5', '#2D7FD3', 0.9, 0.6, { length: 33, width: 15, nose: 0.4, cabin: 0.08, spoiler: true, stripe: false, wheel: 4.1 }, 7, 1000, ['#F5F5F5', '#E63946', '#FFC93C', '#2B2D42']),
  mk('vortex', 'Vortex', 'Blistering acceleration and top speed. Handling is the price.', 9, 9, 6, 7, '#00D4B4', '#0B3D3A', 0.95, 0.58, { length: 34, width: 15, nose: 0.36, cabin: 0.1, spoiler: true, stripe: true, wheel: 4.1 }, 8, 1400, ['#00D4B4', '#FF3DA1', '#F5D142', '#F5F5F5']),
  mk('thunder', 'Thunder', 'Strong and stable with great brakes. Hard to unsettle.', 8, 7, 8, 8, '#FFC93C', '#1B1B2F', 1.15, 0.62, { length: 33, width: 17, nose: 0.74, cabin: 0, spoiler: true, stripe: true, wheel: 4.5 }, 9, 1800, ['#FFC93C', '#4DA3FF', '#E63946', '#F5F5F5']),
  mk('apex', 'Apex One', 'The flagship: fast, agile and stable, with no weak spot.', 9, 8, 8, 7, '#1A1A2E', '#E63946', 1.0, 0.58, { length: 35, width: 16, nose: 0.32, cabin: 0.12, spoiler: true, stripe: false, wheel: 4.3 }, 10, 2500, ['#1A1A2E', '#F5F5F5', '#2D7FD3', '#2DBE4E']),
];

export const CAR_IDS: readonly string[] = CARS.map(c => c.id);
export const DEFAULT_CAR_P1 = 'roadster';
export const DEFAULT_CAR_P2 = 'turbo';
export const findCar = (id: unknown): CarModel => CARS.find(c => c.id === id) ?? CARS[0];

/** Colour variant for a player: the model's own colour for player 1, another variant for player 2 when both pick the same car. */
export const variantFor = (car: CarModel, player: 'p1' | 'p2', other: CarModel): string => (player === 'p2' && other.id === car.id ? car.variants[1] : car.variants[0]);

/** All numbers the physics needs, derived from the 1..10 stats. */
export type CarSpec = {
  id: string;
  mass: number;
  length: number;
  width: number;
  /** Centre of mass to front axle / rear axle. */
  a: number;
  b: number;
  /** Radius of gyration squared (yaw inertia per unit mass). */
  k2: number;
  vmax: number;
  accel0: number;
  brake: number;
  reverseMax: number;
  steerMax: number;
  steerRef: number;
  steerRate: number;
  steerReturn: number;
  grip: number;
  driftGrip: number;
  nitroPower: number;
  nitroSpeed: number;
};

export function specFromModel(m: CarModel): CarSpec {
  const s = m.car;
  const wheelbase = m.body.length * 0.68;
  return {
    id: m.id, mass: m.mass, length: m.body.length, width: m.body.width,
    a: wheelbase * 0.5, b: wheelbase * 0.5, k2: Math.pow(m.body.length * 0.3, 2),
    vmax: 84 + s.speed * 10,
    accel0: 58 + s.acceleration * 9,
    brake: 105 + s.braking * 22,
    reverseMax: 40,
    steerMax: 0.4 + s.handling * 0.02,
    steerRef: 105 + s.handling * 6,
    steerRate: 2.2 + s.handling * 0.15,
    steerReturn: 3.8 + s.handling * 0.25,
    grip: 0.85 + s.handling * 0.045,
    driftGrip: m.driftGrip,
    nitroPower: 0.7,
    nitroSpeed: 0.26,
  };
}
