import type { VfxShotStyle } from '../engine/types';

export type Point = { x: number; y: number };
export type Painter = CanvasRenderingContext2D;
export const colors: Record<VfxShotStyle, string> = {
  blood: '#fc2c5c', strings: '#cc80ff', halberd: '#ffbe38', phoenix: '#ff9529',
  abyss: '#df47bd', tide: '#43e7eb', constellation: '#95c8ff', fang: '#31f8bd',
  spear: '#71ecff', slash: '#ffaf67', fire: '#ff6129', thunder: '#a68aff',
  arrows: '#faffd4', stampede: '#ffb765', trick: '#ffd984', gift: '#86ffd4',
  heal: '#68ffd0', steal: '#71c9eb', duel: '#ff7160', redirect: '#84daff', petals: '#ff92ba',
};
export const tau = Math.PI * 2;
export const clamp = (n: number) => Math.min(1, Math.max(0, n));

export function stroke(c: Painter, color: string, width: number) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

export function glow(c: Painter, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x,y,0, x,y,r);
  g.addColorStop(0, '#fffbe8');
  g.addColorStop(.24, color + 'cc');
  g.addColorStop(1, color + '00');
  c.fillStyle = g;
  c.fillRect(x-r, y-r, r*2, r*2);
}

export function petal(c: Painter, x: number, y: number, angle: number, size: number, color: string) {
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.beginPath();
  c.moveTo(-size,0);
  c.bezierCurveTo(0,-size*1.25,size,-size*.5,size,0);
  c.quadraticCurveTo(size*.15,size,-size,0);
  c.fillStyle = color;
  c.fill();
  stroke(c, '#fff8eac4', .85);
  c.restore();
}

// Deterministic scatter. Drawing an extra frame must never consume game RNG.
export function sparks(c: Painter, t: number, color: string, count = 20, reach = 115) {
  const spread = 1 - (1-t) ** 3;
  for (let i = 0; i < count; i++) {
    const a = i * 2.399 + .22;
    const radius = reach * (.44 + (i * 43 % 59) / 80) * spread;
    const dx = Math.cos(a), dy = Math.sin(a);
    const y = t * t * 48;
    const tail = Math.max(0, radius - (9 + i % 5 * 5) * (1-t));
    c.beginPath();
    c.moveTo(dx * tail, dy * tail + y);
    c.lineTo(dx * radius, dy * radius + y);
    stroke(c, i % 3 ? color : '#fff5cf', .6 + i % 3);
  }
}

export function bolt(c: Painter, length: number, phase: number) {
  c.beginPath();
  c.moveTo(0,0);
  for (let i = 1; i <= 21; i++) {
    const x = length * i / 21;
    const y = Math.sin(i * 24 + phase) * 15 + Math.sin(i * 8.8) * 9;
    c.lineTo(x, i === 21 ? 0 : y);
    if (i % 4 === 1 && i < 18) {
      const sign = i % 8 === 1 ? -1 : 1;
      c.lineTo(x + 20,y - sign * 17);
      c.lineTo(x + 12,y - sign * 19);
      c.lineTo(x + 38,y - sign * 37);
      c.moveTo(x, y);
    }
  }
  stroke(c, '#9134ff52', 12);
  stroke(c, '#ba90ff', 4.2);
  stroke(c, '#fffdff', 1.7);
}
