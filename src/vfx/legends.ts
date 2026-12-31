import { butterfly, flames, halo, threads, type Stage } from './atmosphere';
import { bolt, clamp, glow, petal, sparks, stroke, tau, type Painter, type Point } from './paint';
import type { Cue } from './field';

function polygon(c: Painter, points: number[], fill: string, edge = '#ffefbf', width = 1.4) {
  c.beginPath();
  for (let j = 0; j < points.length; j += 2) c.lineTo(points[j], points[j + 1]);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  stroke(c, edge, width);
}

// Each shard keeps its sector of the original moon. The ring of hour marks
// turns backwards as the fragments meet a second time.
function moon(c: Painter, r: number, t: number, reverse: boolean, blood: boolean) {
  const split = reverse ? Math.sin(Math.PI * clamp((t - 0.13) * 1.53)) : 0;
  const edge = blood ? '#ff658a' : '#e1ffff';
  const rim = blood ? '#a00539' : '#63ddff';
  glow(c, 0, 0, r * 1.72, rim);
  c.rotate(t * (reverse ? -2.7 : 0.65));
  for (let i = 0; i < 48; i++) {
    c.rotate(tau / 48);
    c.beginPath();
    c.moveTo(0, -r * 1.22);
    c.lineTo(0, -r * (i % 4 ? 1.17 : 1.04));
    stroke(c, edge, i % 4 ? 1 : 3);
    if (!(i % 4)) glow(c, 0, -r * 1.22, 5, rim);
  }
  const light = c.createRadialGradient(-r * 0.2, -r * 0.14, 0, 0, 0, r);
  light.addColorStop(0, blood ? '#3e0326' : '#fefbe1');
  light.addColorStop(0.73, blood ? '#91093d' : '#bceaf9');
  light.addColorStop(1, rim);
  const n = 18;
  for (let i = 0; i < n; i++) {
    c.save();
    c.rotate((i * tau) / n);
    c.translate(r * split * (0.25 + (i % 5) * 0.54), 0);
    c.rotate(split * (i % 2 ? -1 : 1) * 0.85);
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, r, 0, tau / n + 0.008);
    c.closePath();
    c.fillStyle = light;
    c.fill();
    stroke(c, edge, reverse ? 1.4 : 0.35);
    c.restore();
  }
  for (let i = 0; i < 3; i++) halo(c, 0, 0, r * (1 + i * 0.13), edge, 1.55 - i * 0.32);
  if (blood) {
    for (let i = 0; i < 7; i++) {
      c.rotate(tau / 7);
      polygon(c, [-r * 0.1, -r * 0.77, 0, -r * 0.21, r * 0.1, -r * 0.77, 0, -r * 0.58], '#500428', '#ff9ca8');
    }
  }
}

// A broad crescent on each side of the spear and a counterweighted shaft.
// Its local origin is the point of contact, with the shaft pointing up.
function halberd(c: Painter, scale: number, ghost: boolean) {
  c.save();
  c.scale(scale, scale);
  c.beginPath();
  c.moveTo(0, -249);
  c.lineTo(0, -41);
  stroke(c, '#884011', 11);
  stroke(c, '#ffe48d', 7);
  stroke(c, '#ffffe4', 2.3);
  polygon(c, [0, 0, -11, -53, -5, -79, 0, -104, 5, -79, 11, -53], ghost ? '#ffb539' : '#fff9de', '#ffd45e', 2);
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    c.beginPath();
    c.moveTo(4, -50);
    c.bezierCurveTo(19, -46, 30, -35, 33, -23);
    c.bezierCurveTo(35, -56, 52, -86, 17, -115);
    c.bezierCurveTo(37, -75, 24, -70, 4, -69);
    c.fillStyle = ghost ? '#cb6116' : '#eebd54';
    c.fill();
    stroke(c, '#fff2b6', 2);
    c.restore();
  }
  glow(c, 0, -66, 17, '#ff8c08');
  c.restore();
}

