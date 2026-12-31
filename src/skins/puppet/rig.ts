import { Frame, minus, smooth, type Point } from '../motion/bones';
import { dynamics, stride } from './dynamics';
import type { Pose } from '../motion/poses';
import { isLimb, point, station, type Bone, type Part, type Plan, type Stroke } from './notation';
import { bones, faceOf, flight, skeleton } from './skeleton';

export type Binding = [number, number, number];
const fixed = (i: number): Binding => [i, i, 0];
const joint = (a: Bone, b: Bone, u: number): Binding => [bones.indexOf(a), bones.indexOf(b), u];
export { stride } from './dynamics';

// Find adjacent stations on the sewn centre line. Unrelated material nearby
// in screen space has no influence even during a crossing.
function closest(path: Stroke, x: number, y: number) {
  let d = Infinity,
    start = 0,
    along = 0;
  for (let i = 1; i < path.length / 3; i++) {
    const a = path[3 * i - 3],
      b = path[3 * i - 2];
    const dx = path[3 * i] - a,
      dy = path[3 * i + 1] - b;
    const u = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1)));
    const squared = (x - a - dx * u) ** 2 + (y - b - dy * u) ** 2;
    if (squared < d) {
      d = squared;
      start = i - 1;
      along = u;
    }
  }
  return start + along;
}

export function createRig(plan: Plan, art: Pose) {
  const poseAt = skeleton(plan, art);
  const [faceX, faceY] = faceOf(art);
  const sign = plan.support === 'diving' ? -1 : 1;
  const r = art.radius;
  const starts = new Map<Part, number>();
  const flow = dynamics(plan, poseAt);
  let joints = bones.length;
  for (const part of plan.parts) {
    starts.set(part, joints);
    if (part.kind === 'pendant' || part.kind === 'silk') {
      joints += part.kind === 'silk' ? part.guide.length / 3 : 1;
    } else if (part.kind === 'flight') joints++;
    else if (part.kind === 'cord') joints += 2;
  }
  const palette = new Float32Array(joints * stride);
  const zero: Point = [0, 0, 0];
  const world = new Frame();
  let offset = 0;
  function pack(a: Frame, delta = zero) {
    for (let k = 0; k < 3; k++) {
      palette[offset + k] = a.x[k];
      palette[offset + 4 + k] = a.y[k];
      palette[offset + 8 + k] = a.origin[k] + delta[k];
    }
    offset += stride;
  }

  const prop = plan.parts.find((p) => p.kind === 'flight' || (p.kind === 'tool' && p.anchor === 'hand'));
  function sample(seconds: number, age = Infinity) {
    const phase = (((seconds / plan.duration) % 1) + 1) % 1;
    const stance = poseAt(phase, age);
    const { frames } = stance;
    flow.seek(phase, age);
    offset = 0;
    for (const b of bones) pack(frames[b]);
    let target: Point = frames.grip.at(...art.prop);
    for (const part of plan.parts) {
      if (part.kind === 'cord') {
        // A taut string transmits translation, never the rotation of the
        // hand. Rotating a long string around a wrist would bend the middle.
        const a = point(part.guide, 0),
          b = point(part.guide, part.guide.length / 3 - 1);
        pack(world, minus(frames[part.anchor].at(...a), [...a, 0]));
        pack(world, minus(frames[part.end!].at(...b), [...b, 0]));
      } else if (part.kind === 'flight') {
        const floating = flight(part, frames.hand, phase);
        target = floating.at(...point(part.guide, 0));
        pack(floating);
      } else if (part.kind === 'silk' || part.kind === 'pendant') {
        offset += flow.write(part, stance, palette, offset);
      } else if (part === prop) {
        target = frames.grip.at(...point(part.guide, part.guide.length / 3 - 1));
      }
    }
    return {
      palette,
      phase,
      stance,
      target,
      face: frames.head.at(faceX, faceY),
      grip: frames.hand.at(...point(plan.parts[0].guide, 2)),
    };
  }

  function bind(part: Part | null, x: number, y: number): Binding {
    if (!part) {
      // The neck is the only transition between the rigid face and chest.
      const neck = (y - faceY) * sign;
      const along = (y - art.waist[1]) * sign;
      const head = (1 - smooth(r * 1.07, r * 1.74, neck)) * (1 - smooth(r * 1.26, r * 2.45, Math.abs(x - faceX)));
      if (head > 0) return joint('spine', 'head', head);
      return joint('spine', 'hip', smooth(-0.84 * r, 1.28 * r, along));
    }
    const index = starts.get(part)!;
    if (part.kind === 'tool') return fixed(bones.indexOf(part.anchor === 'hand' ? 'grip' : 'secondGrip'));
    if (part.kind === 'pendant' || part.kind === 'flight') return fixed(index);
    const t = closest(part.guide, x, y);
    if (part.kind === 'cord') {
      const line = part.guide;
      let along = 0,
        total = 0;
      for (let j = 1; j < line.length / 3; j++) {
        const segment = Math.hypot(line[j * 3] - line[j * 3 - 3], line[j * 3 + 1] - line[j * 3 - 2]);
        along += Math.min(1, Math.max(0, t - j + 1)) * segment;
        total += segment;
      }
      return [index, index + 1, along / total];
    }
    if (part.kind === 'silk') {
      const station = Math.min(part.guide.length / 3 - 2, Math.floor(t));
      return [index + station, index + station + 1, t - station];
    }
    if (!isLimb(part)) throw new Error('Invalid attachment');
    const main = part.kind === 'arm';
    const leg = part.kind === 'leg';
    const upper = main ? 'upper' : leg ? 'thigh' : 'otherUpper';
    const fore = main ? 'fore' : leg ? 'shin' : 'otherFore';
    const hand = main ? 'hand' : leg ? 'foot' : 'otherHand';
    const radius = (i: number) => station(part.guide, i)[2];
    // Foreshortened hands often cover both the projected elbow and wrist.
    // Their hidden arm still drives the wrist, but never deforms a finger.
    if (!radius(0) && !radius(1)) return fixed(bones.indexOf(hand));
    if (!radius(0)) return joint(fore, hand, smooth(1.8, 2.2, t));
    if (t < 0.3) return joint(leg ? 'hip' : 'spine', upper, smooth(0, 0.3, t));
    if (t < 1.5) return joint(upper, fore, smooth(0.78, 1.22, t));
    return joint(fore, hand, smooth(1.8, 2.2, t));
  }

  return { joints, sample, bind, starts, palette };
}
export type Rig = ReturnType<typeof createRig>;
