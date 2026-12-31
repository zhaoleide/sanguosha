import { assetUrl } from '../assets';
import { recordings } from './recordings';
import { repertoire } from './voiceBook';
import type { Speech } from './voicePlan';

interface Take {
  buffer: AudioBuffer;
  levels: number[];
}
export interface Speaking extends Speech {
  audible: boolean;
  strength: () => number;
}

// Packs are concatenated, independently encoded mono MP3 clips. Fetch one
// small pack on demand and decode only the requested sentence.
const packs = new Map<number, Promise<ArrayBuffer>>();
const cache = new Map<string, Take>();
async function recording(ctx: AudioContext, line: Speech): Promise<Take> {
  const offsets = recordings[line.hero];
  const index = repertoire(line.hero).indexOf(line.text);
  if (!offsets || index < 0 || index + 2 >= offsets.length) throw new Error('Unknown voice line');
  const file = offsets[0],
    start = offsets[index + 1],
    end = offsets[index + 2];
  const key = file + '/' + start;
  const cached = cache.get(key);
  if (cached) return cached;
  if (!packs.has(file)) {
    const request = fetch(assetUrl('./assets/audio/cast-' + file + '.mp3')).then((r) => {
      if (!r.ok) throw new Error('Voice unavailable');
      return r.arrayBuffer();
    });
    packs.set(file, request);
    if (packs.size > 5) packs.delete(packs.keys().next().value!);
  }
  try {
    const pack = await packs.get(file)!;
    const buffer = await ctx.decodeAudioData(pack.slice(start, end));
    const wave = buffer.getChannelData(0);
    const levels: number[] = [];
    const block = Math.round(buffer.sampleRate / 32);
    for (let i = 0; i < wave.length; i += block) {
      let sum = 0;
      for (let j = i; j < Math.min(wave.length, i + block); j += 4) sum += wave[j] ** 2;
      const rms = Math.sqrt((sum * 4) / block);
      levels.push(Math.min(1, Math.max(0, (rms - 0.014) * 5.35)));
    }
    const take = { buffer, levels };
    cache.set(key, take);
    if (cache.size > 22) cache.delete(cache.keys().next().value!);
    return take;
  } catch (error) {
    packs.delete(file);
    throw error;
  }
}

export class SpeechPlayer {
  private playing?: Speaking;
  private listeners = new Set<() => void>();
  private epoch = 0;
  private active?: AudioBufferSourceNode;
  private gain?: GainNode;
  private timer = 0;
  private rank = 0;
  private started = 0;
  private vol = 0.92;
  private next?: Speech;

  snapshot = () => this.playing;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  private show(line?: Speaking) {
    this.playing = line;
    this.listeners.forEach((fn) => fn());
  }

  volume(n: number) {
    this.vol = n;
    if (this.gain) this.gain.gain.value = n;
  }

  stop() {
    this.epoch++;
    this.rank = 0;
    this.next = undefined;
    if (this.timer) window.clearTimeout(this.timer);
    if (this.active) {
      const ctx = this.active.context;
      this.active.onended = null;
      this.gain?.gain.setTargetAtTime(0, ctx.currentTime, 0.009);
      this.active.stop(ctx.currentTime + 0.045);
      this.active = undefined;
      this.gain = undefined;
    }
    if (this.playing) this.show();
  }

  speak(ctx: AudioContext | undefined, lines: Speech[], speed = 1) {
    if (!lines.length || document.hidden) return;
    const [first, second] = lines;
    if (this.rank && first.cue !== 'preview' && first.cue !== 'result' && first.cue !== 'death') {
      if (this.rank > first.priority || first.priority === 1) return;
      if (this.rank === first.priority && performance.now() - this.started < 1250 / speed) {
        if (first.priority >= 4) this.next = first;
        return;
      }
    }
    this.stop();
    this.next = second;
    void this.start(ctx, first, speed);
  }

  private async start(ctx: AudioContext | undefined, line: Speech, speed: number) {
    const epoch = ++this.epoch;
    this.rank = line.priority;
    this.started = performance.now();
    const finish = () => {
      if (this.epoch !== epoch) return;
      this.active = undefined;
      this.gain = undefined;
      this.show();
      this.rank = 0;
      if (this.next && !document.hidden) {
        const next = this.next;
        this.next = undefined;
        void this.start(ctx, next, speed);
      }
    };
    const take = ctx ? await recording(ctx, line).catch(() => null) : null;
    if (this.epoch !== epoch || document.hidden) return;
    if (!ctx || !take || ctx.state !== 'running') {
      // Keep the text useful if the audio device is disabled or the player
      // has an incomplete web cache. Never send a line to a speech service.
      this.show({ ...line, audible: false, strength: () => 0 });
      this.timer = window.setTimeout(finish, Math.max(1300, (line.text.length * 175) / speed));
      return;
    }
    const source = (this.active = ctx.createBufferSource());
    const gain = (this.gain = ctx.createGain());
    gain.gain.value = this.vol;
    source.buffer = take.buffer;
    source.playbackRate.value = speed === 2 ? 1.105 : 1;
    source.connect(gain).connect(ctx.destination);
    source.onended = finish;
    const at = ctx.currentTime;
    const strength = () => {
      const f = Math.floor((ctx.currentTime - at) * source.playbackRate.value * 32);
      return 0.55 * (take.levels[f] ?? 0) + 0.3 * (take.levels[f - 1] ?? 0) + 0.15 * (take.levels[f + 1] ?? 0);
    };
    this.show({ ...line, audible: true, strength });
    source.start(at);
  }
}
