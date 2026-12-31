import type { GameEvent } from '../engine/types';
import type { Stage } from './atmosphere';
import { flames, halo } from './atmosphere';
import { clamp, glow, sparks, stroke, tau } from './paint';
import type { Cue } from './field';
import { flightDelay, impactDelay } from './timing';

function fragments(stage: Stage, cue: Cue, t: number) {
  const { seats, c } = stage;
  const seat = seats.get(cue.to)!;
  const { face, radius: r } = seat;
  const fade = clamp((1 - t) * 1.72);
  c.translate(seat.x, seat.y);
  c.globalAlpha *= fade;
  for (let i = 0; i < 21; i++) {
    c.save();
    const angle = (i * tau) / 21,
      next = ((i + 1) * tau) / 21;
    const radius = (1 - (1 - t) ** 2) * r * (0.4 + (i % 7) * 0.17);
    c.translate(Math.cos(angle) * radius, Math.sin(angle) * radius + t * t * r * 2);
    c.rotate(Math.sin(i * 6.75) * t * 1.4);
    c.beginPath();
    c.moveTo(0, 0);
    for (const a of [angle, next]) c.lineTo(Math.cos(a) * r * 1.6, Math.sin(a) * r * 1.6);
    c.closePath();
    c.clip();
    if (face?.complete && face.naturalWidth) {
      const w = face.naturalWidth,
        h = face.naturalHeight;
      const sw = Math.min(w, h / 1.16),
        sh = Math.min(h, w * 1.16);
      c.drawImage(face, (w - sw) * 0.5, (h - sh) * 0.34, sw, sh, -r, -r * 1.16, r * 2, r * 2.32);
    } else {
      c.fillStyle = '#8d654e';
      c.fillRect(-r, -r, r * 2, r * 2);
    }
    stroke(c, '#ffe4bd', 1.6);
    c.restore();
  }
  sparks(c, t, '#feb98c', 25, r * 2);
}

export function reaction(stage: Stage, cue: Cue, t: number) {
  const { c, unit, seats } = stage;
  const a = seats.get(cue.from)!,
    b = seats.get(cue.to)!;
  const k = cue.kind;
  if (k === 'shatter') return fragments(stage, cue, t);
  const center = k === 'draw' || k === 'charge' ? a : b;
  c.translate(center.x, center.y);
  const r = center.radius;
  c.globalAlpha *= clamp((1 - t) * 2.5);
  if (k === 'burn') {
    c.translate(-r, r * 1.1);
    flames(c, r * 2, r * 2.8 * (1 - t * 0.67), t * 2, 14);
  } else if (k === 'charge') {
    c.rotate(t * 2.5);
    for (let i = 0; i < 26; i++) {
      const progress = clamp(t * 1.38 - (i % 6) * 0.065);
      c.rotate(2.391);
      const x = (1 - progress) * 2.14 * r;
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + r * 0.3, 0);
      stroke(c, '#ffca63', 1 + (i % 3));
    }
    glow(c, 0, 0, r * (0.2 + t), '#ff6122');
  } else if (k === 'heavy') {
    const p = 1 - (1 - t) ** 4;
    for (let i = 0; i < 19; i++) {
      c.rotate(2.4);
      const span = r * (1.43 + (i % 6) * 0.34);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(span * 0.33 * p, 0);
      c.lineTo(span * 0.52 * p, -r * 0.18);
      c.lineTo(span * p, r * 0.23);
      stroke(c, '#702910aa', 4.7);
      stroke(c, '#ffe7ad', 1.7);
    }
    halo(c, 0, 0, r * 2.56 * p, '#ffe1a688', 4 * (1 - t));
    glow(c, 0, 0, r * (1.8 - t), '#ff8e0c');
  } else {
    const dodge = k === 'miss';
    if (dodge) {
      const face = b.face;
      if (face?.complete && face.naturalWidth) {
        for (let j = 0; j < 3; j++) {
          c.save();
          c.globalAlpha *= 0.29;
          c.drawImage(face, r * (-0.8 + 0.33 * j + 0.41 * t), -r * 1.18, 1.83 * r, r * 2.16);
          c.restore();
        }
      }
    }
    c.rotate(dodge ? -0.95 : Math.atan2(b.y - a.y, b.x - a.x));
    c.scale(unit, unit);
    const x = clamp((t - (dodge ? 0.15 : 0)) * 2.3) * 229 - 119;
    c.beginPath();
    c.moveTo(x - 138, 29);
    c.quadraticCurveTo(x - 22, -19, x + 65, -8);
    c.quadraticCurveTo(x - 63, -14, x - 138, 29);
    c.fillStyle = dodge ? '#dbffff' : '#fff2c2';
    c.fill();
    stroke(c, dodge ? '#65fdff' : '#ffaf3a', 2);
    glow(c, x + 37, -8, 25, dodge ? '#87ffe7' : '#ff9223');
  }
}

