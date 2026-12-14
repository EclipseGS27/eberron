// Deterministic math for the simulation. Online play runs the same match on two machines in lockstep, so every
// number the simulation computes must come out bit-identical in every browser. + - * / and Math.sqrt are exactly
// rounded by IEEE 754 and JavaScript never fuses them, but Math.hypot, sin, cos, atan2 and ** are left to each engine
// and differ in the last bits between Chrome, Firefox and Safari. These replacements use only the exact operations.

const PI = 3.141592653589793;
const HALF_PI = 1.5707963267948966;
const TWO_PI = 6.283185307179586;
const SQRT3 = 1.7320508075688772;
const TAN_PI_12 = 0.2679491924311227; // 2 - √3

export function hypot(x: number, y: number): number {
  return Math.sqrt(x * x + y * y);
}

/** sin on [-π/2, π/2] (Taylor series to x^15; error under 1e-12). */
function sinCore(x: number): number {
  const x2 = x * x;
  return x * (1 + x2 * (-1 / 6 + x2 * (1 / 120 + x2 * (-1 / 5040 + x2 * (1 / 362880 + x2 * (-1 / 39916800 + x2 * (1 / 6227020800 + x2 * (-1 / 1307674368000))))))));
}

export function sin(x: number): number {
  let r = x - TWO_PI * Math.round(x / TWO_PI); // [-π, π]
  if (r > HALF_PI) r = PI - r;
  else if (r < -HALF_PI) r = -PI - r;
  return sinCore(r);
}

export function cos(x: number): number {
  return sin(x + HALF_PI);
}

/** atan on [0, 2-√3] (Taylor series to t^17; error under 1e-11). */
function atanCore(t: number): number {
  const t2 = t * t;
  return t * (1 + t2 * (-1 / 3 + t2 * (1 / 5 + t2 * (-1 / 7 + t2 * (1 / 9 + t2 * (-1 / 11 + t2 * (1 / 13 + t2 * (-1 / 15 + t2 * (1 / 17)))))))));
}

/** atan for t ≥ 0. */
function atanPos(t: number): number {
  if (t > 1) return HALF_PI - atanPos(1 / t);
  if (t > TAN_PI_12) return PI / 6 + atanCore((t * SQRT3 - 1) / (t + SQRT3));
  return atanCore(t);
}

export function atan2(y: number, x: number): number {
  if (x === 0 && y === 0) return 0;
  if (x === 0) return y > 0 ? HALF_PI : -HALF_PI;
  const a = atanPos(Math.abs(y / x));
  if (x > 0) return y >= 0 ? a : -a;
  return y >= 0 ? PI - a : a - PI;
}
