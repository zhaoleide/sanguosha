import { smooth, type Point, type XY } from '../motion/bones';
import { stride } from './dynamics';

export const vertexFloats = 16;

export interface Body {
  points: Float32Array;
  grid: { start: number; cols: number; rows: number };
  size: XY;
}

// Hold the cut edge of a large cropped garment in place. A stray wisp of
// hair near the top edge must still be free to move away with the head.
export function borderWeights(coverage: Uint8ClampedArray, w: number, h: number) {
  function edge(start: number, step: number, span: number) {
    let width = 0;
    for (let i = 0; i < span; i++) width += coverage[(start + step * i) * 4] / 255;
    return smooth(0.025, 0.105, width / span);
  }
  const left = edge(0, w, h),
    right = edge(w - 1, w, h);
  const top = edge(0, 1, w),
    bottom = edge(w * (h - 1), 1, w);
  return (x: number, y: number): XY => [
    1 - (x < w / 2 ? left : right) * (1 - smooth(0, 20, Math.min(x, w - x))),
    1 - (y < h / 2 ? top : bottom) * (1 - smooth(0, 20, Math.min(y, h - y))),
  ];
}

// The ornament can be pinned between the head and a moving lock of hair.
// Follow the exact triangle underneath it, including the two sewn panels
// and the crop weights used by the vertex shader. Expand barycentric and
// bone weights once at mount. Only the matrices change at playback.
export function surfacePoint({ points, grid, size: [w, h] }: Body, palette: Float32Array, x: number, y: number) {
  const u = Math.max(0, Math.min(1, x / w)) * grid.cols;
  const v = Math.max(0, Math.min(1, y / h)) * grid.rows;
  const col = Math.min(grid.cols - 1, Math.floor(u));
  const row = Math.min(grid.rows - 1, Math.floor(v));
  const s = u - col,
    t = v - row;
  const pitch = grid.cols + 1;
  const start = grid.start + col + pitch * row;
  const fixed: Point = [x - (w * u) / grid.cols, y - (h * v) / grid.rows, 0];
  const terms: { offset: number; x: number; y: number; weight: Point }[] = [];
  function vertex(index: number, factor: number) {
    if (!factor) return;
    const i = index * vertexFloats;
    const px = points[i],
      py = points[i + 1],
      mx = points[i + 2],
      my = points[i + 3];
    fixed[0] += factor * (1 - mx) * px;
    fixed[1] += factor * (1 - my) * py;
    function influence(k: number, blend: number) {
      const a = blend * factor;
      if (a) terms.push({ offset: points[i + k] * stride, x: px, y: py, weight: [a * mx, a * my, a] });
    }
    const cloth = points[i + 11],
      seam = points[i + 15];
    influence(4, (1 - cloth - seam) * (1 - points[i + 6]));
    influence(5, (1 - cloth - seam) * points[i + 6]);
    influence(8, cloth * (1 - points[i + 10]));
    influence(9, cloth * points[i + 10]);
    influence(12, seam * (1 - points[i + 14]));
    influence(13, seam * points[i + 14]);
  }
  vertex(start, 1 - Math.max(s, t));
  vertex(start + (s > t ? 1 : pitch), Math.abs(s - t));
  vertex(start + pitch + 1, Math.min(s, t));
  return (): Point => {
    const result: Point = [...fixed];
    for (const term of terms) {
      for (let k = 0; k < 3; k++) {
        const i = term.offset + k;
        result[k] += term.weight[k] * (palette[i] * term.x + palette[i + 4] * term.y + palette[i + 8]);
      }
    }
    return result;
  };
}

// Only re-seat the pin. The free end retains the pendulum's swing.
export function pinToSurface(body: Body, palette: Float32Array, joint: number, x: number, y: number) {
  const position = surfacePoint(body, palette, x, y);
  return () => {
    const pin = position();
    for (let k = 0; k < 3; k++) {
      const i = joint * stride + k;
      palette[i + 8] = pin[k] - palette[i] * x - palette[i + 4] * y;
    }
  };
}
