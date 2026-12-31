import type { HeroId } from '../engine/types';
import { anchors, type Face, type Feature } from './anchors';

export function faceFor(hero: HeroId, skinId: string): Face | undefined {
  return anchors[hero][skinId === 'original' ? 0 : Number(skinId)];
}

export function blink(time: number) {
  return Math.max(0, Math.min(1, time / 0.076, (0.23 - time) / 0.119));
}

export function articulation(volume: number, width: number, gap: number) {
  return (
    Math.max(0, Math.min(1, volume)) *
    Math.min(6.7, width * 0.188) *
    Math.max(0.24, 1 - gap / Math.max(1, width * 0.5))
  );
}

type Context = CanvasRenderingContext2D;
type Shade = (x: number, y: number) => string;

export function sampleSkin(image: HTMLImageElement): Shade {
  // Read a single small reference per portrait. No pixel reads in the render loop.
  const canvas = document.createElement('canvas');
  canvas.width = 240;
  canvas.height = 288;
  const c = canvas.getContext('2d');
  if (!c) return () => '#97644e';
  c.drawImage(image, 0, 0, 240, 288);
  let raw: Uint8ClampedArray;
  try {
    raw = c.getImageData(0, 0, 240, 288).data;
  } catch {
    return () => '#97644e';
  }
  return (x, y) => {
    const px = Math.round(Math.min(238, Math.max(1, x)));
    const py = Math.round(Math.min(286, Math.max(1, y)));
    const rgb = [0, 0, 0];
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const p = ((py + i) * 240 + px + j) * 4;
        for (let k = 0; k < 3; k++) rgb[k] += raw[p + k];
      }
    return 'rgb(' + rgb.map((t) => Math.round(t / 9)).join(',') + ')';
  };
}

function local(c: Context, [x, y, u, v, mx, my]: Feature) {
  const angle = Math.atan2(v - y, u - x);
  c.translate(mx, my);
  c.rotate(angle);
  return { left: Math.hypot(mx - x, my - y), right: Math.hypot(u - mx, v - my), angle };
}

function lid(c: Context, eye: Feature, amount: number, skin: Shade) {
  const [x, y, u, v, mx, my, aperture] = eye;
  const width = Math.hypot(u - x, v - y);
  if (width < 6 || aperture < 2 || amount <= 0) return;
  const h = Math.min(width * 0.25, aperture * 0.65 + 0.8);
  c.save();
  const { left, right, angle } = local(c, eye);
  const xx = Math.sin(angle) * h * 1.35,
    yy = Math.cos(angle) * h * 1.35;
  const grad = c.createLinearGradient(0, -h, 0, h);
  grad.addColorStop(0, skin(mx + xx, my - yy));
  grad.addColorStop(1, skin(mx - xx, my + yy));
  c.globalAlpha = Math.min(1, 0.35 + amount);
  c.fillStyle = grad;
  c.beginPath();
  c.moveTo(-left, 0);
  c.quadraticCurveTo(0, -2.45 * h, right, 0);
  c.quadraticCurveTo(0, (4 * amount - 1.85) * h, -left, 0);
  c.fill();
  c.beginPath();
  c.moveTo(-left, 0);
  c.quadraticCurveTo(0, (3 * amount - 1.6) * h, right, 0);
  c.strokeStyle = '#281419e5';
  c.lineWidth = Math.max(1, width * 0.083);
  c.stroke();
  c.restore();
}

function lips(c: Context, mouth: Feature, level: number) {
  const [x, y, u, v, , , gap] = mouth;
  const width = Math.hypot(u - x, v - y);
  const jaw = articulation(level, width, gap);
  if (jaw < 0.15 || width < 8) return;
  c.save();
  const { left, right } = local(c, mouth);
  const t = Math.min(1, level);
  const half = left + right;
  const a = Math.min(left * 0.79, half * 0.43),
    b = Math.min(right * 0.79, half * 0.43);
  c.globalAlpha = Math.min(1, 0.31 + t);
  // For art already painted mid-shout, leave the teeth and upper lip
  // untouched. Only the inner edge of the lower lip follows the syllable.
  if (gap > width * 0.27) {
    c.translate(0, gap * 0.29 + jaw * 0.46);
    c.beginPath();
    c.moveTo(-a, -gap * 0.12);
    c.quadraticCurveTo(0, jaw * 1.6, b, -gap * 0.12);
    c.quadraticCurveTo(0, -gap * 0.16, -a, -gap * 0.12);
    c.fillStyle = '#b35353ab';
    c.fill();
  } else {
    const g = c.createLinearGradient(0, -jaw * 0.12, 0, jaw);
    g.addColorStop(0, '#230e1c');
    g.addColorStop(0.59, '#4a1921');
    g.addColorStop(1, '#af5559');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-a, 0);
    c.quadraticCurveTo(0, -jaw * 0.37, b, 0);
    c.quadraticCurveTo(0, jaw * 1.9, -a, 0);
    c.fill();
    if (jaw > 2.5) {
      c.beginPath();
      c.moveTo(-a * 0.62, 0);
      c.quadraticCurveTo(0, jaw * 0.34, b * 0.62, 0);
      c.strokeStyle = '#ffede0a1';
      c.lineWidth = 0.8;
      c.stroke();
    }
  }
  c.restore();
}

export function expression(c: Context, face: Face, skin: Shade, eyes: number, voice: number) {
  c.clearRect(0, 0, 240, 288);
  lid(c, face[0], eyes, skin);
  lid(c, face[1], eyes, skin);
  lips(c, face[2], voice);
}
