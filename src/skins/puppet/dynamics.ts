import { mix, smooth, type XY } from '../motion/bones';
import { pendulum, strip } from '../motion/chains';
import { gestureTime } from '../motion/timing';
import { point, type Detail, type Plan } from './notation';
import type { skeleton, Stance } from './skeleton';

export const stride = 12; // std140 mat3, three aligned columns
const hz = 40;
const lead = Math.round(1.65 * hz);
const responseFrames = Math.ceil(gestureTime * hz) + 1;

interface Track {
  part: Detail;
  width: number;
  lengths: number[];
  idle: Float32Array;
  response: Float32Array;
}

// Bake only the moving cross sections, in the same layout the GPU expects.
// The scratch frames, angular velocities and warm-up poses can be discarded.
function simulate({ part, width, idle, response }: Track, poses: Stance[], loop: boolean) {
  const { guide, anchor } = part;
  const line = Array.from({ length: guide.length / 3 }, (_, i) => point(guide, i));
  const [x, y] = line[0],
    [endX, endY] = line.at(-1)!;
  const count = poses.length;
  const step =
    part.kind === 'silk'
      ? strip(line, Math.min(0.99, 0.58 + 0.33 * Math.abs(part.amount)), part.amount, hz, 32)
      : pendulum(
          line[0],
          Math.max(6, Math.hypot(endX - x, endY - y)),
          hz,
          1350,
          poses[loop ? count - 2 : 0].frames[anchor],
          poses[loop ? count - 1 : 0].frames[anchor]
        );
  const wind = poses.map((p) => p.wind);
  const data = loop ? idle : response;
  const warmup = loop ? count : lead;
  for (let tick = 0; tick < (loop ? 2 * count : count); tick++) {
    const i = tick % count;
    const frames = step(poses[i].frames[anchor], i, wind);
    if (tick < warmup) continue;
    let offset = (tick - warmup) * width;
    for (const frame of frames) {
      data.set(frame.x, offset);
      data.set(frame.y, offset + 4);
      data.set(frame.origin, offset + 8);
      offset += stride;
    }
  }
}

// During a tap use the actual approaching wrist trajectory as initial
// conditions. The tip keeps its momentum while the hand changes direction.
// Using simulation time keeps pauses, dropped frames and seeks deterministic.
export function dynamics(plan: Plan, poseAt: ReturnType<typeof skeleton>) {
  const count = Math.round(plan.duration * hz);
  const poses = Array.from({ length: count }, (_, i) => poseAt(i / count));
  const tracks = new Map<Detail, Track>();
  for (const part of plan.parts) {
    if (part.kind !== 'silk' && part.kind !== 'pendant') continue;
    const width = stride * (part.kind === 'silk' ? part.guide.length / 3 : 1);
    const lengths = Array.from({ length: width / stride }, (_, i) => {
      const [x, y] = point(part.guide, i),
        [a, b] = point(part.guide, Math.max(0, i - 1));
      return Math.hypot(x - a, y - b);
    });
    const track = {
      part,
      width,
      lengths,
      idle: new Float32Array(count * width),
      response: new Float32Array(responseFrames * width),
    };
    simulate(track, poses, true);
    tracks.set(part, track);
  }

  let start = -Infinity;
  let tap = 0,
    tick = 0,
    influence = 0;
  function seek(phase: number, age: number) {
    tick = phase * count;
    influence = smooth(0, 0.16, age) * (1 - smooth(2.08, gestureTime, age));
    if (!influence) return;
    tap = age * hz;
    const origin = phase * plan.duration - age;
    if (Math.abs(origin - start) < 0.0001 || Math.abs(Math.abs(origin - start) - plan.duration) < 0.0001) return;
    start = origin;
    const motion = Array.from({ length: lead + responseFrames }, (_, i) => {
      const t = (i - lead) / hz;
      return poseAt((start + t) / plan.duration, t);
    });
    for (const track of tracks.values()) simulate(track, motion, false);
  }

  function write(part: Detail, stance: Stance, palette: Float32Array, offset: number) {
    const { idle, response, width, lengths } = tracks.get(part)!;
    const i = Math.floor(tick),
      u = tick - i;
    const a = (i % count) * width,
      b = ((i + 1) % count) * width;
    const j = Math.floor(tap),
      v = tap - j,
      c = j * width;
    for (let k = 0; k < width; k++) {
      const steady = mix(idle[a + k], idle[b + k], u);
      palette[offset + k] = influence
        ? mix(steady, mix(response[c + k], response[c + width + k], v), influence)
        : steady;
    }
    // Blending two poses shortens a curve. Re-project each link from the
    // attachment outwards without scaling the painted fabric across its width.
    const pin: XY = point(part.guide, 0);
    const joint = stance.frames[part.anchor].at(...pin);
    const shift = [0, 0, 0],
      diff = [0, 0, 0];
    for (let link = 0; link < lengths.length; link++) {
      const [x, y] = point(part.guide, link);
      const base = offset + link * stride;
      for (let k = 0; k < 3; k++) {
        const p = base + k;
        diff[k] = palette[p] * x + palette[p + 4] * y + palette[p + 8] + shift[k] - joint[k];
      }
      const scale = lengths[link] / (Math.hypot(diff[0], diff[1], diff[2]) || 1);
      for (let k = 0; k < 3; k++) {
        shift[k] += (scale - 1) * diff[k];
        joint[k] += scale * diff[k];
        palette[base + k + 8] += shift[k];
      }
    }
    return width;
  }
  return { seek, write };
}
