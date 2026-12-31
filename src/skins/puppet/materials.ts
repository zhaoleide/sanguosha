import { weave } from './weave';
import { mix, smooth } from '../motion/bones';
import type { Detail, Part, Plan } from './notation';
import { stitching } from './cloth';
import { borderWeights } from './surface';
import type { Rig } from './rig';

interface Piece {
  part: Part;
  shape: Path2D;
  path: string;
  bounds: [number, number, number, number];
  tx: number;
  ty: number;
}

// Paint only the hidden surfaces. Two independent summed area tables keep
// skin and costume colours out of the sky and scenery out of the costume.
// The shader still samples the full-resolution original everywhere visible.
function plates(
  w: number,
  h: number,
  pixels: Uint8ClampedArray,
  coverage: Uint8ClampedArray,
  cut: Uint8ClampedArray
) {
  const pitch = w + 1;
  const sky = new Int32Array(pitch * (h + 1) * 4),
    body = new Int32Array(sky.length);
  const control = new ImageData(w, h),
    back = new ImageData(w, h),
    under = new ImageData(w, h);
  const status = new Uint8Array(w * h);
  // Small safety margins around the cuts remove the original pigment at
  // anti-aliased borders and prevent a second wrist from appearing at rest.
  for (let y = 0, p = 0; y < h; y++) {
    for (let x = 0; x < w; x++, p++) {
      const i = p * 4;
      let matte = coverage[i],
        mask = cut[i + 3];
      if (x > 0 && y > 0 && x < w - 1 && y < h - 1) {
        matte = Math.max(matte, coverage[i - 4], coverage[i + 4], coverage[i - 4 * w], coverage[i + 4 * w]);
        mask = Math.max(mask, cut[i - 1], cut[i + 7], cut[i + 3 - 4 * w], cut[i + 3 + 4 * w]);
      }
      if (x > 1 && y > 1 && x < w - 2 && y < h - 2 && mask < 128) {
        mask = Math.max(mask, cut[i - 5], cut[i + 11], cut[i + 3 - 8 * w], cut[i + 3 + 8 * w]);
      }
      const foreground = coverage[i];
      status[p] = mask > 16 ? 2 : foreground > 195 ? 1 : matte < 24 ? 0 : 3;
      control.data[i] = Math.min(255, Math.max(matte, mask) * 3);
      control.data[i + 1] = Math.min(255, mask * 2);
      control.data[i + 2] = foreground;
      control.data[i + 3] = 255;
      const dst = ((y + 1) * pitch + x + 1) * 4;
      for (let k = 0; k < 4; k++) {
        const v = k === 3 ? 1 : pixels[i + k];
        const a = dst + k,
          b = a - 4,
          c = a - pitch * 4;
        sky[a] = sky[b] + sky[c] - sky[c - 4] + (status[p] === 0 ? v : 0);
        body[a] = body[b] + body[c] - body[c - 4] + (status[p] === 1 ? v : 0);
      }
    }
  }

  function reconstruct(table: Int32Array, out: ImageData, p: number, x: number, y: number, fillBody: boolean) {
    let radius = 2;
    const limit = Math.max(w, h);
    const i = p * 4;
    for (;;) {
      const x0 = Math.max(0, x - radius),
        x1 = Math.min(w, x + radius + 1);
      const y0 = Math.max(0, y - radius) * pitch,
        y1 = Math.min(h, y + radius + 1) * pitch;
      const tl = (x0 + y0) * 4,
        tr = (x1 + y0) * 4,
        bl = (x0 + y1) * 4,
        br = (x1 + y1) * 4;
      const count = table[br + 3] + table[tl + 3] - table[bl + 3] - table[tr + 3];
      const skyCount = sky[br + 3] + sky[tl + 3] - sky[bl + 3] - sky[tr + 3];
      if (count + (fillBody ? skyCount : 0) >= 6 || radius >= limit) {
        for (let k = 0; k < 3; k++) {
          out.data[i + k] = count
            ? (table[br + k] + table[tl + k] - table[bl + k] - table[tr + k]) / count
            : pixels[i + k];
        }
        if (fillBody) {
          const fraction = count / Math.max(1, count + skyCount);
          control.data[i + 2] = mix(coverage[i], 255 * smooth(0.27, 0.7, fraction), control.data[i + 1] / 255);
        }
        out.data[i + 3] = 255;
        break;
      }
      radius += 1 + (radius >> 1);
    }
  }
  for (let y = 0, p = 0; y < h; y++) {
    for (let x = 0; x < w; x++, p++) {
      const i = p * 4;
      if (status[p] !== 0) reconstruct(sky, back, p, x, y, false);
      else back.data.set(pixels.subarray(i, i + 4), i);
      if (status[p] === 2) reconstruct(body, under, p, x, y, true);
      else under.data.set(pixels.subarray(i, i + 4), i);
    }
  }
  soften(back, w, h, control, 0);
  soften(under, w, h, control, 1);
  weave(w, h, pixels, status, back, control, 0);
  weave(w, h, pixels, status, under, control, 1);
  return [control, back, under];
}

