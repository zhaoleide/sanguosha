import { bolt, clamp, glow, petal, stroke, tau, type Painter, type Point } from './paint';
import type { Field } from './field';

export interface Stage {
  c: Painter;
  w: number;
  h: number;
  unit: number;
  seats: Map<string, Point & { radius: number; face?: HTMLImageElement }>;
}

export function halo(c: Painter, x: number, y: number, r: number, tint: string, weight = 1) {
  if (r <= 0) return;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  stroke(c, tint, weight);
}

export function butterfly(c: Painter, x: number, y: number, size: number, a: number, t: number) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(size * (0.58 + 0.38 * Math.sin(t * 14)), size);
  const grad = c.createLinearGradient(0, -1, 0, 0.9);
  grad.addColorStop(0, '#fff0ff');
  grad.addColorStop(0.36, '#ee9bfd');
  grad.addColorStop(0.65, '#8224ea');
  grad.addColorStop(1, '#39115b');
  c.fillStyle = grad;
  for (let i = 0; i < 2; i++) {
    c.scale(-1, 1);
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(0.6, -1, 1.7, -1.2, 1.33, -0.55);
    c.quadraticCurveTo(1.17, 0.07, 0.57, 0.08);
    c.bezierCurveTo(1.37, 0.26, 0.77, 0.77, 0.85, 0.98);
    c.quadraticCurveTo(0.12, 0.77, 0, 0.13);
    c.fill();
    stroke(c, '#ffe3ff', 0.065);
    halo(c, 0.72, -0.36, 0.105, '#4f137f', 0.088);
  }
  c.restore();
}

export function flames(c: Painter, width: number, height: number, t: number, count: number) {
  const foam = c.createLinearGradient(0, 5, 0, -height);
  foam.addColorStop(0, '#ffeeb5');
  foam.addColorStop(0.24, '#ff8b1ce6');
  foam.addColorStop(0.65, '#f33d0ea1');
  foam.addColorStop(1, '#ff2f0007');
  const dx = width / count;
  c.fillStyle = foam;
  for (let i = 0; i < count; i++) {
    const a = i * 17.2 + t * 5;
    const h = height * (0.75 + 0.18 * Math.sin(a) + 0.15 * Math.cos(a * 0.6));
    const x = i * dx,
      offset = Math.sin(a * 0.83) * dx;
    c.beginPath();
    c.moveTo(x - dx * 0.15, 0);
    c.bezierCurveTo(x + dx, -0.38 * h, x - dx * 0.25, -0.58 * h, x + offset + dx * 0.5, -h);
    c.bezierCurveTo(x + dx * 0.34, -0.5 * h, x + dx * 1.53, -0.4 * h, x + dx * 1.11, 0);
    c.fill();
    const f = (t * 0.74 + i * 0.478) % 1;
    glow(c, x + dx * 0.65 + offset, -height * f * 1.46, 2 + (i % 7) * (1 - f), '#ff801b');
  }
}

export function threads(c: Painter, from: Point, to: Point, red: boolean, time: number, flow?: number) {
  const len = Math.hypot(to.x - from.x, to.y - from.y);
  if (len < 5) return;
  c.save();
  c.translate(from.x, from.y);
  c.rotate(Math.atan2(to.y - from.y, to.x - from.x));
  const bend = Math.min(96, len * 0.17);
  const light = red ? '#ff204a' : '#bd8aff';
  const dark = red ? '#5b031a' : '#280759';
  for (let i = -1; i <= 1; i++) {
    const h = bend * (red ? 0.56 + i * 0.36 : -0.37 + i * 0.72) * (1 + 0.12 * Math.cos(time * 3 + i));
    const y = i * (red ? 8 : 22);
    c.beginPath();
    c.moveTo(0, y);
    c.quadraticCurveTo(len * 0.5, h * 2 + y, len, y);
    stroke(c, dark + '9c', i === 0 ? 5 : 2.3);
    stroke(c, i ? light + 'b7' : red ? '#ff375f' : '#f6d3ff', i === 0 ? 2.1 : 1);
    if (!i && red) {
      // Interlocking links, tangent to the centre thread.
      const n = Math.ceil(len / 16);
      for (let j = 1; j < n; j++) {
        const f = j / n;
        c.beginPath();
        c.ellipse(
          f * len,
          4 * h * f * (1 - f),
          9,
          j % 2 ? 4.2 : 1.6,
          Math.atan2(4 * h * (1 - 2 * f), len),
          0,
          tau
        );
        stroke(c, '#ffe0dcac', 1.2);
      }
    }
    for (let j = 0; j < 4; j++) {
      const f = flow === undefined ? (time * 0.24 + j * 0.25 + (i + 1) * 0.18) % 1 : clamp(flow * 2.35 - j * 0.11);
      glow(c, len * f, y + 4 * h * f * (1 - f), flow === undefined ? 5 + j : 23 - j * 3, light);
    }
  }
  c.restore();
}

