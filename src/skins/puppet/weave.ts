// A hidden surface has no source pixels of its own. Reuse nearby patches
// of the same material, matched against a low-frequency colour estimate.
// Only disocclusions need this detail. No sampling or matching at playback.
export function weave(
  w: number,
  h: number,
  source: Uint8ClampedArray,
  labels: Uint8Array,
  field: ImageData,
  control: ImageData,
  layer: number
) {
  const radius = 5,
    span = 2 * radius;
  const target = field.data,
    mask = control.data;
  const cols = Math.ceil(w / radius) + 1,
    rows = Math.ceil(h / radius) + 1;
  const offsets = new Int32Array(rows * cols);
  const distances = [10, 16, 23, 32, 45, 61, 81];
  const shifts: number[] = [];
  for (const r of distances) {
    for (let j = 0; j < 12; j++) {
      const a = (Math.PI * (j + 0.23 * r)) / 6;
      shifts.push(Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r));
    }
  }
  const taps = [0, radius, -radius, w * radius, -w * radius];
  const visible = (p: number) => mask[4 * p + layer] > 60 && (layer === 0 || mask[4 * p + 2] > 36);
  // Propagate a good match to the following patch to preserve continuous
  // brush strokes rather than resampling unrelated marks for every pixel.
  for (let gy = 0; gy < rows; gy++) {
    const y = Math.max(radius, Math.min(h - 1 - radius, gy * radius));
    for (let gx = 0; gx < cols; gx++) {
      const x = Math.max(radius, Math.min(w - 1 - radius, gx * radius));
      const p = y * w + x,
        i = gy * cols + gx;
      if (!visible(p) && !taps.some((t) => visible(p + t))) continue;
      if (!layer && !taps.some((t) => mask[4 * (p + t) + 1] || labels[p + t] === 0 || labels[p + t] === 3))
        continue;
      let best = Infinity,
        choice = 0;
      for (let j = -4; j < shifts.length; j += 2) {
        let dx, dy;
        if (j < 0) {
          const d = offsets[i - (j === -4 ? 1 : cols)];
          if (!d) continue;
          dy = Math.round(d / w);
          dx = d - w * dy;
        } else {
          dx = shifts[j];
          dy = shifts[j + 1];
        }
        if (x + dx < span || y + dy < span || x + dx + span >= w || y + dy + span >= h) continue;
        const d = dx + w * dy;
        if (labels[p + d] !== layer) continue;
        let cost = (Math.abs(dx) + Math.abs(dy)) * 0.9 + (j < 0 ? -26 : 0);
        for (const t of taps) {
          if (labels[p + d + t] !== layer) {
            cost += 280;
            continue;
          }
          const a = (p + t) * 4,
            b = (p + t + d) * 4;
          cost +=
            Math.abs(source[b] - target[a]) +
            Math.abs(source[b + 1] - target[a + 1]) +
            Math.abs(source[b + 2] - target[a + 2]);
        }
        if (cost < best) {
          best = cost;
          choice = d;
        }
      }
      if (best < 900) offsets[i] = choice;
    }
  }
  for (let y = 0, p = 0; y < h; y++) {
    const row = Math.floor(y / radius) * cols;
    const v = (y % radius) / radius;
    for (let x = 0; x < w; x++, p++) {
      if (!visible(p)) continue;
      const cell = row + Math.floor(x / radius),
        u = (x % radius) / radius;
      let r = 0,
        g = 0,
        b = 0,
        total = 0;
      for (let k = 0; k < 4; k++) {
        const d = offsets[cell + (k & 1) + (k >= 2 ? cols : 0)];
        const q = p + d;
        if (!d || labels[q] !== layer) continue;
        const weight = (k & 1 ? u : 1 - u) * (k >= 2 ? v : 1 - v);
        r += source[q * 4] * weight;
        g += source[q * 4 + 1] * weight;
        b += source[q * 4 + 2] * weight;
        total += weight;
      }
      const strength = layer ? 0.84 : 0.76;
      const i = p * 4;
      target[i] = target[i] * (1 - strength * total) + r * strength;
      target[i + 1] = target[i + 1] * (1 - strength * total) + g * strength;
      target[i + 2] = target[i + 2] * (1 - strength * total) + b * strength;
    }
  }
}
