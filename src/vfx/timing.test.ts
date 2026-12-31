import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../engine/types';
import { arrival, flightDelay, impactDelay, shotDuration, strikeInterval } from './timing';

describe('命中时序', () => {
  const shot: GameEvent = {
    id: 'ev_1', type: 'VFX_SHOT', fromId: 'p_0', toId: 'p_1', style: 'petals',
  };

  it('以弹道到达时间为准，双倍速度下等待时长减半', () => {
    expect(impactDelay([shot], 'p_1', 1)).toBe(shotDuration * arrival);
    expect(impactDelay([shot], 'p_1', 2)).toBe(shotDuration * arrival / 2);
  });

  it.each([1, 2])('天征的落戟、同席及不同席的伤害顺次抵达（%i 倍速）', speed => {
    const strikes = ['p_1', 'p_2', 'p_1'].map((toId, i) => ({
      ...shot, style: 'halberd', toId, id: 'shot_' + i,
    } as const));
    const hits = strikes.map(({ toId }, i) => ({
      id: 'hit_' + i, type: 'DEFENSE', outcome: 'guard', targetId: toId,
    } as const));
    const batch = strikes.flatMap((s, i) => [s, hits[i]]);
    strikes.forEach((s, i) => {
      expect(flightDelay(batch, s, speed)).toBe(i * strikeInterval / speed);
      expect(impactDelay(batch, s.toId, speed, hits[i])).toBe((shotDuration * arrival + i * strikeInterval) / speed);
    });
    expect(impactDelay([hits[2], ...batch], 'p_1', speed, hits[2])).toBe(0);
    expect(flightDelay([strikes[2]], strikes[2], speed)).toBe(0);
  });

  it('不延后其他目标、自身回复和下一次响应的反馈', () => {
    expect(impactDelay([shot], 'p_2', 1)).toBe(0);
    expect(impactDelay([{ ...shot, toId: shot.fromId, style: 'heal' }], 'p_0', 1)).toBe(0);
    const dodge: GameEvent = { id: 'ev_2', type: 'DEFENSE', targetId: 'p_1', outcome: 'dodge' };
    expect(impactDelay([dodge], 'p_1', 1)).toBe(0);
  });
});
