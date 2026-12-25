import { PHYS } from './RacingCarsConfig';
import type { CarSpec } from './RacingCarsVehicles';
import type { CarUnit } from './RacingCarsTypes';

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const approach = (v: number, target: number, up: number, down: number): number => (target > v ? Math.min(target, v + up) : Math.max(target, v - down));

/**
 * Lightweight vehicle model (a bicycle model with tyre slip):
 *  - each axle makes a sideways force from its slip angle, F = -mu * load * tanh(slip / scale). Below the limit the force is
 *    roughly proportional to slip (grip); beyond it, the force saturates (slide). Rear grip drops smoothly during a deliberate
 *    handbrake slide (brake + steer at speed) and recovers smoothly.
 *  - engine force fades toward top speed; drag, rolling resistance and an off-road penalty scale with the surface.
 *  - steering angle is limited by speed, moves toward its target at a limited rate, and returns to centre when released.
 *  - nitro raises power and top speed by a ramped factor and uses a limited supply.
 * Everything runs at a fixed step, so behaviour does not depend on frame rate.
 */
export const steerLimit = (spec: CarSpec, speed: number): number => spec.steerMax / (1 + (speed / spec.steerRef) ** 2);

export type Surface = { grip: number; roll: number };

export function updateNitro(c: CarUnit, dt: number, throttleOn: boolean): void {
  const n = PHYS.nitro;
  const wants = c.nitroHeld && throttleOn;
  c.nitroActive = wants && (c.nitroActive ? c.nitro.value > 0 : c.nitro.value >= n.minToStart);
  c.nitroLevel = approach(c.nitroLevel, c.nitroActive ? 1 : 0, n.rampUp * dt, n.rampDown * dt);
  if (c.nitroActive) {
    c.nitro.drain(n.drain * dt);
    c.nitroUsed += dt;
    c.sinceNitro = 0;
  } else {
    c.sinceNitro += dt;
    if (c.sinceNitro >= n.regenDelay) c.nitro.restore(n.regen * dt);
  }
}

