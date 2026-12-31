import type { GameEvent } from '../engine/types';
import { cardArt, skillArtOf, stamp, type Motif } from './motifs';
import { bolt, clamp, glow, petal, sparks, stroke, tau, type Painter, type Point } from './paint';

export type Impact = Exclude<GameEvent, { type: 'LOG' | 'VFX_SHOT' | 'DEATH' }>;

function ring(c: Painter, color: string, t: number, radius: number) {
  c.save();
  c.rotate(t * 2.2);
  for (let i = 0; i < 3; i++) {
    const a = i * tau / 3;
    c.beginPath();
    c.arc(0, 0, radius, a, a + 1.72);
    stroke(c, color + '4d', 7);
    stroke(c, color, 1.8);
    glow(c, radius * Math.cos(a), radius * Math.sin(a), 10, color);
  }
  c.restore();
}

function cast(c: Painter, icon: Motif, color: string, t: number, major: boolean) {
  const radius = (1 - (1-t) ** 4) * 89;
  if (major) ring(c, color, t, radius);
  if (icon === 'blossom' || icon === 'butterfly') {
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4 + t * 2;
      const r = radius * (.84 + (i % 5) * .11);
      petal(c, r * Math.cos(a), r * Math.sin(a) + 15*t, a * 4, 4 + i % 6, i % 2 ? '#ffe6e5' : color);
    }
  } else if (icon === 'stars') {
    const path = [[-85, 19], [-53, 34], [-38, 3], [-70, -12], [-38, 3], [0, -16], [31, -22], [78, -3]];
    c.beginPath();
    for (const [x, y] of path) { c.lineTo(x, y); glow(c, x, y, 11, color); }
    stroke(c, '#fff4b7', 1.4);
  } else {
    sparks(c, t, color, major ? 21 : 9, 108);
    if (!major) {
      c.translate(36 * t, 39 - t * 73);
      c.globalAlpha *= .66;
      stamp(c, icon, 92 * (.53 + .55 * clamp(t * 5)));
    }
  }
}

function damage(c: Painter, ev: Extract<Impact, { type: 'DAMAGE' }>, t: number) {
  if (ev.isHpLoss) {
    for (let i = 0; i < 10; i++) {
      petal(c, Math.sin(i * 7) * 52, -33 + t * 125 + i * 5, 1.4, 7, '#a03565');
    }
    return;
  }
  const fire = ev.element === 'fire', thunder = ev.element === 'thunder';
  const color = thunder ? '#bb8cff' : fire ? '#ff922b' : '#ff6843';
  if (ev.amount > 1) c.scale(1.15, 1.15);
  const k = 1 - (1 - t) ** 4;
  glow(c, 0, 0, 110 * (1 - t) + 2, color);
  sparks(c, t, color, 30, 143);
  if (fire) {
    stamp(c, 'flame', 152 + 72*k, 0, 10 - t * 47);
    for (let i = 0; i < 9; i++) {
      glow(c, 69 * Math.sin(i*12 + t*4), 48 - t * (128 + i*13), 16 - i, color);
    }
  } else if (thunder) {
    stamp(c, 'bolt', 168 + k * 40, 0, -23);
    c.translate(0,-230); c.rotate(Math.PI / 2);
    if (t < .45) bolt(c, 250, Math.floor(t * 20));
  } else {
    stamp(c, 'cut', 144 + 64 * k, 15 * k - 8, 10 - 18 * k);
    c.rotate(-.79);
    const x = -133 + 287 * clamp(t * 3.3);
    c.beginPath();
    c.moveTo(-139, 1); c.quadraticCurveTo(-20, -15, x, 0);
    stroke(c, '#d3321655', 16); stroke(c, '#fff0b6', 3.1 * (1 - t));
    glow(c, x, 0, 34 * (1 - t), '#ff4a26');
  }
}

export function impact(c: Painter, point: Point, ev: Impact, t: number, scale: number) {
  c.translate(point.x, point.y);
  c.scale(scale, scale);
  c.globalAlpha = clamp((1 - t) * 1.55);
  const k = 1 - (1 - t) ** 3;
  if (ev.type === 'DAMAGE') return damage(c, ev, t);
  if (ev.type === 'SKILL_CUTIN') {
    const [icon, color] = skillArtOf(ev.skillId);
    return cast(c, icon, color, t, ev.major);
  }
  if (ev.type === 'CARD_SHOWCASE') {
    const icon = cardArt[ev.effectiveName];
    if (icon) {
      c.globalAlpha *= clamp(t * 5);
      sparks(c, t, '#ffcb66', 10, 81);
      stamp(c, icon, 76 + k * 50, 15, 34 - k * 50);
    }
    return;
  }
  if (ev.type === 'HEAL') {
    for (let i = 0; i < 3; i++) {
      c.beginPath(); c.ellipse(0, 64 + i * 17 - k * 115, 64 + i * 5, 14, 0, 0, tau);
      stroke(c, '#90ffcba8', 2.6 - i * .7);
    }
    stamp(c, 'lotus', 75 + k * 102, 0, 41 - k * 51);
    for (let i = 0; i < 12; i++) {
      glow(c, Math.sin(i * 2.4) * 59, i * 9 - t * 157, 5 + i % 6, '#7affa1');
    }
    return;
  }
  if (ev.type === 'JUDGE') {
    ring(c, ev.passed ? '#ffe285' : '#d399ff', t, 54 + k*26);
    c.rotate(t * 2.2);
    stamp(c, 'bagua', 145);
    return;
  }
  if (ev.outcome === 'dodge') {
    for (let i = 0; i < 5; i++) {
      const x = k * 183 - 127 - i * 4;
      c.beginPath(); c.moveTo(x - 54, i * 12 - 22);
      c.quadraticCurveTo(x + 42, i * 12 - 19, x + 80, i * 12 - 63);
      stroke(c, '#5ecef455', 9); stroke(c, i % 2 ? '#8affff' : '#ffffff', 2.3);
    }
    c.rotate(-k * 3); stamp(c, 'wind', 121 + k * 55);
  } else if (ev.outcome === 'guard') {
    sparks(c, t, '#ffcd5e'); ring(c, '#ffda80', t, 62 + k * 27);
    stamp(c, 'shield', 112 + k * 40);
  } else {
    sparks(c, t, '#c5a3ff', 25, 135);
    stamp(c, 'shatter', 85 + 151 * k);
  }
}
