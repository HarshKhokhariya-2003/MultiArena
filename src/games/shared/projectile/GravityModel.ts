/** Environment shared by every projectile in a simulation. Values are tunable parameters, not a claim of exact physics. */
export type ProjectileEnv = {
  /** Downward acceleration, m/s². */
  gravity: number;
  /** Quadratic air drag, acceleration = -dragK · |v| · v (per metre; already divided by mass). */
  dragK: number;
  /** Magnus coefficient: acceleration = magnus · (ω × v). */
  magnus: number;
  /** Fraction of spin lost per second. */
  spinDecay: number;
  /** Rolling friction on the ground (deceleration per second, proportional to speed). */
  rollFriction: number;
};

export const EARTH_GRAVITY = 9.81;