// Diffuse small colour discontinuities in the newly exposed material.
// Everything outside a revealed cut remains an exact sample of the WebP.
function soften(surface: ImageData, w: number, h: number, control: ImageData, channel: number) {
  const data = surface.data;
  const hidden = control.data;
  for (let pass = 0; pass < 3; pass++) {
    const d = pass === 0 ? 3 : pass === 1 ? 2 : 1;
    for (let y = d; y < h - d; y++) {
      for (let x = d; x < w - d; x++) {
        const p = (y * w + x) * 4;
        if (hidden[p + channel] < 48) continue;
        for (let k = 0; k < 3; k++) {
          const j = p + k;
          data[j] =
            (4 * data[j] + data[j - 4 * d] + data[j + 4 * d] + data[j - 4 * w * d] + data[j + 4 * w * d]) / 8;
        }
        if (channel === 1) {
          const j = p + 2;
          hidden[j] =
            (4 * hidden[j] +
              hidden[j - 4 * d] +
              hidden[j + 4 * d] +
              hidden[j - 4 * w * d] +
              hidden[j + 4 * w * d]) /
            8;
        }
      }
    }
  }
}

const order = { silk: 0, cord: 0, leg: 1, linked: 2, braced: 2, other: 3, arm: 4, tool: 5, flight: 6, pendant: 7 };
function depth(part: Part) {
  // A flute or a raised hand can cross an earring. An ornament suspended
  // from the weapon itself stays in front of the gripping fingers.
  if (part.kind === 'pendant' && part.anchor === 'head') return 1;
  return order[part.kind];
}
function cutout(path: string, part: Part, w: number, h: number): Piece {
  const points = path.match(/\d+/g)!.map(Number);
  let l = w * 2,
    t = h * 2,
    r = 0,
    b = 0;
  for (let i = 0; i < points.length; i += 2) {
    l = Math.min(l, points[i]);
    r = Math.max(r, points[i]);
    t = Math.min(t, points[i + 1]);
    b = Math.max(b, points[i + 1]);
  }
  return { part, path, shape: new Path2D(path), tx: 0, ty: 0, bounds: [l, t, r, b] };
}

// Cut lines have half-unit precision. Extract only a tight rectangle for
// each part and subtract occluders in painter's order. The original WebP,
// masks, and atlas are the only textures required during playback.
export function material(
  w: number,
  h: number,
  plan: Plan,
  paths: string[],
  art: HTMLImageElement,
  mask: HTMLImageElement | HTMLCanvasElement,
  rig: Rig
) {
  if (paths.length !== plan.parts.length) throw new Error('Missing joint outlines');
  const cutouts = paths.map((p, i) => cutout(p, plan.parts[i], w, h)).sort((a, b) => depth(a.part) - depth(b.part));
  const panels = cutouts.filter((p): p is Piece & { part: Detail } => p.part.kind === 'silk' && !p.part.loose);
  const pieces = cutouts.filter((p) => p.part.kind !== 'silk' || p.part.loose);
  const plate = document.createElement('canvas');
  plate.width = w;
  plate.height = h;
  const ctx = plate.getContext('2d', { willReadFrequently: true })!;
  const read = () => ctx.getImageData(0, 0, w, h).data;
  ctx.drawImage(art, 0, 0, w, h);
  const pixels = read();
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(mask, 0, 0, w, h);
  const coverage = read();
  if (mask instanceof HTMLCanvasElement) {
    for (let p = 0; p < coverage.length; p += 4) coverage[p] = coverage[p + 3];
  }
  const sew = stitching(w, h, panels, coverage, rig);
  ctx.clearRect(0, 0, w, h);
  ctx.scale(0.5, 0.5);
  for (const piece of pieces) ctx.fill(piece.shape, 'evenodd');
  const cuts = read();
  const colors = plates(w, h, pixels, coverage, cuts);

  const sheet = document.createElement('canvas');
  sheet.width = Math.max(w * 3, 1024);
  let sx = 0,
    sy = h + 6,
    row = 0;
  for (const piece of [...pieces].sort((a, b) => b.bounds[3] - b.bounds[1] - (a.bounds[3] - a.bounds[1]))) {
    const [x, y, x1, y1] = piece.bounds;
    const width = x1 - x + 16,
      height = y1 - y + 16;
    if (sx + width > sheet.width) {
      sy += row;
      row = sx = 0;
    }
    piece.tx = sx + 8 - x;
    piece.ty = sy + 8 - y;
    row = Math.max(row, height);
    sx += width;
  }
  sheet.height = sy + row;
  const atlas = sheet.getContext('2d')!;
  colors.forEach((image, i) => atlas.putImageData(image, w * i, 0));
  for (let i = 0; i < pieces.length; i++) {
    const piece = pieces[i];
    atlas.save();
    atlas.translate(piece.tx, piece.ty);
    atlas.fillStyle = '#fff';
    atlas.fill(piece.shape, 'evenodd');
    const [x, y, r, b] = piece.bounds;
    atlas.beginPath();
    atlas.rect(x, y, r - x, b - y);
    atlas.clip();
    atlas.globalCompositeOperation = 'destination-out';
    for (let j = i + 1; j < pieces.length; j++) atlas.fill(pieces[j].shape, 'evenodd');
    atlas.restore();
  }
  return { sheet, pieces, sew, border: borderWeights(coverage, w, h) };
}
