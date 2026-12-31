import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../engine/types';
import { arrival, impactDelay, shotDuration } from './timing';

describe('命中时序', () => {
  const shot: GameEvent = {
    id: 'ev_1', type: 'VFX_SHOT', fromId: 'p_0', toId: 'p_1', style: 'petals',
  };

  it('以弹道到达时间为准，双倍速度下等待时长减半', () => {
    expect(impactDelay([shot], 'p_1', 1)).toBe(shotDuration * arrival);
    expect(impactDelay([shot], 'p_1', 2)).toBe(shotDuration * arrival / 2);
  });

  it('不延后其他目标、自身回复和下一次响应的反馈', () => {
    expect(impactDelay([shot], 'p_2', 1)).toBe(0);
    expect(impactDelay([{ ...shot, toId: shot.fromId, style: 'heal' }], 'p_0', 1)).toBe(0);
    const dodge: GameEvent = { id: 'ev_2', type: 'DEFENSE', targetId: 'p_1', outcome: 'dodge' };
    expect(impactDelay([dodge], 'p_1', 1)).toBe(0);
  });
});