function sixArms(c: Painter, t: number, r: number) {
  c.save();
  c.scale(r / 137, r / 137);
  c.translate(0, -12 * Math.sin(t * 3.14));
  const gold = '#ffdf87',
    armor = '#712710';
  const open = 1 - (1 - clamp(t * 3.4)) ** 4;
  glow(c, 0, 0, 172, '#f79c22');
  halo(c, 0, 0, 123, gold, 1.6);
  halo(c, 0, 0, 129, gold, 3);
  c.save();
  c.rotate(t * 0.67);
  for (let i = 0; i < 32; i++) {
    c.rotate(tau / 32);
    polygon(c, [-6, -132, 0, i % 4 ? -143 : -164, 6, -132, 0, -135], '#db7e28', gold, 1.2);
  }
  c.restore();
  for (let i = 0; i < 3; i++)
    for (const sign of [-1, 1]) {
      c.save();
      c.scale(sign, 1);
      c.translate(20, 6 + i * 10);
      c.rotate(-1.15 + open * (i * 0.65 + 0.34) + Math.sin(t * 8 + i) * 0.052);
      const arm = 46 + 34 * open;
      polygon(c, [0, -17, arm, -10, arm + 5, 8, 0, 15], armor, gold, 2.4);
      c.translate(arm, 0);
      c.rotate(-0.75 + open * 0.38);
      polygon(c, [-7, -14, 15, -19, 52, -7, 55, 6, 14, 15, -7, 11], armor, gold, 2.1);
      c.translate(54, 0);
      c.rotate(Math.PI / 2 + (i - 1) * 0.29);
      halberd(c, 0.68, true);
      halo(c, 0, -4, 9, gold, 4);
      c.restore();
    }
  polygon(c, [-43, 111, -36, 61, -57, 17, -42, -17, -18, -23, 18, -23, 42, -17, 57, 17, 36, 61, 43, 111], armor);
  for (const sign of [-1, 1]) {
    c.save();
    c.scale(sign, 1);
    polygon(c, [6, 4, 60, -26, 52, 12, 10, 37], '#b04f15', gold, 3);
    polygon(c, [10, -44, 22, -88, 33, -54, 53, -83, 39, -33, 19, -26], armor, gold, 2.2);
    c.restore();
  }
  polygon(c, [-26, -45, 0, -80, 26, -45, 20, -8, 0, 9, -20, -8], '#481713', gold, 2.8);
  polygon(c, [-31, -52, 0, -42, 31, -52, 0, -23], armor, gold);
  for (const sign of [-1, 1]) glow(c, sign * 10, -23, 8, '#ff6126');
  glow(c, 0, 21, 14, '#f84900');
  c.restore();
}

