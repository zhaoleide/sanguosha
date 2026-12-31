import { smooth } from '../motion/bones';
import type { Detail } from './notation';
import type { Rig } from './rig';

export interface Panel {
  part: Detail;
  shape: Path2D;
}

// Only the fabric side of a seam is mobile. Normalising by *visible material*
// rather than screen area lets even thin tips move freely over an empty sky.
// Adjacent plates stay stitched together when their bones move independently.
export function stitching(w: number, h: number, panels: Panel[], cover: Uint8ClampedArray, rig: Rig) {
  const tile = document.createElement('canvas');
  tile.width = w;
  tile.height = h;
  const ctx = tile.getContext('2d', { willReadFrequently: true })!;
  ctx.scale(0.5, 0.5);
  const weight = new Float32Array(w * h),
    owner = new Int16Array(w * h);
  const nextWeight = new Float32Array(w * h),
    nextOwner = new Int16Array(w * h);
  const pitch = w + 1;
  const cloth = new Int32Array(pitch * (h + 1)),
    visible = new Int32Array(cloth.length);
  for (const p of panels) ctx.fill(p.shape, 'evenodd');
  const all = ctx.getImageData(0, 0, w, h).data;
  for (let p = 0; p < w * h; p++) cover[4 * p] = Math.max(cover[4 * p], all[p * 4 + 3]);
  for (let n = 0; n < panels.length; n++) {
    const { shape } = panels[n];
    ctx.clearRect(0, 0, 2 * w, 2 * h);
    ctx.fill(shape, 'evenodd');
    const field = ctx.getImageData(0, 0, w, h).data;
    let left = w,
      top = h,
      right = 0,
      bottom = 0;
    for (let y = 0, p = 0; y < h; y++) {
      let a = 0,
        b = 0;
      for (let x = 0; x < w; x++, p++) {
        const alpha = field[4 * p + 3];
        if (alpha > 0) {
          left = Math.min(left, x);
          top = Math.min(top, y);
          right = Math.max(right, x);
          bottom = Math.max(bottom, y);
        }
        const i = (y + 1) * pitch + x + 1;
        a += alpha;
        b += cover[p * 4];
        cloth[i] = a + cloth[i - pitch];
        visible[i] = b + visible[i - pitch];
      }
    }
    const r = Math.max(7, Math.min(31, Math.round(Math.hypot(right - left, bottom - top) * 0.167)));
    for (let y = Math.max(0, top - r); y <= Math.min(h - 1, bottom + r); y++) {
      for (let x = Math.max(0, left - r); x <= Math.min(w - 1, right + r); x++) {
        const p = y * w + x;
        const a = Math.max(0, x - r),
          b = Math.min(w, x + r + 1);
        const l = Math.max(0, y - r) * pitch,
          u = Math.min(h, y + r + 1) * pitch;
        const area = cloth[u + b] + cloth[l + a] - cloth[u + a] - cloth[l + b];
        if (!area) continue;
        const total = visible[u + b] + visible[l + a] - visible[u + a] - visible[l + b];
        const ratio = area / Math.max(190 * r * r, total);
        const boundary = Math.min(x, w - 1 - x, y, h - 1 - y);
        const value = smooth(0.04, 1, ratio) * smooth(-1, Math.min(30, r * 1.65), boundary);
        if (value > weight[p]) {
          nextWeight[p] = weight[p];
          nextOwner[p] = owner[p];
          weight[p] = value;
          owner[p] = n;
        } else if (value > nextWeight[p]) {
          nextOwner[p] = n;
          nextWeight[p] = value;
        }
      }
    }
  }

  return (x: number, y: number) => {
    const p = Math.max(0, Math.min(w - 1, Math.floor(x))) + w * Math.max(0, Math.min(h - 1, Math.floor(y)));
    if (!weight[p]) return [0, 0, 0, 0, 0, 0, 0, 0];
    const part = panels[owner[p]].part;
    const normal = Math.max(1, weight[p] + nextWeight[p]);
    return [
      ...rig.bind(part, x, y),
      weight[p] / normal,
      ...rig.bind(panels[nextOwner[p]].part, x, y),
      nextWeight[p] / normal,
    ];
  };
}
