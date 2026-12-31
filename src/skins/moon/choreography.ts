import { Frame, keyframes, mix, smooth, type Point } from '../motion/bones';
export { Frame, length, minus, mix, smooth, type Point, type XY } from '../motion/bones';

export const period = 8;
const keys = [
  // time  spine head   shoulder / elbow / wrist (screen left, right)   knee ankle wind
  [0.0, -1, -5, -18, 17, 9, 14, -6, 1, 13, 3, 0.03],
  [0.58, -2, -9, -24, 37, 14, 16, -9, -7, 17, 6, 0.02],
  [1.17, -3, -10, -22, 47, 12, 9, -7, 6, 17, 5, 0.09],
  [1.7, 0, 3, -5, 17, -7, 4, -6, 12, 7, -2, 0.55],
  [2.13, 1, 6, 1, 3, -7, -1, -4, 6, -3, -3, 1.0],
  [2.5, 2, 5, -2, -7, 6, -5, -11, 9, -7, 2, 0.59],
  [3.29, 3, 0, -25, -8, -10, -17, -21, -6, -13, 4, 0.09],
  [3.91, 4, -4, -36, 2, -10, -23, -22, -10, -15, -3, 0.01],
  [4.59, 2, -9, -38, 14, 1, -10, -19, 4, -4, -5, -0.23],
  [4.96, 1, -7, -34, 18, -2, -12, -20, 7, 2, -5, -0.42],
  [5.5, 2, 2, -27, 10, -13, -25, -28, -8, -10, 2, -0.98],
  [5.9, 2, 4, -17, 9, -10, -21, -16, 12, -12, 4, -0.53],
  [6.86, 1, 3, -4, 8, 1, 1, -7, 19, 1, 0, -0.09],
  [7.29, 0, 0, -7, 14, 10, 7, -5, 12, 6, 0, 0.14],
] as const;

// Hermite interpolation with a monotonic tangent at each key. In particular
// the hands really come to rest on catching the moon, then change direction.
export function sample(seconds: number) {
  return keyframes(keys, period, seconds);
}

export function dance(seconds: number) {
  const [lean, nod, a, b, c, d, e, f, knee, ankle, wind] = sample(seconds);
  const root = new Frame();
  const hip = root.turn(457, 1295, lean * 0.12);
  const spine = hip.turn(384, 574, lean, lean * 1.8);
  const head = spine.turn(433, 303, nod, -lean * 1.1);
  const raised = spine.turn(337, 340, a, -a * 0.14);
  const highElbow = raised.turn(243, 239, b, 0, -b * 0.22);
  const highPalm = highElbow.turn(230, 137, c, 0.35 * c);
  const t = ((seconds % period) + period) % period;
  const release = smooth(1.83, 2.32, t) - smooth(6.05, 6.93, t);
  const highIndex = highPalm.turn(267, 67, 6 - 21 * release);
  const highThumb = highPalm.turn(271, 76, -4 + 21 * release);
  const open = spine.turn(466, 366, d, d * 0.25);
  const farElbow = open.turn(647, 421, e, e * 0.36);
  const farPalm = farElbow.turn(775, 438, f, 0, f * 0.6);
  const catchMoon = smooth(3.02, 3.88, t) - smooth(5.26, 5.78, t);
  const farIndex = farPalm.turn(836, 451, 4 - 13 * catchMoon);
  const farFingers = farPalm.turn(831, 458, 10 * catchMoon);
  const shin = hip.turn(446, 790, knee, knee * 0.42);
  const slipper = shin.turn(621, 675, ankle);
  const frames = {
    root,
    hip,
    spine,
    head,
    raised,
    highElbow,
    highPalm,
    highIndex,
    highThumb,
    open,
    farElbow,
    farPalm,
    farIndex,
    farFingers,
    shin,
    slipper,
  };
  return { frames, wind };
}
export type Bone = keyof ReturnType<typeof dance>['frames'];

// The pearl belongs to the fingers except while airborne. The ends of each
// cubic follow the hand briefly on release and capture to avoid a velocity cut.
export function pearl(seconds: number, { frames } = dance(seconds)): Point {
  const t = ((seconds % period) + period) % period;
  const left = frames.highPalm.at(328, 64);
  if (t <= 2.04 || t >= 6.86) return left;
  const right = frames.farPalm.at(893, 443);
  if (t >= 3.91 && t <= 5.46) return right;
  const outward = t < 3.91;
  const start = outward ? 2.04 : 5.46;
  const end = outward ? 3.91 : 6.86;
  const a = outward ? left : right,
    b = outward ? right : left;
  const from = outward ? dance(start).frames.highPalm.at(328, 64) : dance(start).frames.farPalm.at(893, 443);
  const to = outward ? dance(end).frames.farPalm.at(893, 443) : dance(end).frames.highPalm.at(328, 64);
  const p: Point = outward ? [527, 55, 70] : [767, 51, 100];
  const q: Point = outward ? [798, 66, 100] : [485, 46, 70];
  const f = smooth(start, end, t),
    g = 1 - f;
  return [0, 1, 2].map(
    (i) =>
      g * g * g * mix(a[i], from[i], smooth(start, start + 0.25, t)) +
      3 * g * g * f * p[i] +
      3 * g * f * f * q[i] +
      f * f * f * mix(b[i], to[i], smooth(end - 0.25, end, t))
  ) as Point;
}

// A tapped performance anticipates the beat and returns to the idle timeline.
// The offset and its derivative vanish before the control can be used again.
export function performanceTime(seconds: number, age = Infinity) {
  return seconds - 0.1 * smooth(0, 0.32, age) + 0.48 * smooth(0.32, 1.1, age) - 0.38 * smooth(1.1, 2.36, age);
}
