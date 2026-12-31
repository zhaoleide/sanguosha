import { it, expect } from 'vitest';
import { computeAiAction } from './ai';
import { applyAction } from './gameEngine';
import { beginJourney, depart, loadJourney } from './journey';
import { resumeGate, recordStep } from './journal';

it('仅存玩家操作也能跨刷新重建牌堆、响应窗口和下一次随机结果', () => {
  for (const id of ['mo_xiaoqiao', 'zhaoyun', 'shen_zhugeliang', 'guojia'] as const) {
    let j = depart(beginJourney(id, 'expert', 3910), 1);
    const session = resumeGate(j);
    let step = session.step;
    for (let i = 0; i < 3000 && !step.state.winner; i++) {
      const action = computeAiAction(step.state);
      const next = applyAction(step.state, action, session.rng);
      j = recordStep(j, action, next.state);
      if (i === 4 || i === 12 || i === 23) {
        const data = JSON.stringify(j);
        expect(data).not.toContain('drawPile');
        expect(j.inputs.every((a) => a.playerId === 'p_0')).toBe(true);
        if (j.page === 'battle') {
          const restored = resumeGate(loadJourney(data)!);
          expect(restored.step.events).toEqual([]);
          expect(restored.step.state).toEqual(next.state);
          const act = computeAiAction(next.state);
          const mirror = resumeGate(j);
          expect(applyAction(restored.step.state, act, restored.rng)).toEqual(
            applyAction(mirror.step.state, act, mirror.rng)
          );
        }
      }
      step = next;
    }
    expect(['reward', 'lost']).toContain(j.page);
    expect(j.inputs).toEqual([]);
    expect(j.steps).toBe(0);
  }
});

it('不能恢复断裂或多余的操作序列', () => {
  const j = depart(beginJourney('zhaoyun', 'standard', 6789), 0);
  expect(() => resumeGate({ ...j, steps: 1 })).toThrow();
  expect(() =>
    resumeGate({ ...j, steps: 1, inputs: [{ type: 'USE_CARD', playerId: 'p_0', cardId: 'bad' }] })
  ).toThrow();
  expect(() => resumeGate({ ...j, steps: 0, inputs: [{ type: 'END_PLAY_PHASE', playerId: 'p_0' }] })).toThrow();
});
