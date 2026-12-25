import { Skia, type SkCanvas, type SkPaint, type SkRuntimeEffect } from '@shopify/react-native-skia';

/**
 * A lit, rotating sphere drawn with one small runtime shader. The ball's real 3-D orientation (integrated from its simulated
 * angular velocity) is passed in, so stripes, number patches and golf-ball dimples tumble exactly as the ball rolls.
 */
export type Mat3 = [number, number, number, number, number, number, number, number, number];
export const IDENTITY: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/** Row-major 3×3 product a·b. */
export function mul(a: Mat3, b: Mat3): Mat3 {
  const o = new Array(9) as Mat3;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
  return o;
}
export const transpose = (m: Mat3): Mat3 => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];

/** Rotate orientation m by angular velocity (wx, wy, wz) over dt, about the world axes. */
export function spin(m: Mat3, wx: number, wy: number, wz: number, dt: number): Mat3 {
  const w = Math.hypot(wx, wy, wz); const ang = w * dt;
  if (ang < 1e-5) return m;
  const x = wx / w; const y = wy / w; const z = wz / w; const c = Math.cos(ang); const s = Math.sin(ang); const t = 1 - c;
  const r: Mat3 = [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
  return orthonormal(mul(r, m));
}

function orthonormal(m: Mat3): Mat3 {
  // Gram-Schmidt on the columns keeps accumulated rotations from drifting.
  let c0 = [m[0], m[3], m[6]]; let c1 = [m[1], m[4], m[7]];
  const n0 = Math.hypot(c0[0], c0[1], c0[2]); c0 = c0.map(v => v / n0);
  const d = c0[0] * c1[0] + c0[1] * c1[1] + c0[2] * c1[2];
  c1 = c1.map((v, i) => v - d * c0[i]);
  const n1 = Math.hypot(c1[0], c1[1], c1[2]); c1 = c1.map(v => v / n1);
  const c2 = [c0[1] * c1[2] - c0[2] * c1[1], c0[2] * c1[0] - c0[0] * c1[2], c0[0] * c1[1] - c0[1] * c1[0]];
  return [c0[0], c1[0], c2[0], c0[1], c1[1], c2[1], c0[2], c1[2], c2[2]];
}

export const yawMatrix = (a: number): Mat3 => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1];

const SKSL = `
uniform float3 rowA;
uniform float3 rowB;
uniform float3 rowC;
uniform float3 baseCol;
uniform float mode;      // 0 solid/stripe pool ball, 1 golf ball, 2 cue ball
uniform float stripe;
uniform float radius;

float hash(float3 p) { return fract(sin(dot(p, float3(12.9898, 78.233, 37.719))) * 43758.5453); }

half4 main(float2 xy) {
  float2 p = xy / radius;
  float r2 = dot(p, p);
  if (r2 > 1.0) return half4(0.0);
  float z = sqrt(1.0 - r2);
  float3 n = float3(p, z);
  float3 b = float3(dot(rowA, n), dot(rowB, n), dot(rowC, n));
  float3 col = baseCol;
  float3 nrm = n;
  if (mode < 0.5) {
    float patch = smoothstep(0.905, 0.925, abs(b.z));
    float band = 1.0 - smoothstep(0.55, 0.59, abs(b.y));
    float3 cream = float3(0.96, 0.94, 0.88);
    if (stripe > 0.5) {
      // Stripe balls keep a coloured tint on their white caps and a coloured rim from every viewing angle, so a ball
      // that has rolled its stripe out of sight can never be mistaken for the cue ball.
      float3 cap = mix(cream, baseCol, 0.28);
      col = mix(cap, baseCol, band);
      col = mix(col, baseCol, smoothstep(0.62, 0.9, sqrt(r2)) * 0.85);
    } else col = baseCol;
    col = mix(col, cream, patch);
  } else if (mode < 1.5) {
    // golf ball: dimples from a jittered 3-D cell pattern perturb the shading normal
    float3 q = b * 6.5;
    float3 cell = floor(q);
    float best = 9.0;
    float3 bestC = float3(0.0);
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) for (int k = -1; k <= 1; k++) {
      float3 c = cell + float3(float(i), float(j), float(k));
      float3 cp = c + float3(hash(c), hash(c + 3.1), hash(c + 7.7)) * 0.7 + 0.15;
      float d = distance(q, cp);
      if (d < best) { best = d; bestC = cp; }
    }
    float dim = smoothstep(0.62, 0.18, best);
    col = baseCol * (1.0 - 0.17 * dim);
    float3 off = normalize(bestC - q + float3(0.0001));
    nrm = normalize(n + 0.25 * dim * float3(off.x, off.y, 0.0));
  } else {
    float3 cream = float3(0.97, 0.96, 0.92);
    col = cream;
    float dots = max(max(smoothstep(0.985, 0.992, abs(b.x)), smoothstep(0.985, 0.992, abs(b.y))), smoothstep(0.985, 0.992, abs(b.z)));
    col = mix(col, float3(0.36, 0.42, 0.62), dots);
  }
  float3 L = normalize(float3(-0.42, -0.55, 0.72));
  float diff = max(dot(nrm, L), 0.0);
  float3 H = normalize(L + float3(0.0, 0.0, 1.0));
  float spec = pow(max(dot(nrm, H), 0.0), 56.0);
  float rim = pow(1.0 - z, 2.2);
  float3 lit = col * (0.34 + 0.78 * diff) + float3(spec * 0.95);
  lit = lit * (1.0 - 0.38 * rim);
  // soft bounce light from the cloth on the lower-right side
  lit += col * 0.10 * smoothstep(0.2, 1.0, dot(normalize(float3(p, 0.2)), float3(0.6, 0.7, 0.0)));
  float a = smoothstep(1.0, 0.965, sqrt(r2));
  return half4(half3(lit) * half(a), half(a));
}
`;

