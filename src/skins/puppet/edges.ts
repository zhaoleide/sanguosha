import type { XY } from '../motion/bones';
import { station, type Stroke } from './notation';

interface End {
  edge: XY;
  inside: XY;
  tip: XY;
}

// A blade or shaft can end at the crop rather than at its real tip. If it
// swings into view, continue its cross section along the tool axis. Read
// the pigment from the intact inside lip. These vertices share the grip
// transform and therefore never bend independently of the painted weapon.
export function toolEnds(path: string, guide: Stroke, size: XY) {
  const ends: [End, End][] = [];
  const polygons = path
    .split('Z')
    .slice(0, -1)
    .map((p) =>
      p
        .slice(1)
        .split(' ')
        .map((x) => Number(x) / 2)
    );
  for (const axis of [0, 1]) {
    const other = 1 - axis;
    const xy = (along: number, across: number): XY => (axis ? [across, along] : [along, across]);
    for (const sign of [-1, 1]) {
      const limit = sign < 0 ? 0 : size[axis];
      const cut = limit - sign * 0.9;
      const last = guide.length / 3 - 1;
      const end = sign * (guide[axis] - guide[3 * last + axis]) > 0 ? 0 : last;
      const a = station(guide, end),
        b = station(guide, end ? last - 1 : 1);
      if (Math.abs(a[axis] - limit) > 1.7 * a[2] + 4 || sign * (a[axis] - b[axis]) < 3) continue;
      const slope = (a[other] - b[other]) / (a[axis] - b[axis]);
      if (Math.abs(slope) > 2.5) continue;
      const crossings: number[] = [];
      for (const poly of polygons) {
        for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
          const u = poly[j + axis],
            v = poly[i + axis];
          if (u < cut === v < cut) continue;
          crossings.push(poly[j + other] + ((poly[i + other] - poly[j + other]) * (cut - u)) / (v - u));
        }
      }
      crossings.sort((x, y) => x - y);
      for (let i = 1; i < crossings.length; i += 2) {
        const l = crossings[i - 1],
          r = crossings[i],
          width = r - l,
          mid = (l + r) / 2;
        if (width < 1.2 || width > 52 || Math.abs(mid - a[other]) > a[2] * 2 + 10) continue;
        const point = a[2] <= 3.5 && width <= 12;
        const distance = point ? Math.min(18, width * 2.7) : 42;
        const offset = (sign * distance) / Math.hypot(1, slope);
        const side = (t: number): End => ({
          edge: xy(cut, t),
          inside: xy(cut - sign * 0.8, t - sign * slope * 0.8),
          tip: xy(cut + offset, (point ? mid : t) + slope * offset),
        });
        ends.push([side(l), side(r)]);
      }
    }
  }
  return ends;
}
