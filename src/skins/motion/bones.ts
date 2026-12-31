// Pivots use local illustration units. Angles are local to the
// preceding bone. Z points out of the picture, Y points down the screen.
export type Point = [number, number, number];
export type XY = [number, number];
export const plus = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const times = (a: Point, s: number): Point => [a[0] * s, a[1] * s, a[2] * s];
export const length = (p: Point) => Math.hypot(...p);
export const unit = (p: Point) => times(p, 1 / (length(p) || 1));
export const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const degrees = Math.PI / 180;
export function smooth(from: number, to: number, value: number) {
  const u = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return u * u * (3 - 2 * u);
}

// A small forward-kinematics chain. A child reuses its parent's transformed
// pivot. Its local axes stay orthonormal even for a turn towards the camera.
export class Frame {
  constructor(
    readonly x: Point = [1, 0, 0],
    readonly y: Point = [0, 1, 0],
    readonly z: Point = [0, 0, 1],
    readonly origin: Point = [0, 0, 0]
  ) {}

  vector(x: number, y: number, z = 0): Point {
    return [
      this.x[0] * x + this.y[0] * y + this.z[0] * z,
      this.x[1] * x + this.y[1] * y + this.z[1] * z,
      this.x[2] * x + this.y[2] * y + this.z[2] * z,
    ];
  }
  at(x: number, y: number, z = 0): Point {
    return plus(this.origin, this.vector(x, y, z));
  }
  turn(px: number, py: number, roll: number, yaw = 0, pitch = 0) {
    const r = roll * degrees,
      a = yaw * degrees,
      b = pitch * degrees;
    const c = Math.cos(r),
      s = Math.sin(r),
      ca = Math.cos(a),
      sa = Math.sin(a);
    const cb = Math.cos(b),
      sb = Math.sin(b);
    const x = this.vector(c * ca, s * ca, -sa);
    const y = this.vector(c * sa * sb - s * cb, s * sa * sb + c * cb, ca * sb);
    const z = cross(x, y);
    const origin = minus(this.at(px, py), plus(times(x, px), times(y, py)));
    return new Frame(x, y, z, origin);
  }
}

// Monotone cubic interpolation through authored local angles. At a change
// of direction the tangent goes to zero, so the hand settles before returning.
export function keyframes(keys: readonly (readonly number[])[], period: number, time: number) {
  const t = ((time % period) + period) % period;
  const n = keys.length;
  let i = n - 1;
  while (i > 0 && keys[i][0] > t) i--;
  const a = keys[(i + n - 1) % n],
    b = keys[i],
    c = keys[(i + 1) % n],
    d = keys[(i + 2) % n];
  const dt = (x: number, y: number) => y - x + (y < x ? period : 0);
  const span = dt(b[0], c[0]),
    u = (t - b[0]) / span;
  const tangent = (x: number, y: number) => (x * y <= 0 ? 0 : (2 * x * y) / (x + y));
  const row = [];
  for (let j = 1; j < b.length; j++) {
    const speed = (c[j] - b[j]) / span;
    const before = tangent((b[j] - a[j]) / dt(a[0], b[0]), speed);
    const after = tangent(speed, (d[j] - c[j]) / dt(c[0], d[0]));
    row.push(mix(b[j], c[j], u * u * (3 - 2 * u)) + span * u * (1 - u) * ((1 - u) * before - u * after));
  }
  return row;
}