export function reactSeats(root: HTMLElement, events: GameEvent[], speed: number) {
  const animations: Animation[] = [];
  function motion(el: Element | null, frames: Keyframe[], duration: number, delay: number) {
    if (el?.animate) animations.push(el.animate(frames, { duration: duration / speed, delay, easing: 'linear' }));
  }
  for (const e of events) {
    const id =
      e.type === 'VFX_SHOT'
        ? e.fromId
        : e.type === 'DEATH'
          ? e.playerId
          : e.type === 'SKILL_CUTIN'
            ? e.actorId
            : 'targetId' in e
              ? e.targetId
              : undefined;
    if (!id) continue;
    const seat = root.querySelector('[data-seat-id="' + id + '"]');
    if (!seat) continue;
    const fighter = seat.querySelector('.fighter');
    const when = impactDelay(events, id, speed, e);
    if (e.type === 'VFX_SHOT' && ['spear', 'slash', 'fire', 'thunder', 'fang', 'phoenix'].includes(e.style)) {
      const target = root.querySelector('[data-seat-id="' + e.toId + '"]')?.getBoundingClientRect();
      const from = seat.getBoundingClientRect();
      if (!target) continue;
      const side = Math.sign(target.left - from.left);
      const up = Math.sign(target.top - from.top);
      motion(
        fighter,
        [
          { transform: 'none' },
          { offset: 0.19, transform: 'scale(1.11) translate(' + -side * 4 + '%, 3%)' },
          {
            offset: 0.45,
            transform: 'scale(1.22) translate(' + side * 7 + '%,' + up * 6 + '%) rotate(' + side * 4 + 'deg)',
          },
          { transform: 'none' },
        ],
        406,
        flightDelay(events, e, speed)
      );
    } else if (e.type === 'DAMAGE' && !e.isHpLoss) {
      const hit = { transform: 'translate(5%, 3%) rotate(4deg) scale(.95)', filter: 'brightness(1.86) sepia(.7)' };
      motion(
        seat,
        [
          { transform: 'none', filter: 'none' },
          { offset: 0.085, ...hit },
          { offset: e.charged ? 0.255 : 0.1, ...hit },
          { offset: 0.4, transform: 'translate(-4%, -2%) rotate(-3deg)' },
          { offset: 0.68, transform: 'translateX(1.2%)' },
          { transform: 'none', filter: 'none' },
        ],
        470,
        when
      );
      if (e.charged)
        motion(
          root.querySelector('.arena'),
          [
            {},
            { transform: 'translate(5px,3px)', offset: 0.17 },
            { transform: 'translate(5px,3px)', offset: 0.37 },
            { transform: 'translate(-5px,-3px)' },
            { transform: 'translate(3px,-1px)' },
            { transform: 'translate(-2px,1px)' },
            { transform: 'none' },
          ],
          400,
          when
        );
    } else if (e.type === 'DEFENSE' && e.outcome === 'dodge') {
      motion(
        fighter,
        [
          { transform: 'none' },
          { offset: 0.18, transform: 'translateX(-31%) skewX(9deg) rotate(-9deg)', opacity: 0.46 },
          { offset: 0.43, transform: 'translateX(-39%) scaleX(.78) rotate(-12deg)', opacity: 0.64 },
          { offset: 0.72, transform: 'translateX(3%) scale(1.11) rotate(3deg)' },
          { transform: 'none' },
        ],
        510,
        when
      );
    } else if (e.type === 'DEATH') {
      motion(
        fighter,
        [
          { filter: 'grayscale(0)', opacity: 1 },
          { offset: 0.45, filter: 'grayscale(1)', opacity: 0.08 },
          { opacity: 1, filter: 'grayscale(1) brightness(.53)' },
        ],
        1330,
        when
      );
    } else if (e.type === 'HEAL') {
      motion(
        fighter,
        [{ filter: 'none' }, { filter: 'brightness(1.38) saturate(1.6)' }, { filter: 'none' }],
        510,
        when
      );
    }
  }
  return animations;
}
