import { dance, period, type Frame } from './choreography';
import { pendulum, strip } from '../motion/chains';
import { layers, type Layer } from './layers';

export const hz = 60;
const count = period * hz;

// Simulate at a fixed step, with one warm-up cycle. A shared cache makes the
// result seekable and identical at 30 fps, 60 fps and after a hidden tab resumes.
function bake() {
  const poses = Array.from({ length: count }, (_, i) => dance(i / hz));
  const winds = poses.map((p) => p.wind);
  const tracks = new Map<Layer, Frame[][]>();
  for (const layer of layers) {
    if (!layer.silk && !layer.pendant) continue;
    const step = layer.silk
      ? strip(layer.silk.spine, layer.silk.softness, layer.silk.billow, hz, 106)
      : pendulum(
          layer.pendant!,
          Math.max(25, layer.bounds[3] - layer.pendant![1]),
          hz,
          5200,
          poses[count - 2].frames[layer.bone],
          poses[count - 1].frames[layer.bone]
        );
    const frames = [];
    for (let i = 0; i < count * 2; i++) {
      const t = i % count;
      const frame = step(poses[t].frames[layer.bone], t, winds);
      if (i >= count) frames.push(frame);
    }
    tracks.set(layer, frames);
  }
  return tracks;
}

let cache: ReturnType<typeof bake> | undefined;
export function secondaryMotion() {
  return (cache ??= bake());
}
