import { assetUrl } from '../assets';
import { SpeechPlayer } from './speech';
import type { Speech } from './voicePlan';
import { voiceBook } from './voiceBook';
import { synthesize, textures, type Texture } from './foley';
import { CARD_META } from '../engine/cards';
import type { GameEvent, HeroId, VfxShotStyle } from '../engine/types';
import { impactDelay, flightDelay } from '../vfx/timing';

const volume = {
  snap: 0.45,
  draw: 1.5,
  swing: 1.45,
  cloth: 3.2,
  strike: 0.74,
  hit: 0.55,
  flame: 2.3,
  thunder: 0.81,
  clang: 0.48,
  chime: 1.05,
  low: 0.48,
};
type Cue = keyof typeof volume;
const SHOTS: Record<Exclude<VfxShotStyle, 'heal'>, Cue> = {
  blood: 'low',
  strings: 'chime',
  halberd: 'thunder',
  phoenix: 'flame',
  abyss: 'low',
  tide: 'chime',
  constellation: 'chime',
  fang: 'strike',
  spear: 'strike',
  slash: 'swing',
  thunder: 'thunder',
  fire: 'flame',
  trick: 'draw',
  arrows: 'swing',
  stampede: 'low',
  petals: 'cloth',
  redirect: 'cloth',
  gift: 'draw',
  steal: 'draw',
  duel: 'strike',
};

export const hasVoice = (hero: HeroId) => !!voiceBook[hero];

class SoundEngine {
  private context?: AudioContext;
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private sources = new Set<AudioBufferSourceNode>();
  private last = new Map<Cue, number>();
  readonly speech = new SpeechPlayer();
  private foley = new Map<Texture, AudioBuffer>();
  private music?: HTMLAudioElement;
  private settings = { sound: true, voices: true, music: false, captions: true, voiceVolume: 90 };
  private epoch = 0;

  get voiceEnabled() {
    const { sound, voices, voiceVolume } = this.settings;
    return sound && voices && voiceVolume > 0;
  }

  configure(options: {
    sound: boolean;
    voices: boolean;
    music: boolean;
    captions?: boolean;
    voiceVolume?: number;
  }) {
    this.settings = { ...options, captions: options.captions ?? true, voiceVolume: options.voiceVolume ?? 90 };
    if (!options.sound) this.reset();
    else if (!this.voiceEnabled) this.speech.stop();
    this.speech.volume(this.settings.voiceVolume / 100);
    if (!options.sound || !options.music) this.music?.pause();
    else this.unlock();
  }

  // Called on a trusted gesture. A denied autoplay request never blocks a game action.
  unlock() {
    if (!this.settings.sound || document.hidden) return;
    if (this.settings.music) {
      if (!this.music) {
        this.music = new Audio(assetUrl('./assets/audio/river.mp3'));
        this.music.loop = true;
        this.music.volume = 0.41;
      }
      if (this.music.paused) void this.music.play().catch(() => {});
    }
    if (!window.AudioContext) return;
    try {
      this.context ??= new AudioContext();
      if (this.context.state === 'suspended') void this.context.resume().catch(() => {});
    } catch {
      /* audio device unavailable */
    }
  }

  reset() {
    this.epoch++;
    this.speech.stop();
    for (const src of this.sources) src.stop();
    this.sources.clear();
    this.last.clear();
  }

  suspend() {
    this.reset();
    this.music?.pause();
  }

  speak(lines: Speech[], speed: number) {
    if (this.voiceEnabled) this.speech.speak(this.context, lines, speed);
    else if (this.settings.captions && lines[0]?.cue !== 'preview') this.speech.speak(undefined, lines, speed);
  }

  preview(hero: HeroId, text = voiceBook[hero].entry) {
    this.speak([{ hero, text, cue: 'preview', priority: 7 }], 1);
  }

