import { dance, mix, period, type Bone, type Frame, type XY } from './choreography';
import { layers, type Layer } from './layers';
import { hz, secondaryMotion } from './silk';

const bones = Object.keys(dance(0).frames) as Bone[];
const padding = 8;

function atlas(art: HTMLImageElement, lining: HTMLImageElement) {
  // One padded atlas avoids a texture switch for each sleeve and ornament.
  const sheet = document.createElement('canvas');
  sheet.width = 2048;
  const slots = new Map<Layer, XY>();
  const height = (l: Layer) => l.bounds[3] - l.bounds[1] + 2 * padding;
  // Reserve the first tile for the pearl so it can use this same texture.
  let x = 80,
    y = 0,
    row = 80;
  for (const l of [...layers].sort((a, b) => height(b) - height(a))) {
    const w = l.bounds[2] - l.bounds[0] + 2 * padding;
    if (x + w > sheet.width) {
      y += row;
      row = x = 0;
    }
    slots.set(l, [x + padding - l.bounds[0], y + padding - l.bounds[1]]);
    x += w;
    row = Math.max(row, height(l));
  }
  sheet.height = y + row;
  const ctx = sheet.getContext('2d')!;
  ctx.drawImage(art, 288, 24, 80, 80, 0, 0, 80, 80);
  for (const [layer, position] of slots) {
    ctx.save();
    ctx.translate(...position);
    const [l, t, r, b] = layer.bounds;
    ctx.beginPath();
    ctx.rect(l, t, r - l, b - t);
    ctx.clip();
    ctx.clip(new Path2D(layer.path), 'evenodd');
    const scale = layer.lining ?? 1;
    ctx.drawImage(layer.lining ? lining : art, 0, 550 * (1 - scale), 1024, 1536 * scale);
    ctx.restore();
  }
  return { sheet, slots };
}

// Project each vertex onto its own guide in the rest pose. Only adjacent
// frames can influence it, even where a free end passes in front of the face.
function bind(layer: Layer, first: number, x: number, y: number) {
  if (layer.silk) {
    const line = layer.silk.spine;
    let nearest = Infinity,
      index = 0,
      weight = 0;
    for (let j = 1; j < line.length; j++) {
      const [ax, ay] = line[j - 1],
        [bx, by] = line[j];
      const dx = bx - ax,
        dy = by - ay;
      const u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
      const d = (x - ax - dx * u) ** 2 + (y - ay - dy * u) ** 2;
      if (d < nearest) {
        nearest = d;
        index = j - 1;
        weight = u;
      }
    }
    return [first + index, first + index + 1, weight];
  }
  if (layer.pendant) return [first, first, 0];
  let from = bones.indexOf(layer.bone);
  for (const [bone, influence] of layer.joins ?? []) {
    const value = influence(x, y);
    if (value >= 1) from = bones.indexOf(bone);
    else if (value > 0) return [from, bones.indexOf(bone), value];
  }
  return [from, from, 0];
}

export function weave(art: HTMLImageElement, lining: HTMLImageElement) {
  const { sheet, slots } = atlas(art, lining);
  const movement = secondaryMotion();
  const points: number[] = [],
    indices: number[] = [];
  let joints = bones.length;
  for (const layer of layers) {
    const [l, t, r, b] = layer.bounds,
      [sx, sy] = slots.get(layer)!;
    const step = layer.silk ? 9 : layer.joins ? 8 : 200;
    const cols = Math.ceil((r - l + 4) / step),
      rows = Math.ceil((b - t + 4) / step);
    for (let v = 0; v <= rows; v++) {
      for (let u = 0; u <= cols; u++) {
        const i = points.length / 7;
        const x = mix(l - 2, r + 2, u / cols),
          y = mix(t - 2, b + 2, v / rows);
        points.push(x, y, (x + sx) / sheet.width, (y + sy) / sheet.height, ...bind(layer, joints, x, y));
        if (v && u) indices.push(i - cols - 2, i - 1, i, i - cols - 2, i, i - cols - 1);
      }
    }
    joints += movement.get(layer)?.[0].length ?? 0;
  }
  if (points.length / 7 >= 65536) throw new Error('Portrait mesh needs 32-bit indices');

  // A mat3 in a std140 block has three vec4-aligned columns.
  const palette = new Float32Array(joints * 12);
  let offset = 0;
  function pack(a: Frame, b = a, u = 0) {
    for (let k = 0; k < 3; k++) {
      palette[offset + k] = mix(a.x[k], b.x[k], u);
      palette[offset + 4 + k] = mix(a.y[k], b.y[k], u);
      palette[offset + 8 + k] = mix(a.origin[k], b.origin[k], u);
    }
    offset += 12;
  }
  function pose(t: number, frames: ReturnType<typeof dance>['frames']) {
    offset = 0;
    bones.forEach((key) => pack(frames[key]));
    const tick = (((t % period) + period) % period) * hz;
    const i = Math.floor(tick);
    for (const track of movement.values()) {
      const a = track[i],
        b = track[(i + 1) % track.length];
      for (let j = 0; j < a.length; j++) pack(a[j], b[j], tick - i);
    }
    return palette;
  }
  return { sheet, joints, pose, vertices: new Float32Array(points), elements: new Uint16Array(indices) };
}
