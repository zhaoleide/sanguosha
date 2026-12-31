import type { VfxShotStyle } from '../engine/types';
import { mythShot } from './mythShots';
import { stamp } from './motifs';
import { bolt, clamp, colors, glow, petal, stroke, type Painter, type Point } from './paint';
import { arrival, shotDuration } from './timing';

export const trailDuration = shotDuration + 190;

// All paths run along the X axis from the origin to the recipient, in
// seat-relative units. Reproject at render time on rotation or resizing.
export function shot(c: Painter, a: Point, b: Point, style: VfxShotStyle, t: number, scale: number) {
  const distance = Math.hypot(b.x - a.x, b.y - a.y) / scale;
  if (distance < 1) return;
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  c.translate(a.x, a.y);
  c.rotate(angle);
  c.scale(scale, scale);
  const contact = shotDuration * arrival / trailDuration;
  const u = clamp(t / contact);
  const fade = clamp((t - contact) / (1 - contact));
  const color = colors[style];
  const tip = u * distance;
  c.globalAlpha = 1 - fade;

  if (style === 'blood' || style === 'strings' || style === 'halberd' || style === 'phoenix' ||
      style === 'abyss' || style === 'tide' || style === 'constellation' || style === 'fang') {
    mythShot(c, style, tip, t, fade);
    return;
  }
  if (style === 'arrows' || style === 'stampede') {
    volley(c, style, u, fade, angle, distance);
    return;
  }

  const arc = style === 'spear' || style === 'thunder' ? 0 :
    Math.min(distance * .17, 108) * (style === 'steal' || style === 'redirect' ? -1 : 1);
  const curve = (p: number) => -Math.sin(Math.PI * p) * arc;
  if (style === 'thunder') {
    bolt(c, tip, Math.floor(t * 16));
  } else {
    const start = Math.max(0, u - .83 * (1 - fade));
    const body = c.createLinearGradient(distance * start, 0, tip + .01, 0);
    body.addColorStop(0, color + '00');
    body.addColorStop(.55, color + '62');
    body.addColorStop(.94, color);
    body.addColorStop(1, '#fffbe2');
    const width = style === 'fire' ? 42 : style === 'spear' ? 21 : 15;
    for (let pass = 0; pass < 3; pass++) {
      c.beginPath();
      for (let i = 0; i <= 22; i++) {
        const q = i / 22;
        const p = start + (u - start) * q;
        const wobble = (pass - 1) * Math.sin(q * 7 - t * 10) * (1-q) * 39;
        c.lineTo(distance * p, curve(p) + wobble);
      }
      c.lineWidth = pass === 1 ? width : 2.8;
      c.strokeStyle = body;
      c.stroke();
      if (pass === 1) stroke(c, '#fffbe6af', 2.2);
    }

    for (let i = 0; i < 19; i++) {
      const p = u - ((i * .057 + fade * .22) % 1) * .68;
      if (p <= 0) continue;
      const x = p * distance;
      const y = curve(p) + Math.sin(6.7 * i + 7 * t) * (10 + (i % 4) * 9);
      if (style === 'petals') {
        petal(c, x, y, i + t * 7, 4 + i % 7, i % 2 ? color : '#ffdfec');
      } else if (style === 'fire') {
        glow(c, x, y, 30 - i, i % 2 ? '#ff4409' : '#ffab33');
      } else {
        c.beginPath(); c.moveTo(x - 12, y); c.lineTo(x, y - 1.8);
        stroke(c, i % 2 ? color : '#fff4c7', 1 + i % 3);
      }
    }
  }

  c.translate(tip, curve(u));
  c.rotate(Math.atan(-Math.PI * arc * Math.cos(Math.PI * u) / distance));
  glow(c, 0, 0, 41, color);
  if (style === 'spear') {
    c.save();
    if (Math.cos(angle) < 0) c.scale(1, -1);
    stamp(c, 'dragon', 151, -69, -10);
    c.restore();
    c.beginPath();
    c.moveTo(26, 0); c.lineTo(-62, -10); c.lineTo(-48, 0); c.lineTo(-62, 10);
    c.closePath();
    c.fillStyle = '#e6ffff'; c.fill(); stroke(c, '#79dfff', 2);
  } else if (style === 'slash') {
    c.rotate(.7); stamp(c, 'cut', 126);
  } else if (style === 'fire') {
    c.rotate(Math.PI / 2); stamp(c, 'flame', 142, 0, 26);
  } else if (style === 'petals') {
    stamp(c, 'blossom', 137, -18);
  } else if (style === 'thunder') {
    stamp(c, 'bolt', 102);
  } else {
    c.rotate(-angle);
    const symbol = { heal: 'lotus', gift: 'scroll', steal: 'wind', redirect: 'wave', duel: 'clash', trick: 'bagua' } as const;
    stamp(c, symbol[style], 107);
  }
}

function volley(c: Painter, style: 'arrows' | 'stampede', u: number, fade: number, angle: number, d: number) {
  if (style === 'stampede') {
    for (let i = 0; i < 23; i++) {
      const x = d * u - i * 10;
      if (x <= 0) break;
      const y = Math.sin(i * 8) * (9 + i * 1.3);
      const r = 14 + (i % 7) * 3;
      const dust = c.createRadialGradient(x, y, 0, x, y, r);
      dust.addColorStop(0, '#ffc77685'); dust.addColorStop(1, '#bf854400');
      c.fillStyle = dust; c.fillRect(x - r, y - r, r * 2, r * 2);
      c.fillStyle = i % 2 ? '#ffdda1' : '#703613';
      c.fillRect(x, y * 1.7, 2 + i % 4, 2 + i % 3);
    }
    c.translate(d * u, Math.sin(u * 17) * 8);
    c.rotate(-angle + Math.sin(u * 13) * .09);
    stamp(c, 'elephant', 93 + u * 58 - fade * 24);
    return;
  }
  for (let i = -2; i <= 2; i++) {
    const q = clamp(u * 1.18 - Math.abs(i) * .09);
    if (!q) continue;
    c.save();
    c.translate(q * d, i * 10 - (40 - i * 18) * Math.sin(q * Math.PI));
    c.rotate(-.26 * Math.cos(q * Math.PI));
    c.beginPath(); c.moveTo(-136,0); c.lineTo(0,0); stroke(c, '#ff942250', 10);
    stroke(c, '#ffe9ae', 2.3);
    c.beginPath(); c.moveTo(-16, -6); c.lineTo(8,0); c.lineTo(-16,6);
    c.lineTo(-11,0); c.closePath();
    c.fillStyle = '#fffcde'; c.fill();
    glow(c, 0, 0, 12, '#ffbd51');
    c.restore();
  }
}