  private texture(name: Texture, delay: number) {
    const ctx = this.context;
    if (!ctx || !this.settings.sound || document.hidden || !ctx.createBuffer || this.sources.size >= 10) return;
    if (!this.foley.has(name)) this.foley.set(name, synthesize(ctx, name));
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    gain.gain.value = 0.44;
    source.buffer = this.foley.get(name)!;
    source.connect(gain).connect(ctx.destination);
    this.sources.add(source);
    source.onended = () => this.sources.delete(source);
    source.start(ctx.currentTime + delay / 1000);
  }

  private async play(key: Cue, delay = 0) {
    const ctx = this.context;
    if (!ctx || !this.settings.sound || document.hidden) return;
    const now = performance.now();
    // Self-healing and healing a teammate can resolve together but land apart.
    const startMs = now + delay * 1000;
    if (Math.abs(startMs - (this.last.get(key) ?? -Infinity)) < 82) return;
    this.last.set(key, startMs);
    const epoch = this.epoch;
    if (!this.buffers.has(key)) {
      this.buffers.set(
        key,
        fetch(assetUrl('./assets/audio/' + key + '.mp3'))
          .then((r) => r.arrayBuffer())
          .then((data) => ctx.decodeAudioData(data))
      );
    }
    try {
      const buffer = await this.buffers.get(key)!;
      const elapsed = (performance.now() - now) / 1000;
      if (this.epoch !== epoch || this.sources.size >= 12 || elapsed > 0.5 + delay) return;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.value = volume[key] * (this.speech.snapshot() ? 0.52 : 0.78);
      src.connect(gain).connect(ctx.destination);
      this.sources.add(src);
      src.onended = () => this.sources.delete(src);
      src.start(ctx.currentTime + Math.max(0, delay - elapsed));
    } catch {
      this.buffers.delete(key);
    }
  }

  playCardSnap() {
    void this.play('snap');
  }

  consume(events: GameEvent[], speed: number, reduced = false, lines: Speech[] = []) {
    if (lines.length) this.speak(lines, speed);
    for (const { name, delay } of textures(events, speed, reduced)) this.texture(name, delay);
    const shot = events.find((e) => e.type === 'VFX_SHOT');
    const skills = events.filter(
      (e): e is Extract<GameEvent, { type: 'SKILL_CUTIN' }> => e.type === 'SKILL_CUTIN' && e.major
    );
    const skill = skills[0];
    const played = events.find((e) => e.type === 'CARD_SHOWCASE' && !e.reveal);
    if (events.some((e) => e.type === 'CARD_SHOWCASE')) this.playCardSnap();
    if (played?.type === 'CARD_SHOWCASE') {
      if (CARD_META[played.effectiveName].category === 'equip')
        void this.play('clang', reduced ? 0 : 0.21 / speed);
      if (played.effectiveName === 'wuzhong') void this.play('draw');
      if (played.effectiveName === 'jiu' && !events.some((e) => e.type === 'HEAL')) void this.play('chime');
    }
    // HEAL owns the chime. Playing it on launch would mask the arrival cue.
    if (shot && shot.style !== 'heal' && shot.style !== 'halberd')
      void this.play(SHOTS[shot.style], reduced ? 0 : flightDelay(events, shot, speed) / 1000);
    if (skill && !shot) void this.play(skill.skillId === 'guanxing' ? 'chime' : 'cloth');
    for (const e of events) {
      if (e.type === 'VFX_SHOT' && e.style === 'halberd')
        void this.play('thunder', reduced ? 0 : flightDelay(events, e, speed) / 1000);
      if (e.type === 'DEATH') void this.play('low');
      if (e.type !== 'HEAL' && e.type !== 'DEFENSE' && e.type !== 'DAMAGE') continue;
      const cue =
        e.type === 'HEAL'
          ? 'chime'
          : e.type === 'DEFENSE'
            ? ({ dodge: 'cloth', guard: 'clang', counter: 'strike' } as const)[e.outcome]
            : e.isHpLoss
              ? 'low'
              : 'hit';
      void this.play(cue, reduced ? 0 : impactDelay(events, e.targetId, speed, e) / 1000);
    }
  }
}

export const soundEngine = new SoundEngine();
