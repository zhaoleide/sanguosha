import { expect, it, vi } from 'vitest';
import type { GameEvent } from '../engine/types';
import { table } from '../engine/testTable';
import { voicePlan, createCast } from './voicePlan';
import { soundEngine } from './soundEngine';

it('秘计和观星均有配音时，只播放与主画面一致的响应者观星', () => {
  const skills: GameEvent[] = [
    {
      id: 'ev_1',
      type: 'SKILL_CUTIN',
      actorId: 'p_2',
      heroId: 'wangyi',
      skillId: 'miji',
      skillName: '秘计',
      quote: '秘计',
      major: true,
    },
    {
      id: 'ev_2',
      type: 'SKILL_CUTIN',
      actorId: 'p_3',
      heroId: 'zhugeliang',
      skillId: 'guanxing',
      skillName: '观星',
      quote: '观星',
      major: true,
    },
  ];
  const { state } = table();
  state.prompt = { type: 'PLAY_PHASE', playerId: 'p_3' };
  const { lines } = voicePlan(createCast(), state, skills);
  const say = vi.spyOn(soundEngine, 'speak').mockImplementation(() => {});
  try {
    soundEngine.consume(skills, 1, false, lines);
    expect(say).toHaveBeenCalledTimes(1);
    expect(say).toHaveBeenCalledWith([expect.objectContaining({ hero: 'zhugeliang', text: '观星' })], 1);
  } finally {
    say.mockRestore();
  }
});

it('按治疗生效时间播放音效，群体治疗中同时到达的音效只播一次', async () => {
  const starts: number[] = [];
  class TestContext {
    currentTime = 5;
    decodeAudioData() {
      return Promise.resolve({});
    }
    createGain() {
      return { gain: { value: 0 }, connect() {} };
    }
    createBufferSource() {
      return {
        start: (at: number) => starts.push(Math.round((at - this.currentTime) * 1000)),
        stop() {},
        connect: (gain: GainNode) => gain,
      };
    }
  }
  vi.stubGlobal('document', { hidden: false });
  vi.stubGlobal('window', { AudioContext: TestContext });
  vi.stubGlobal('AudioContext', TestContext);
  vi.stubGlobal('fetch', async () => ({ arrayBuffer: async () => new ArrayBuffer(0) }));
  vi.resetModules();
  const heal = (id: string): GameEvent[] => [
    { id: id + '-shot', type: 'VFX_SHOT', fromId: 'p_0', toId: id, style: 'heal' },
    { id: id + '-heal', type: 'HEAL', targetId: id, amount: 1 },
  ];
  try {
    const { soundEngine: audio } = await import('./soundEngine');
    audio.unlock();
    audio.consume(heal('p_0'), 1);
    await vi.waitFor(() => expect(starts).toEqual([0]));
    // The sound is decoded. Measure what actually reaches AudioBufferSourceNode.start.
    vi.spyOn(performance, 'now').mockReturnValue(1000);
    async function schedule(ids: string[], speed = 1, reduced = false) {
      audio.reset();
      starts.length = 0;
      audio.consume(ids.flatMap(heal), speed, reduced);
      await Promise.resolve();
      return [...starts].sort((a, b) => a - b);
    }
    expect(await schedule(['p_1'])).toEqual([284]);
    expect(await schedule(['p_1'], 2)).toEqual([142]);
    expect(await schedule(['p_1'], 1, true)).toEqual([0]);
    expect(await schedule(['p_0'])).toEqual([0]);
    expect(await schedule(['p_0', 'p_1', 'p_2'])).toEqual([0, 284]);
    expect(await schedule(['p_1', 'p_0'], 2)).toEqual([0, 142]);
    expect(await schedule(['p_0', 'p_1'], 1, true)).toEqual([0]);
  } finally {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  }
});

it('静音和关闭配音后仍可独立显示字幕，试听不会在静音时假装播放', async () => {
  vi.resetModules();
  vi.stubGlobal('document', { hidden: false });
  vi.stubGlobal('window', { setTimeout, clearTimeout });
  const { soundEngine: audio } = await import('./soundEngine');
  const base = { music: false, voices: true, sound: true, captions: true };
  const line = { hero: 'liubei', cue: 'entry', text: '仁者，心怀天下。', priority: 2 } as const;
  try {
    for (const overrides of [{ sound: false }, { voices: false }, { voiceVolume: 0 }]) {
      audio.configure({ ...base, ...overrides });
      audio.consume([], 1, false, [line]);
      expect(audio.speech.snapshot()).toMatchObject({ ...line, audible: false });
      audio.reset();
      audio.preview(line.hero);
      expect(audio.speech.snapshot()).toBeUndefined();
    }
    audio.configure({ ...base, sound: false, captions: false });
    audio.consume([], 1, false, [line]);
    expect(audio.speech.snapshot()).toBeUndefined();
  } finally {
    audio.reset();
    vi.unstubAllGlobals();
  }
});
