import { Frame, cross, length, minus, mix, plus, smooth, times, unit, type Point, type XY } from './bones';

const rest = ([x, y]: XY): Point => [x, y, 0];

// Each pin has a damped pendulum. Its neutral angle is the angle originally
// painted, independent of the parent's roll. Turning the wrist imparts momentum.
export function pendulum([x, y]: XY, size: number, hz: number, gravity: number, before: Frame, previous: Frame) {
  let theta = 0,
    speed = 0;
  let old = before.at(x, y);
  let last = previous.at(x, y);
  return (parent: Frame) => {
    const pin = parent.at(x, y);
    const impulse =
      (pin[0] - 2 * last[0] + old[0]) * Math.cos(theta) + (pin[1] - 2 * last[1] + old[1]) * Math.sin(theta);
    speed = 0.929 * speed + (impulse - (gravity / (hz * hz)) * Math.sin(theta)) / size;
    theta += speed;
    old = last;
    last = pin;
    const frame = new Frame(undefined, undefined, undefined, minus(pin, [x, y, 0]));
    return [frame.turn(x, y, (theta * 180) / Math.PI)];
  };
}

// A strip has a line of masses sewn to one bone. Verlet integration retains
// momentum when that bone stops. Distance projections limit stretching while
// tethers to the shaped rest pose keep the painted folds and the train's volume.
export function strip(spine: XY[], softness: number, billow: number, hz: number, reachLimit: number) {
  const last = spine.length - 1;
  const guide = spine.map(rest);
  const diff = (p: Point[], i: number) => minus(p[Math.min(last, i + 1)], p[Math.max(0, i - 1)]);
  const tangent = guide.map((_, i) => unit(diff(guide, i)));
  const offsets = guide.map((p) => minus(p, guide[0]));
  const sizes = guide.map((p, i) => (i ? length(minus(p, guide[i - 1])) : 0));
  const span = sizes.reduce((sum, d) => sum + d, 0);
  const reach = Math.min(reachLimit, span * 0.21);
  const starts = guide.map((_, i) => sizes.slice(0, i + 1).reduce((a, b) => a + b, 0) / span);
  const now = spine.map(rest),
    previous = spine.map(rest);

  return (parent: Frame, tick: number, winds: number[]) => {
    const pin = parent.at(...spine[0]);
    now[0] = pin;
    for (let i = 1; i <= last; i++) {
      const u = starts[i];
      const delay = Math.round(u * hz * 0.54 * softness);
      const gust = winds[(tick + winds.length - delay) % winds.length];
      const breeze = gust * softness * reach * smooth(0, 1, u);
      const attached = parent.vector(...offsets[i]);
      const free = smooth(0, 0.68, u) * 0.88;
      const target = plus(pin, [
        mix(attached[0], offsets[i][0], free) + breeze * 0.58,
        mix(attached[1], offsets[i][1], free) + breeze * billow,
        mix(attached[2], 0, free) + breeze * 0.7,
      ]);
      const k = (160 - 110 * u * softness) / (hz * hz);
      const p = now[i],
        old = previous[i];
      for (let j = 0; j < 3; j++) {
        const start = p[j];
        p[j] += (start - old[j]) * 0.896 + (target[j] - start) * k;
        old[j] = start;
      }
    }

    for (let pass = 0; pass < 9; pass++) {
      for (let i = 1; i <= last; i++) {
        const a = now[i - 1],
          b = now[i];
        const dx = b[0] - a[0],
          dy = b[1] - a[1],
          dz = b[2] - a[2];
        const scale = (1 - sizes[i] / Math.sqrt(dx * dx + dy * dy + dz * dz)) * (i === 1 ? 1 : 0.5);
        if (i > 1) {
          a[0] += dx * scale;
          a[1] += dy * scale;
          a[2] += dz * scale;
        }
        b[0] -= dx * scale;
        b[1] -= dy * scale;
        b[2] -= dz * scale;
      }
    }
    // Transport the rest cross section to the new tangent. Width is preserved
    // through bends even when the strip rises out of the picture plane.
    return now.map((point, i) => {
      const [tx, ty] = tangent[i];
      const d = unit(diff(now, i));
      const normal = unit([-d[1], d[0], 0]);
      const x = minus(times(d, tx), times(normal, ty));
      const y = plus(times(d, ty), times(normal, tx));
      const offset = plus(times(x, guide[i][0]), times(y, guide[i][1]));
      return new Frame(x, y, cross(x, y), minus(point, offset));
    });
  };
}
