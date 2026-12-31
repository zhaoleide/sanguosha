import type { GameEvent } from '../engine/types';
import { flightDelay, impactDelay } from '../vfx/timing';

export type Texture =
  | 'glass'
  | 'gust'
  | 'tide'
  | 'embers'
  | 'crack'
  | 'draw'
  | 'pulse'
  | 'flutter'
  | 'chain'
  | 'rush';

export function textures(events: GameEvent[], speed: number, reduced: boolean) {
  const cues: { name: Texture; delay: number }[] = [];
  const add = (name: Texture, ms = 0) => {
    if (cues.length >= 5 || cues.some((c) => c.name === name && Math.abs(ms - c.delay) < 0.18 * 1000)) return;
    cues.push({ name, delay: reduced ? 0 : ms });
  };
  for (const e of events) {
    if (e.type === 'DEATH') add('glass', impactDelay(events, e.playerId, speed, e) + 145 / speed);
    if (e.type === 'DEFENSE' && e.outcome === 'dodge') add('gust', impactDelay(events, e.targetId, speed, e));
    if (e.type === 'VFX_SHOT') {
      if (e.charged) add('rush');
      if (e.style === 'slash' || e.style === 'spear') add('draw', flightDelay(events, e, speed));
      if (e.style === 'blood' || e.style === 'strings') add('chain');
    }
    if (e.type === 'DAMAGE' && !e.isHpLoss) {
      const ms = impactDelay(events, e.targetId, speed, e);
      if (e.charged) add('pulse', ms);
      if (e.element === 'fire') add('embers', ms);
      if (e.element === 'thunder') add('crack', ms);
    }
    if (e.type === 'SKILL_CUTIN' && e.major) {
      switch (e.heroId) {
        case 'shen_diaochan':
          add('glass', e.skillId === 'suyue' ? 248 / speed : 0);
          break;
        case 'mo_diaochan':
        case 'mo_zhugeliang':
          add('chain');
          break;
        case 'shen_zhaoyun':
        case 'shen_zhugeliang':
          add('gust');
          break;
        case 'mo_zhaoyun':
        case 'shen_lubu':
          add('pulse');
          break;
        case 'mo_lubu':
          add('embers');
          break;
        case 'mo_zhenji':
        case 'shen_zhenji':
          add('tide');
          break;
        case 'shen_xiaoqiao':
        case 'mo_xiaoqiao':
          add('flutter');
          break;
      }
    }
  }
  return cues;
}

// Short aperiodic effects. Each has a private noise stream so a sound
// preference can never change the cards dealt by the engine.
export function synthesize(ctx: AudioContext, kind: Texture): AudioBuffer {
  const duration = {
    glass: 0.79,
    gust: 0.39,
    tide: 1.1,
    embers: 0.89,
    crack: 0.58,
    draw: 0.26,
    pulse: 0.54,
    flutter: 0.73,
    chain: 0.49,
    rush: 0.22,
  }[kind];
  const buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * duration), ctx.sampleRate);
  const channel = buffer.getChannelData(0);
  let seed = 482971,
    slow = 0,
    low = 0,
    mid = 0,
    phase = 0,
    grit = 0;
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1;
  for (let i = 0; i < channel.length; i++) {
    const t = i / channel.length,
      seconds = i / ctx.sampleRate;
    const n = noise();
    slow += (n - slow) * 0.008;
    low += (n - low) * 0.039;
    mid += (n - mid) * 0.3;
    const band = mid - low;
    const hit = Math.exp(-6.7 * t);
    const sweep = Math.sin(Math.PI * t) ** 2;
    const tooth = Math.abs(Math.sin(44 * t + 3 * t * t)) ** 24;
    const rasp = Math.sin(5700 * seconds) * Math.sin(17900 * seconds) * Math.cos(27340 * seconds);
    if (noise() > 0.9996) grit = 1;
    grit *= 0.986;
    phase += (Math.PI * 2 * (42 + 120 * hit)) / ctx.sampleRate;
    let y = 0;
    switch (kind) {
      case 'glass':
        y = 0.23 * (n - mid) * hit + rasp * (0.46 * tooth + 0.52 * grit) * Math.exp(-2 * t);
        break;
      case 'gust':
        y = (0.52 * band + 0.76 * low) * sweep;
        break;
      case 'tide':
        y = (1.1 * low + 0.18 * band) * sweep * (0.68 + 0.32 * Math.sin(15 * t));
        break;
      case 'embers':
        y = (0.6 * slow + 0.78 * band * grit) * (1 - t);
        break;
      case 'crack':
        y = 0.54 * n * hit + slow * 2.8 * (1 - t) + 0.19 * band * tooth;
        break;
      case 'draw':
        y = (0.4 * band + 0.41 * rasp) * Math.exp(-3 * t);
        break;
      case 'pulse':
        y = (0.42 * Math.sin(phase) + slow) * hit;
        break;
      case 'flutter':
        y = (0.33 * band + 0.76 * low) * (0.5 + 0.5 * Math.sin(31 * t)) ** 3 * (1 - 0.6 * t);
        break;
      case 'chain':
        y = (0.21 * band + 0.48 * rasp) * tooth * (1 - t);
        break;
      case 'rush':
        y = (0.7 * low + 0.3 * n) * t * t;
        break;
    }
    channel[i] = Math.max(-0.62, Math.min(0.62, y)) * Math.min(1, t * 130, (1 - t) * 36);
  }
  return buffer;
}
