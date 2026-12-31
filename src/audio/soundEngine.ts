import { CARD_META } from '../engine/cards';
import type { GameEvent, HeroId, VfxShotStyle } from '../engine/types';
import { impactDelay } from '../vfx/timing';

const volume = {
  snap: .45, draw: 1.5, swing: 1.45, cloth: 3.2, strike: .74, hit: .55,
  flame: 2.3, thunder: .81, clang: .48, chime: 1.05, low: .48,
};
type Cue = keyof typeof volume;
const SHOTS: Record<Exclude<VfxShotStyle, 'heal'>, Cue> = {
  spear: 'strike', slash: 'swing', thunder: 'thunder', fire: 'flame', trick: 'draw',
  arrows: 'swing', stampede: 'low', petals: 'cloth', redirect: 'cloth', gift: 'draw',
  steal: 'draw', duel: 'strike',
};

export const hasVoice = (hero: HeroId) => hero === 'xiaoqiao' || hero === 'zhugeliang';

class SoundEngine {
  private context?: AudioContext;
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private sources = new Set<AudioBufferSourceNode>();
  private last = new Map<Cue, number>();
  private voice?: HTMLAudioElement;
  private music?: HTMLAudioElement;
  private settings = { sound: true, voices: true, music: false };
  private epoch = 0;
  private variation = new Map<HeroId, number>();

  configure(options: typeof this.settings) {
    this.settings = options;
    if (!options.sound) this.reset();
    if (!options.voices) this.voice?.pause();
    if (!options.sound || !options.music) this.music?.pause();
    else this.unlock();
  }

  // Called on a trusted gesture. A denied autoplay request never blocks a game action.
  unlock() {
    if (!this.settings.sound || document.hidden) return;
    if (this.settings.music) {
      if (!this.music) {
        this.music = new Audio('./assets/audio/river.mp3');
        this.music.loop = true;
        this.music.volume = .41;
      }
      if (this.music.paused) void this.music.play().catch(() => {});
    }
    if (!window.AudioContext) return;
    try {
      this.context ??= new AudioContext();
      if (this.context.state === 'suspended') void this.context.resume().catch(() => {});
    } catch { /* audio device unavailable */ }
  }

  reset() {
    this.epoch++;
    this.voice?.pause();
    for (const src of this.sources) src.stop();
    this.sources.clear();
    this.last.clear();
  }

  suspend() {
    this.reset();
    this.music?.pause();
  }

  line(hero: HeroId, index: number, interrupt = false) {
    if (interrupt) this.voice?.pause();
    if (!hasVoice(hero) || !this.settings.sound || !this.settings.voices || document.hidden) return;
    if (this.voice && !this.voice.paused) return;
    const voice = new Audio('./assets/audio/' + hero + '-' + index + '.mp3');
    this.voice = voice;
    void voice.play().catch(() => {});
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
      this.buffers.set(key, fetch('./assets/audio/' + key + '.mp3')
        .then(r => r.arrayBuffer()).then(data => ctx.decodeAudioData(data)));
    }
    try {
      const buffer = await this.buffers.get(key)!;
      const elapsed = (performance.now() - now) / 1000;
      if (this.epoch !== epoch || this.sources.size >= 7 || elapsed > .5 + delay) return;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.value = volume[key];
      src.connect(gain).connect(ctx.destination);
      this.sources.add(src);
      src.onended = () => this.sources.delete(src);
      src.start(ctx.currentTime + Math.max(0, delay - elapsed));
    } catch {
      this.buffers.delete(key);
    }
  }

  playCardSnap() { void this.play('snap'); }

  consume(events: GameEvent[], speed: number, reduced = false) {
    const shot = events.find(e => e.type === 'VFX_SHOT');
    const skills = events.filter((e): e is Extract<GameEvent, { type: 'SKILL_CUTIN' }> =>
      e.type === 'SKILL_CUTIN' && e.major);
    const skill = skills.find(e => hasVoice(e.heroId)) ?? skills[0];
    const played = events.find(e => e.type === 'CARD_SHOWCASE' && !e.reveal);
    if (events.some(e => e.type === 'CARD_SHOWCASE')) this.playCardSnap();
    if (played?.type === 'CARD_SHOWCASE') {
      if (CARD_META[played.effectiveName].category === 'equip') void this.play('clang', reduced ? 0 : .21 / speed);
      if (played.effectiveName === 'wuzhong') void this.play('draw');
      if (played.effectiveName === 'jiu' && !events.some(e => e.type === 'HEAL')) void this.play('chime');
    }
    // HEAL owns the chime. Playing it on launch would mask the arrival cue.
    if (shot && shot.style !== 'heal') void this.play(SHOTS[shot.style]);
    if (skill) {
      if (hasVoice(skill.heroId)) {
        const index = this.variation.get(skill.heroId) ?? 1;
        this.line(skill.heroId, index);
        this.variation.set(skill.heroId, index === 1 ? 2 : 1);
      }
      if (!shot) void this.play(skill.skillId === 'guanxing' ? 'chime' : 'cloth');
    }
    for (const e of events) {
      if (e.type === 'DEATH') void this.play('low');
      if (e.type !== 'HEAL' && e.type !== 'DEFENSE' && e.type !== 'DAMAGE') continue;
      const cue = e.type === 'HEAL' ? 'chime' :
        e.type === 'DEFENSE' ? ({ dodge: 'cloth', guard: 'clang', counter: 'strike' } as const)[e.outcome] :
        e.isHpLoss ? 'low' : 'hit';
      void this.play(cue, reduced ? 0 : impactDelay(events, e.targetId, speed) / 1000);
    }
  }
}

export const soundEngine = new SoundEngine();
