/**
 * A ball (or any sphere) in a three-axis logical world: x = sideways (+ right), y = up, z = forward (toward the target).
 * Plain numeric fields on one object, so a simulation never allocates while it runs.
 */
export type ProjectileOptions = {
  radius: number;
  mass: number;
  /** Bounce factor against the ground (0..1). */
  restitution?: number;
};

export class ProjectileBody {
  x = 0; y = 0; z = 0;
  /** Position at the start of the last step; used for swept tests and for interpolated drawing. */
  px = 0; py = 0; pz = 0;
  vx = 0; vy = 0; vz = 0;
  /** Acceleration used in the last step (gravity, drag, Magnus), kept for inspection and tests. */
  ax = 0; ay = 0; az = 0;
  /** Angular velocity vector in rad/s. */
  wx = 0; wy = 0; wz = 0;
  /** Accumulated rotation angles for drawing. */
  rotX = 0; rotY = 0; rotZ = 0;
  radius: number;
  mass: number;
  restitution: number;
  onGround = false;

  constructor(o: ProjectileOptions) {
    this.radius = o.radius;
    this.mass = o.mass;
    this.restitution = o.restitution ?? 0.6;
  }

  place(x: number, y: number, z: number): void {
    this.x = this.px = x; this.y = this.py = y; this.z = this.pz = z;
    this.vx = this.vy = this.vz = 0;
    this.ax = this.ay = this.az = 0;
    this.wx = this.wy = this.wz = 0;
    this.onGround = false;
  }

  launch(vx: number, vy: number, vz: number, wx = 0, wy = 0, wz = 0): void {
    this.vx = vx; this.vy = vy; this.vz = vz;
    this.wx = wx; this.wy = wy; this.wz = wz;
    this.onGround = false;
  }

  get speed(): number { return Math.hypot(this.vx, this.vy, this.vz); }
  isFinite(): boolean { return Number.isFinite(this.x + this.y + this.z + this.vx + this.vy + this.vz + this.wx + this.wy + this.wz); }
}