function dragon(c: Painter, a: Point, b: Point, t: number, unit: number, bone: boolean) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  const tHead = clamp(t * (bone ? 1.65 : 2.72));
  const accent = bone ? '#46ffd4' : '#97eaff';
  const shadow = bone ? '#0a483f' : '#1159b0';
  const node = (f: number) => {
    const sweep = Math.min(d * 0.21, unit * (bone ? 163 : 112)) * Math.sin(f * Math.PI) * Math.sin(f * 6 - t * 9);
    return {
      x: a.x + dx * f - (sweep * dy) / d,
      y: a.y + dy * f + (sweep * dx) / d - (bone ? Math.sin(f * Math.PI) * unit * 98 : 0),
    };
  };
  const trail = 1 - 0.91 * t * t;
  // Continuous tapered brush strokes form the spine, with trailing filaments
  // and ridges. Exposed vertebrae belong only to the awakened bone dragon.
  for (let band = -2; band <= 2; band++) {
    const edge = band !== 0;
    c.beginPath();
    for (let i = 64; i >= 0; i--) {
      const f = tHead - (i / 70) * trail;
      if (f < 0) continue;
      const cur = node(f),
        last = node(f - 0.009);
      const theta = Math.atan2(cur.y - last.y, cur.x - last.x);
      const width = unit * (1 - i / 70);
      const off = band * width * 11 + Math.sin(i * 0.26 + t * 8) * unit * band * 3;
      c.lineTo(cur.x - Math.sin(theta) * off, cur.y + Math.cos(theta) * off);
    }
    if (!edge) {
      stroke(c, shadow + '5a', unit * 54);
      stroke(c, accent + '44', unit * 37);
      stroke(c, bone ? '#174539' : '#a8e6ff', unit * 15);
    }
    stroke(c, edge ? accent : '#f8fffa', edge ? unit * 2.1 : unit * 5);
  }
  for (let i = 30; i >= 0; i--) {
    const f = tHead - (i / 33) * (1 - 0.91 * t * t);
    if (f < 0) continue;
    const n = node(f),
      p = node(f - 0.016),
      width = unit * (1 - i / 34);
    c.save();
    c.translate(n.x, n.y);
    c.rotate(Math.atan2(n.y - p.y, n.x - p.x));
    c.scale(width, width);
    if (i > 0) {
      if (!bone) {
        const taper = Math.min(1, 4 * t);
        for (let j = -1; j < 2; j += 2) {
          c.beginPath();
          c.moveTo(0, 0);
          c.quadraticCurveTo(-12, j * 22, -(24 + 17 * Math.sin(i + t * 6)) * taper, j * 17);
          c.quadraticCurveTo(-15, j * 8, 0, 0);
          c.fillStyle = i % 3 ? '#e7fcff9e' : '#77eaffdb';
          c.fill();
        }
      } else if (i % 2 === 0) {
        for (const s of [-1, 1]) {
          c.save();
          c.scale(1, s);
          polygon(c, [-11, 0, 1, 5, -16, 22, -30, bone ? 36 : 21, -18, 12], '#ebfec8', shadow, 1);
          c.restore();
        }
      }
    } else {
      glow(c, 1, 0, 65, accent);
      c.scale(1.12, 1.12);
      for (let j = 0; j < 11; j++) {
        const y = (j - 5) * 6.3;
        c.beginPath();
        c.moveTo(0, 0);
        c.bezierCurveTo(-18, y, -54, y + 17 * Math.sin(j * 1.2 + t * 9), -95 + 18 * Math.sin(j * 4), y * 1.5);
        stroke(c, accent + 'af', 3);
        stroke(c, '#f2fffac5', 1.1);
      }
      for (const s of [-1, 1]) {
        c.save();
        c.scale(1, s);
        polygon(c, [7, -10, -16, -39, -42, -50, -28, -36, -55, -30, -28, -28, -8, -10], '#ffffe8', shadow, 2);
        polygon(
          c,
          [0, 0, -51, -12, -22, -13, -36, -28, 4, -19, 24, -10, 41, -10, 48, -4, 43, 1],
          bone ? '#efffe3' : '#c3ebff',
          shadow,
          2
        );
        polygon(c, [7, -6, -8, -14, 14, -10], bone ? '#21ffbb' : '#007dff', shadow, 1.4);
        c.beginPath();
        c.moveTo(38, -6);
        c.bezierCurveTo(23, -19, -44, -37, -86, -16 + Math.sin(t * 13) * 32);
        stroke(c, '#f6ffff', 2.3);
        c.restore();
      }
      polygon(c, [14, 1, 15, 15, 22, 1, 30, 1, 34, 10, 36, 0], '#ffffff', shadow, 1);
    }
    c.restore();
  }
}

function phoenix(c: Painter, t: number, r: number, rebirth: boolean) {
  const flap = Math.sin(t * 8.9);
  c.save();
  c.scale(r / 150, r / 150);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    for (let i = 0; i < 12; i++) {
      c.save();
      c.rotate(-0.54 + i * 0.098 + 0.37 * flap);
      const y = -46 + i * 7;
      c.beginPath();
      c.moveTo(0, 2);
      c.bezierCurveTo(72, -99, 127, -22, 204 - i * 8, y - 49);
      c.quadraticCurveTo(117 - i * 3, y + 22, 0, 29);
      c.fillStyle = i % 2 ? '#e74c0bd8' : '#ffcc4fc9';
      c.fill();
      stroke(c, '#fff1a9', 1.4);
      c.restore();
    }
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(0, 14);
      c.bezierCurveTo(100 - i * 32, 75, -62 + Math.sin(i + t * 9) * 50, 125, 40 + i * 18, 200 + i * 15);
      c.bezierCurveTo(10 + i * 11, 89, 95 - i * 31, 52, 0, 27);
      c.fillStyle = i % 2 ? '#ffd747' : '#f7670b';
      c.fill();
      stroke(c, '#ffef90', 2);
    }
    c.restore();
  }
  polygon(c, [0, 63, -21, 7, -9, -41, -4, -77, 6, -54, 33, -41, 10, -38, 19, 6], '#fff3a9', '#ffeea5', 2);
  glow(c, 0, 0, 60, '#ff5d16');
  for (let i = 0; i < 35; i++) {
    const f = rebirth ? 1 - clamp(t * 1.7) : t;
    const angle = i * 2.39 + f * 3;
    const d = 30 + f * (137 + (i % 5) * 25);
    petal(c, Math.cos(angle) * d, Math.sin(angle) * d + f * 36, angle, 2 + (i % 5), i % 3 ? '#ffbb45' : '#fff3ce');
  }
  c.restore();
}