function weather({ c, w, h, unit }: Stage, field: Field, t: number) {
  if (field.sky === 'wind') {
    const g = c.createLinearGradient(0, h, 0, 0);
    g.addColorStop(0, '#fc450524');
    g.addColorStop(0.74, '#ffda4b08');
    g.addColorStop(1, '#ff561923');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 38; i++) {
      const f = (t * (0.16 + 0.034 * (i % 4)) + 0.381966 * i) % 1;
      const x = w * (1.16 - 1.37 * f);
      const y = h * ((i * 0.647) % 1) - h * 0.128 * f + 32 * unit * Math.sin(i + f * 7);
      if (i % 3 === 0) {
        c.beginPath();
        c.moveTo(x, y);
        c.bezierCurveTo(x + w * 0.04, y + 2, x + w * 0.1, y + 33 * unit, x + w * 0.18, y + 22 * unit);
        stroke(c, '#ffdb92a3', 1.3 * unit);
      } else petal(c, x, y, i + t * 4, (3 + (i % 6)) * unit, i % 2 ? '#ffa730' : '#e95a2f');
    }
  }
  if (field.sky === 'storm') {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#13073594');
    g.addColorStop(0.8, '#100e3824');
    g.addColorStop(1, '#11254933');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const cycle = t % 5.3;
    if (cycle < 0.52) {
      c.save();
      c.translate(w * (0.15 + 0.7 * ((Math.floor(t / 5.3) * 0.386) % 1)), 0);
      c.rotate(1.86);
      c.globalAlpha = 0.58 * Math.sin((cycle / 0.52) * Math.PI);
      bolt(c, h * 0.45, Math.floor(cycle * 7));
      c.restore();
    }
    c.beginPath();
    for (let i = 0; i < 125; i++) {
      const y = ((i * 0.428 + t * (0.58 + (i % 4) * 0.053)) % 1) * h;
      const x = ((i * 0.618) % 1) * w - 0.21 * y + h * 0.1;
      c.moveTo(x, y);
      c.lineTo(x - 4 * unit, y + 19 * unit);
    }
    stroke(c, '#badbff66', unit);
  }
  if (field.sky === 'mist') {
    for (let i = 0; i < 10; i++) {
      const f = (i * 0.618 + t * (i % 2 ? 0.053 : 0.027)) % 1;
      c.save();
      c.translate(w * (1.65 * f - 0.32), h * (0.17 + i * 0.087) + 18 * Math.sin(t + i));
      c.scale(1, (h / w) * 0.24);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, w * 0.48);
      g.addColorStop(0, '#d2fbff55');
      g.addColorStop(1, '#94dbed00');
      c.fillStyle = g;
      c.fillRect(-w / 2, -w / 2, w, w);
      c.restore();
    }
  }
  if (field.dream) {
    const g = c.createRadialGradient(w / 2, h * 0.55, 0, w / 2, h * 0.55, Math.max(w, h) * 0.6);
    g.addColorStop(0, '#9824ef1c');
    g.addColorStop(0.77, '#430a7894');
    g.addColorStop(1, '#150132ab');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) {
      const y = (1 - ((t * (0.038 + (i % 3) * 0.017) + i * 0.39) % 1)) * h;
      butterfly(c, w * (0.5 + 0.45 * Math.sin(t * 0.33 + i * 8.2)), y, (5 + (i % 6)) * unit, i + t * 0.33, t + i);
    }
  }
}

export function atmosphere(stage: Stage, field: Field, t: number) {
  const { c, w, h, seats } = stage;
  c.save();
  c.beginPath();
  c.rect(0, 0, w, h);
  c.clip();
  weather(stage, field, t);
  c.restore();
  for (const line of field.bonds) {
    const a = seats.get(line.from),
      b = seats.get(line.to);
    if (!a || !b) continue;
    c.save();
    c.globalAlpha = 0.68;
    threads(c, a, b, line.kind === 'pact', t);
    c.restore();
  }
  for (const mark of field.runes) {
    const p = seats.get(mark.id);
    if (!p) continue;
    const r = p.radius;
    c.save();
    c.translate(p.x, p.y);
    if (mark.kind === 'mirror') {
      c.rotate(t * 0.39);
      halo(c, 0, 0, r * 1.19, '#bbfdff84', 1.25);
      const angle = mark.full ? tau : Math.PI;
      c.beginPath();
      c.arc(0, 0, r * 1.18, 0, angle);
      stroke(c, '#beffff', 2.3);
      glow(c, r * 1.18, 0, r * 0.34, '#7eefff');
    } else if (mark.kind === 'hunt') {
      c.rotate(0.25 * Math.sin(t));
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 2);
        c.beginPath();
        c.moveTo(-r * 0.23, -r);
        c.lineTo(0, -r * (0.72 + 0.11 * Math.sin(t * 4)));
        c.lineTo(r * 0.23, -r);
        c.fillStyle = '#073933';
        c.fill();
        stroke(c, '#5affd6', 2);
      }
      halo(c, 0, 0, r * 0.87, '#58eac4ad', 1);
    } else if (mark.kind === 'ember') {
      c.translate(-r, 1.15 * r);
      c.globalAlpha = 0.76;
      flames(c, 2 * r, 0.87 * r, t, 11);
    } else if (mark.kind === 'abyss') {
      c.translate(0, r * 0.87);
      c.scale(1, 0.33);
      c.rotate(t * 1.9);
      for (let i = 0; i < 4; i++) {
        c.rotate(1.54);
        c.beginPath();
        c.arc(0, 0, r * (1 + i * 0.08), 0, 1.46);
        stroke(c, '#da5afc', 4);
      }
    } else if (mark.kind === 'sleep') {
      for (let i = 0; i < 4; i++)
        butterfly(
          c,
          r * Math.sin(t + i * 1.5),
          r * Math.cos(t * 0.83 + i * 1.5),
          r * 0.17,
          i + 0.35 * Math.sin(t),
          t + i
        );
    } else {
      for (const sign of [-1, 1])
        for (let i = 0; i < 3; i++)
          petal(
            c,
            sign * r * (0.92 + i * 0.09),
            -r * (0.3 + i * 0.21 + 0.1 * Math.sin(t * 3)),
            sign * (0.8 + i * 0.24),
            r * 0.32,
            '#ffbf47'
          );
    }
    c.restore();
  }
}
