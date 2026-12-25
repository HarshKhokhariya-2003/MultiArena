import type { PlayerId } from '../shared/core/GameTypes';
import type { Meter } from '../shared/combat/Meter';
import type { Camera2D } from '../shared/camera/Camera2D';
import type { GhostFrame, GhostRecorder } from '../shared/replay/GhostRecorder';
import type { ParticleSystem } from '../shared/rendering/ParticleSystem';
import type { RacingSettings } from './RacingCarsConfig';
import type { CarModel, CarSpec } from './RacingCarsVehicles';
import type { LapManager } from './track/LapManager';
import type { NearestResult, TrackGeometry } from './track/TrackGeometry';

export type CarUnit = {
  id: PlayerId;
  model: CarModel;
  spec: CarSpec;
  color: string;
  active: boolean;
  x: number; y: number; heading: number; vx: number; vy: number; omega: number;
  /** Front wheel steering angle. */
  steer: number;
  throttle: number;
  brakeAmt: number;
  // Raw inputs.
  steerIn: number;
  gasHeld: boolean; brakeHeld: boolean; nitroHeld: boolean;
  /** Casual option: accelerate without holding the pedal (braking still stops it). */
  autoAccel: boolean;
  /** Steering response multiplier from the sensitivity setting. */
  steerSens: number;
  nitroWas: boolean;
  /** Rear wheel positions at the last tyre-mark step, for drawing skid marks. */
  markX: number; markY: number; markX2: number; markY2: number; markOn: boolean;
  leftHeld: boolean; rightHeld: boolean;
  /** Analog steering from the wheel widget or the AI, -1..1; null when not in use. */
  axisSteer: number | null;
  /** Analog throttle for AI (0..1), null for humans. */
  aiThrottle: number | null;
  nitro: Meter;
  nitroLevel: number;
  nitroActive: boolean;
  sinceNitro: number;
  driftGrip: number;
  /** 0..1 how much the tyres are sliding (drives skid marks, smoke and sound). */
  slip: number;
  speed: number;
  forward: number;
  lateralSpeed: number;
  near: NearestResult;
  laps: LapManager;
  penalty: number;
  stuckT: number;
  contactT: number;
  impactT: number;
  collisions: number;
  maxSpeed: number;
  odometer: number;
  nitroUsed: number;
  wheelRot: number;
  braking: boolean;
  finishedAt: number;
  position: number;
  lastGoodIndex: number;
  recovered: number;
  record: boolean;
  flash: number;
  hitCooldown: number;
  /** Longitudinal acceleration last step (weight transfer). */
  accelX: number;
  /** Which input the car last gave, for the stuck-recovery test. */
  wantsMove: boolean;
};

export type TireMark = { x1: number; y1: number; x2: number; y2: number; age: number };

export type RacingStats = {
  lapTimes: [number[], number[]];
  collisions: [number, number];
  maxSpeed: [number, number];
  distance: [number, number];
  time: [number, number];
  nitro: [number, number];
  record: [boolean, boolean];
  positions: [number, number];
  roundsRaced: number;
};

export type Resolution = { winner: PlayerId | null; reason: string; t: number };

export type RacingState = {
  settings: RacingSettings;
  track: TrackGeometry;
  cars: Record<PlayerId, CarUnit>;
  clock: number;
  time: number;
  resolution: Resolution | null;
  ended: boolean;
  firstFinish: PlayerId | null;
  graceT: number;
  camera: Camera2D;
  particles: ParticleSystem;
  marks: TireMark[];
  markHead: number;
  stats: RacingStats;
  recorder: GhostRecorder;
  ghost: GhostFrame[] | null;
  ghostBest: number;
  lapStartClock: number;
  /** Best lap recorded on this track before the match (milliseconds), or null. */
  recordBest: number | null;
  /** Called with (trackId, ms, carId) when a human completes a lap; returns true for a new record. Injected so tests need no storage. */
  recordSink: ((trackId: string, ms: number, carId: string) => boolean) | null;
  finishCount: number;
  /** Latest checkpoint passed flash (for the checkpoint banner). */
  banner: { text: string; t: number; color: string } | null;
  winner: PlayerId | null;
  roundIndex: number;
  /** Sum of the engine audio driver's state (smoothed 0..1). */
  audio: { rpm: number; gear: number; throttle: number; slip: number; brake: number; gain: number };
};
