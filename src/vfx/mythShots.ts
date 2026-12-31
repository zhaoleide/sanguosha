import { bolt, colors, glow, petal, stroke, tau, type Painter } from './paint';

export type MythShot = 'blood' | 'strings' | 'halberd' | 'phoenix' | 'abyss' | 'tide' | 'constellation' | 'fang';

// Each effect is drawn in the projectile's local frame. The tip reaches the
// seat exactly at contact, even for very short paths on a portrait phone.
export function mythShot(c: Painter, style: MythShot, tip: number, t: number, fade: number) {
  const color = colors[style];
  const tail = tip * fade;
  const span = tip - tail;
  const light = c.createLinearGradient(tail, 0, tip + .01, 0);
  light.addColorStop(0, color + '00');
  light.addColorStop(.55, color + 'c0');
  light.addColorStop(1, '#fff9da');

  if (style === 'constellation') {
    const heights = [0, -19, -8, 24, 10, -24, 0];
    c.beginPath();
    heights.forEach((h, i) => c.lineTo(tail + span * i / 6, h * Math.min(1, span / 150)));
    stroke(c, color + '45', 8);
    stroke(c, '#dbeaff', 1.5);
    heights.forEach((h, i) => {
      const x = tail + span * i / 6, y = h * Math.min(1, span / 150);
      const r = 9 + 5 * Math.cos(t * 10 - i);
      glow(c, x, y, r * 1.5, color);
      c.beginPath();
      c.moveTo(x - r, y); c.lineTo(x + r, y);
      c.moveTo(x, y - r); c.lineTo(x, y + r);
      stroke(c, '#fffce2', 1.7);
    });
    return;
  }

  if (style === 'halberd') {
    c.translate(tail, 0);
    bolt(c, span, Math.floor(t * 17));
    c.translate(span, 0);
    glow(c, -23, 0, 50, color);
    c.beginPath();
    c.moveTo(-142, 0); c.lineTo(0, 0);
    stroke(c, '#b3590b', 6); stroke(c, '#ffeca5', 2.5);
    for (const sign of [-1, 1]) {
      c.save(); c.scale(1, sign);
      c.beginPath();
      c.moveTo(12, 0); c.lineTo(-51, 9); c.lineTo(-48, 18);
      c.quadraticCurveTo(-27, 24, -12, 19);
      c.quadraticCurveTo(-49, 55, -85, 13);
      c.lineTo(-61, 16); c.lineTo(-60, 3);
      c.lineTo(-78, 0); c.closePath();
      c.fillStyle = '#ffe589'; c.fill();
      stroke(c, '#fffcda', 2);
      c.restore();
    }
    return;
  }

  const binding = style === 'blood' || style === 'strings';
  const wave = style === 'tide' || style === 'abyss';
  const count = binding ? (style === 'strings' ? 5 : 2) : 3;
  for (let i = 0; i < count; i++) {
    const offset = (i / (count - 1) - .5) * 2;
    c.beginPath();
    for (let k = 0; k <= 36; k++) {
      const q = k / 36, envelope = Math.sin(Math.PI * q);
      const swing = Math.sin(q * 11 - t * 14 + i * 1.9);
      const y = style === 'strings' ? offset * (18 + 42 * envelope * (1 - t)) + swing * 2
        : style === 'blood' ? offset * Math.sin(q * tau * 1.5) * 20
        : wave ? (swing * 24 + offset * 9) * envelope
        : (offset * 26 + swing * 6) * (1 - q);
      c.lineTo(tail + span * q, y * Math.min(1, span / 110));
    }
    stroke(c, color + '42', binding ? 6 : 15);
    c.strokeStyle = light;
    c.lineWidth = binding ? 1.9 : i === 1 ? 7 : 3;
    c.stroke();
  }
  c.translate(tip, 0);
  glow(c, 0, 0, 34, color);
  if (binding) {
    const radius = style === 'blood' ? 24 + 6 * Math.sin(14 * t) : 18;
    c.rotate(t * 2);
    c.beginPath();
    c.ellipse(0, 0, radius * .7, radius, 0, 0, tau);
    stroke(c, color, 5); stroke(c, '#ffe7ff', 1.4);
    for (let i = 0; i < 4; i++) {
      glow(c, 0, radius, 10, color);
      c.rotate(Math.PI / 2);
    }
  } else if (wave) {
    // A rising crest opens outwards, the abyss contracts inwards.
    const r = style === 'tide' ? 21 + 39 * t : 55 - 33 * t;
    for (let i = 0; i < 3; i++) {
      c.rotate(tau / 3);
      c.beginPath();
      c.arc(0, 0, r, t * 6, t * 6 + 1.42);
      stroke(c, color + '80', 9);
      stroke(c, '#fffdf9', 2);
      glow(c, r * Math.cos(t * 6), r * Math.sin(t * 6), 12, color);
    }
  } else {
    for (const sign of [-1, 1]) {
      c.save(); c.scale(1, sign);
      if (style === 'phoenix') {
        const sweep = Math.sin(t * 14);
        c.scale(1, .7 + .29 * sweep);
        for (let i = 0; i < 7; i++) {
          const angle = .54 + .136 * i + .2 * sweep;
          const r = 39 + i * 4;
          petal(c, -Math.cos(angle) * r, Math.sin(angle) * r, -angle, r, i % 2 ? '#ffdb66' : '#ff621e');
        }
      } else {
        c.rotate(.48 * Math.max(0, Math.cos(t * 3)));
        c.beginPath(); c.moveTo(-74, 5);
        c.quadraticCurveTo(-45, 43, 10, 14);
        c.lineTo(4, 0); c.lineTo(-6, 12); c.lineTo(-19, 3);
        c.lineTo(-22, 14); c.lineTo(-37, 7); c.lineTo(-42, 17);
        c.closePath();
        c.fillStyle = '#107552'; c.fill(); stroke(c, '#83ffcf', 2.5);
      }
      c.restore();
    }
  }
}