/** Advance one car by `dt` seconds on the given surface. Two internal substeps keep the tyre model stable. */
export function stepCar(c: CarUnit, dt: number, surf: Surface, canDrive: boolean): void {
  const sp = c.spec;
  const L = sp.a + sp.b;
  const cos = Math.cos(c.heading);
  const sin = Math.sin(c.heading);
  c.forward = c.vx * cos + c.vy * sin;
  const vf0 = c.forward;

  // ---- inputs -> targets ----
  let steerCmd = c.axisSteer !== null ? c.axisSteer : (c.rightHeld ? 1 : 0) - (c.leftHeld ? 1 : 0);
  steerCmd = clamp(Number.isFinite(steerCmd) ? steerCmd : 0, -1, 1);
  const braking = canDrive && c.brakeHeld;
  const gasTarget = !canDrive ? 0 : c.aiThrottle !== null ? clamp(c.aiThrottle, 0, 1) : c.gasHeld || (c.autoAccel && !braking) ? 1 : 0;
  const reversing = braking && vf0 < 1.5 && gasTarget === 0;
  c.wantsMove = gasTarget > 0.05 || braking;

  c.throttle = approach(c.throttle, gasTarget, PHYS.throttleUp * dt, PHYS.throttleDown * dt);
  c.brakeAmt = approach(c.brakeAmt, braking && !reversing ? 1 : 0, PHYS.brakeRate * dt, PHYS.brakeRate * dt);
  updateNitro(c, dt, gasTarget > 0.1);

  // ---- steering: speed-limited, rate-limited, returns to centre ----
  const limit = steerLimit(sp, Math.abs(vf0));
  const target = steerCmd * limit * clamp(c.steerSens, 0.8, 1.15);
  const turningIn = Math.abs(target) > Math.abs(c.steer) && Math.sign(target) === (Math.sign(c.steer) || Math.sign(target));
  const rate = (turningIn ? sp.steerRate * c.steerSens : sp.steerReturn) * dt;
  c.steer = approach(c.steer, target, rate, rate);
  c.steer = clamp(c.steer, -limit * 1.15 - 1e-9, limit * 1.15 + 1e-9);

  // ---- deliberate slide: brake + steer at speed lowers rear grip smoothly ----
  const D = PHYS.drift;
  const wantDrift = braking && c.brakeAmt > D.brakeMin * 0.5 && Math.abs(steerCmd) > D.steerMin && vf0 > D.speedMin;
  c.driftGrip = approach(c.driftGrip, wantDrift ? sp.driftGrip : 1, D.rateOut * dt, D.rateIn * dt);

  const boostA = 1 + sp.nitroPower * c.nitroLevel;
  const vm = sp.vmax * (1 + sp.nitroSpeed * c.nitroLevel);
  const muF = sp.grip * surf.grip;
  const muR = muF * c.driftGrip;
  const gripScale = 0.55 + 0.45 * Math.min(1, surf.grip);
  const h = dt / 2;
  let slipMax = 0;
  let axAcc = 0;

  for (let sub = 0; sub < 2; sub++) {
    const co = Math.cos(c.heading);
    const si = Math.sin(c.heading);
    const vf = c.vx * co + c.vy * si;
    const vl = -c.vx * si + c.vy * co;
    const sgn = vf >= 0 ? 1 : -1;
    const vxe = Math.max(Math.abs(vf), PHYS.minSlipSpeed);
    const alphaF = Math.atan2(vl + sp.a * c.omega, vxe) - c.steer * sgn;
    const alphaR = Math.atan2(vl - sp.b * c.omega, vxe);

    // Axle loads with longitudinal weight transfer (braking loads the front).
    const wf = clamp(sp.b / L - (PHYS.cgHeight / L) * (c.accelX / PHYS.g), 0.3, 0.7);
    const ff = -muF * PHYS.g * wf * Math.tanh(alphaF / PHYS.slipScale);
    const fr = -muR * PHYS.g * (1 - wf) * Math.tanh(alphaR / PHYS.slipScale);

    // Longitudinal.
    let eng = 0;
    if (reversing) {
      eng = -sp.accel0 * 0.5 * Math.max(0, 1 - (-vf) / sp.reverseMax);
    } else if (c.throttle > 0) {
      eng = c.throttle * sp.accel0 * boostA * Math.max(-0.6, 1 - Math.pow(Math.max(vf, 0) / vm, 1.6));
      eng = Math.min(eng, muF * PHYS.g * 0.85); // traction limit: ice cannot be launched from
    }
    const roll = -(PHYS.roll * surf.roll + PHYS.offroadDrag * (surf.roll - 1)) * vf;
    const aero = -PHYS.aero * vf * Math.abs(vf);
    let brake = 0;
    if (c.brakeAmt > 0 && Math.abs(vf) > 0.5) {
      const share = wantDrift ? PHYS.drift.brakeShare : 1;
      brake = -sgn * Math.min(sp.brake * c.brakeAmt * gripScale * share, Math.abs(vf) / h);
    }
    const rearSlip = Math.abs(alphaR);
    const slideLoss = rearSlip > PHYS.slide.threshold ? -sgn * PHYS.slide.loss * (rearSlip - PHYS.slide.threshold) * Math.abs(vf) : 0;
    const ax = eng + roll + aero + brake + slideLoss - ff * Math.sin(c.steer);
    const ay = ff * Math.cos(c.steer) + fr;
    let yawDamp = PHYS.yawDamp;
    if (rearSlip > PHYS.maxSlip) yawDamp *= 3;
    if (c.impactT > 0) yawDamp *= 3;
    const alpha = (sp.a * ff * Math.cos(c.steer) - sp.b * fr) / sp.k2 - yawDamp * c.omega;

    c.vx += (co * ax - si * ay) * h;
    c.vy += (si * ax + co * ay) * h;
    c.omega = clamp(c.omega + alpha * h, -PHYS.maxYaw, PHYS.maxYaw);
    // Tiny speeds with no input settle to a stop instead of creeping.
    if (!c.wantsMove && Math.abs(vf) < 6) { const k = Math.exp(-8 * h); c.vx *= k; c.vy *= k; c.omega *= k; }
    c.heading += c.omega * h;
    c.x += c.vx * h;
    c.y += c.vy * h;
    slipMax = Math.max(slipMax, rearSlip);
    axAcc += ax / 2;
  }

  // Hard safety limits and numeric guards.
  const spd = Math.hypot(c.vx, c.vy);
  const cap = sp.vmax * (1 + sp.nitroSpeed) * 1.08;
  if (spd > cap) { const k = cap / spd; c.vx *= k; c.vy *= k; }
  if (!Number.isFinite(c.x + c.y + c.vx + c.vy + c.omega + c.heading)) { c.vx = 0; c.vy = 0; c.omega = 0; if (!Number.isFinite(c.x + c.y + c.heading)) { c.x = 0; c.y = 0; c.heading = 0; } }
  c.accelX += (axAcc - c.accelX) * Math.min(1, dt * 6);
  c.speed = Math.hypot(c.vx, c.vy);
  c.forward = c.vx * Math.cos(c.heading) + c.vy * Math.sin(c.heading);
  c.lateralSpeed = -c.vx * Math.sin(c.heading) + c.vy * Math.cos(c.heading);
  const slipVisual = clamp((slipMax - 0.1) / 0.3, 0, 1);
  const hardBrake = c.brakeAmt > 0.8 && c.speed > 110 ? 0.45 * (c.brakeAmt - 0.8) * 5 : 0;
  c.slip = Math.max(slipVisual, hardBrake);
  c.braking = c.brakeAmt > 0.3 || reversing;
  c.wheelRot += c.forward * dt / 6;
  c.maxSpeed = Math.max(c.maxSpeed, c.speed);
  c.odometer += c.speed * dt;
  c.impactT = Math.max(0, c.impactT - dt);
}