let effect: SkRuntimeEffect | null | undefined;
const getEffect = (): SkRuntimeEffect | null => {
  if (effect !== undefined) return effect;
  try { effect = (Skia as unknown as { RuntimeEffect?: { Make: (s: string) => SkRuntimeEffect | null } }).RuntimeEffect?.Make(SKSL) ?? null; } catch { effect = null; }
  return effect;
};

const hex = (c: string): [number, number, number] => { const v = parseInt(c.slice(1, 7), 16); return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]; };

export interface SphereLook { color: string; mode: 0 | 1 | 2; stripe: boolean }

/** Maps world vectors to screen vectors (so stripes and numbers appear mirrored/rotated like the table is). */
export interface ViewMap { /** world→screen linear part: [sx from wx, sx from wy, sy from wx, sy from wy] */ m: [number, number, number, number] }

export class SphereRenderer {
  private paints = new Map<string, SkPaint>();
  private last = new Map<number, string>();
  readonly supported: boolean;
  constructor() { this.supported = getEffect() !== null; }

  /** Draw a lit sphere at (x, y). `orient` is body→world; `view` is the linear world→screen map. */
  draw(c: SkCanvas, key: number, x: number, y: number, r: number, orient: Mat3, view: ViewMap, look: SphereLook): boolean {
    const fx = getEffect();
    if (!fx) return false;
    // screen→world for the visible hemisphere: world = Sinv · screen. For our maps S is its own inverse up to sign.
    const [a, b, cc, d] = view.m;
    const det = a * d - b * cc;
    const ia = d / det; const ib = -b / det; const ic = -cc / det; const id = a / det;
    // body = orientᵀ · [Sinv(sx,sy), sz]
    const o = orient;
    const rowA: [number, number, number] = [o[0] * ia + o[3] * ic, o[0] * ib + o[3] * id, o[6]];
    const rowB: [number, number, number] = [o[1] * ia + o[4] * ic, o[1] * ib + o[4] * id, o[7]];
    const rowC: [number, number, number] = [o[2] * ia + o[5] * ic, o[2] * ib + o[5] * id, o[8]];
    const sig = `${r.toFixed(1)}|${rowA.map(v => v.toFixed(3))}|${rowB.map(v => v.toFixed(3))}|${rowC.map(v => v.toFixed(3))}`;
    let paint = this.paints.get(`${key}`);
    if (!paint || this.last.get(key) !== sig) {
      paint = paint ?? Skia.Paint();
      paint.setAntiAlias(true);
      paint.setShader(fx.makeShader([...rowA, ...rowB, ...rowC, ...hex(look.color), look.mode, look.stripe ? 1 : 0, r]));
      this.paints.set(`${key}`, paint); this.last.set(key, sig);
    }
    c.save(); c.translate(x, y); c.drawCircle(0, 0, r, paint); c.restore();
    return true;
  }
  dispose(): void { this.paints.clear(); this.last.clear(); }
}