function pool(c: Painter, abyss: boolean, t: number, r: number) {
  c.save();
  c.scale(1, 0.41);
  if (abyss) {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, '#060116');
    g.addColorStop(0.45, '#18042a');
    g.addColorStop(0.79, '#8924caad');
    g.addColorStop(1, '#40007300');
    c.fillStyle = g;
    c.fillRect(-r, -r, r * 2, r * 2);
  }
  for (let i = 0; i < 14; i++) {
    const cycle = (t * 1.45 + i * 0.43) % 1;
    const radius = r * (abyss ? 1 - cycle : cycle);
    const a = i * 2.4 + t * (abyss ? 6 : -4);
    c.beginPath();
    c.arc(0, 0, radius, a, a + 2.32);
    stroke(c, abyss ? '#fd83ebc0' : '#8ff8f0c0', 1 + (i % 5) * 0.9);
    glow(c, radius * Math.cos(a), radius * Math.sin(a), r * 0.047, abyss ? '#f555ff' : '#55f9ef');
  }
  c.restore();
}

function river(c: Painter, a: Point, b: Point, t: number, r: number) {
  for (let i = 0; i < 10; i++) {
    const f = clamp(t * 2 - i * 0.07);
    const x = a.x + (b.x - a.x) * f,
      y = a.y + (b.y - a.y) * f - Math.sin(f * Math.PI) * r * 0.76;
    if (!i) {
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - r * 1.53, b.x, b.y);
      stroke(c, '#23dcfc66', r * 0.13);
      stroke(c, '#9bfffccd', r * 0.021);
    }
    glow(c, x, y, r * (0.19 - i * 0.012), '#4cfff2');
    if (i === 0 || i === 5) {
      c.beginPath();
      c.moveTo(x - 7, y);
      c.lineTo(x + 7, y);
      c.moveTo(x, y - 7);
      c.lineTo(x, y + 7);
      stroke(c, '#f0ffeb', 4);
    }
  }
}

