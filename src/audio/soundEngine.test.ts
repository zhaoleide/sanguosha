import { expect, it, vi } from 'vitest';
import type { GameEvent } from '../engine/types';
import { soundEngine } from './soundEngine';

it('秘计和观星在同一步触发时，只播放有配音的观星', () => {
  const skills: GameEvent[] = [
    { id: 'ev_1', type: 'SKILL_CUTIN', actorId: 'p_2', heroId: 'wangyi',
      skillId: 'miji', skillName: '秘计', quote: '', major: true },
    { id: 'ev_2', type: 'SKILL_CUTIN', actorId: 'p_3', heroId: 'zhugeliang',
      skillId: 'guanxing', skillName: '观星', quote: '', major: true },
  ];
  const line = vi.spyOn(soundEngine, 'line').mockImplementation(() => {});
  try {
    soundEngine.consume(skills, 1);
    expect(line).toHaveBeenCalledTimes(1);
    expect(line).toHaveBeenCalledWith('zhugeliang', expect.any(Number));
  } finally {
    line.mockRestore();
  }
});

it('按治疗生效时间播放音效，群体治疗中同时到达的音效只播一次', async () => {
  const starts: number[] = [];
  class TestContext {
    currentTime = 5;
    decodeAudioData() { return Promise.resolve({}); }
    createGain() { return { gain: { value: 0 }, connect() {} }; }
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