export function legend(stage: Stage, cue: Cue, t: number) {
  const { c, w, h, unit, seats } = stage;
  const a = seats.get(cue.from),
    b = seats.get(cue.to);
  if (!a || !b) return;
  const rise = 1 - (1 - clamp(t * 3.3)) ** 3;
  const r = Math.min(h * 0.225, w * 0.186);
  const center = { x: w / 2, y: h * 0.42 };
  const k = cue.kind;
  c.globalAlpha *= clamp(t * 9) * clamp((1 - t) * 3.6);
  if (k === 'dragon' || k === 'bone') {
    if (k === 'bone') {
      c.save();
      c.translate(a.x, a.y);
      sparks(c, t, '#50ffdb', 31, r * 1.6);
      pool(c, true, t, r * 0.8);
      c.restore();
    }
    dragon(c, a, a === b ? center : b, t, unit, k === 'bone');
  } else if (k === 'reverse' || k === 'moon' || k === 'mirror') {
    c.fillStyle = k === 'mirror' ? '#56082758' : '#03154e52';
    c.fillRect(0, 0, w, h);
    c.translate(center.x, h * 0.79 - rise * h * 0.43);
    moon(c, r * (0.33 + 0.57 * rise), t, k === 'reverse', k === 'mirror');
  } else if (k === 'arms') {
    c.translate(center.x, center.y);
    sixArms(c, t, r);
  } else if (k === 'descend') {
    const f = clamp(t / 0.424);
    c.translate(b.x, b.y);
    c.rotate(-0.25);
    c.translate(0, -(1 - f * f) * Math.max(h * 0.43, b.y + 12));
    halberd(c, unit * 1.3, false);
    if (f === 1) sparks(c, clamp((t - 0.424) * 2), '#ffba44', 22, unit * 174);
  } else if (k === 'inferno') {
    c.translate(0, h);
    flames(c, w, r * 1.1 * rise, t * 1.7, Math.ceil(w / unit / 29));
    for (const sign of [-1, 1]) {
      c.save();
      c.translate(sign === 1 ? 0 : w, 0);
      c.rotate((-sign * Math.PI) / 2);
      flames(c, h * rise, r * 0.63, t * 1.3, 30);
      c.restore();
    }
  } else if (k === 'seven') {
    c.translate(center.x, center.y);
    const points = [
      [-1.6, 0.3],
      [-1.23, 0.72],
      [-0.68, 0.44],
      [-1.04, -0.08],
      [-0.42, -0.32],
      [0.27, -0.24],
      [0.92, -0.64],
    ];
    c.rotate(0.46 * (1 - rise));
    for (let i = 0; i < 7; i++) {
      const [x, y] = points[i],
        [u, v] = points[i === 4 ? 2 : Math.max(0, i - 1)];
      const f = clamp(t * 11 - i);
      const s = r * 1.12;
      c.beginPath();
      c.moveTo(u * s, v * s);
      c.lineTo((u + (x - u) * f) * s, (v + (y - v) * f) * s);
      stroke(c, '#abdcff73', 6);
      stroke(c, '#ffefa4', 1.5);
      if (f > 0) glow(c, x * s, y * s, r * 0.29 * f, '#a6deff');
    }
    halo(c, 0, 0, r * rise * 1.5, '#cefaff87', 1.4);
  } else if (k === 'puppeteer') {
    for (let i = -3; i <= 3; i++) {
      const x = center.x + i * r * 0.57,
        y = h * 0.05 + 0.16 * h * Math.cos(i * 1.61 + t * 6);
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x, h * 0.45, b.x + (1 - rise) * r * i, b.y);
      stroke(c, '#6631c681', 4);
      stroke(c, '#e9c8ffae', 1.6);
      glow(c, x, y, 14 * unit, '#bf62ff');
    }
  } else if (k === 'pull' || k === 'bleed') {
    threads(c, a, b, k === 'bleed', t, t);
    if (k === 'pull') {
      const f = clamp(t * 2.38);
      c.translate(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f);
      c.rotate(Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2);
      polygon(c, [-6, -73, 4, -80, 8, 19, -1, 74, -9, 25], '#ece7ff', '#c078ff');
      glow(c, 0, 60, 27, '#a54eff');
    }
  } else if (k === 'river' || k === 'vortex') {
    const pit = k === 'vortex';
    if (!pit) river(c, a, b, t, r);
    c.translate(b.x, b.y + b.radius * 0.75);
    pool(c, pit, t, r * rise * 1.4);
    if (pit) {
      for (let i = 0; i < 11; i++) {
        const f = (i * 0.18 + t * 1.32) % 1,
          x = Math.sin(i * 5 + f * 5) * r * (1 - f),
          y = -r * (1 - f);
        petal(c, x, y, i * 2, unit * 9 * (1 - f), '#fd8de4');
      }
    } else {
      for (let i = 0; i < 16; i++) {
        const f = (i * 0.37 + t * 1.15) % 1;
        glow(c, Math.sin(i * 3.89) * r * 0.7, -r * f, 9 * unit, '#83ffd3');
      }
    }
  } else if (k === 'phoenix' || k === 'rebirth') {
    c.translate(center.x, h * (0.8 - 0.55 * rise));
    phoenix(c, t, r * 0.93, k === 'rebirth');
  } else if (k === 'night' || k === 'swarm') {
    const base = k === 'night' ? center : b;
    c.fillStyle = '#47067540';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 36; i++) {
      const d = (1 - rise) * Math.min(w, h) * 0.79 + r * (0.33 + 0.152 * (i % 6) + t * t);
      const angle = i * 2.39 + t * 4;
      butterfly(
        c,
        base.x + d * Math.cos(angle),
        base.y + d * 0.83 * Math.sin(angle),
        unit * (7 + (i % 9)),
        angle + 1.7,
        t * 2 + i
      );
    }
  } else if (k === 'lightning') {
    c.fillStyle = '#1807484d';
    c.fillRect(0, 0, w, h);
    c.translate(b.x, b.y);
    c.rotate(-Math.PI / 2 + 0.2);
    bolt(c, b.y + 42, Math.floor(t * 12));
  }
}
