import { describe, expect, it } from 'vitest';
import { table, card } from '../engine/testTable';
import { applyAction } from '../engine/gameEngine';
import type { GameEvent, HeroId } from '../engine/types';
import { fieldCues, readField } from './field';

describe('牌桌演出以结算和公开标记为准', () => {
  it('只连存活双方，血契破裂、傀儡放线和天气失效后立刻清掉残影', () => {
    const t = table('mo_diaochan');
    t.p(1).myth.bloodOwner = t.p(2).myth.bloodOwner = 'p_0';
    t.p(3).heroId = 'mo_zhugeliang';
    t.p(4).myth.puppetOwner = 'p_3';
    t.p(5).heroId = 'shen_zhugeliang';
    t.p(5).myth.sky = 'storm';
    const { bonds, sky } = readField(t.state);
    expect(sky).toBe('storm');
    expect(bonds).toEqual(
      expect.arrayContaining([
        { kind: 'pact', from: 'p_1', to: 'p_2' },
        { kind: 'puppet', from: 'p_3', to: 'p_4' },
      ])
    );
    t.use(card('sha'), 1);
    const next = applyAction(t.state, { type: 'RESPOND_CARD', playerId: 'p_1', cardId: null });
    expect(fieldCues(next.state, next.events, 1)).toContainEqual(
      expect.objectContaining({
        kind: 'bleed',
        from: 'p_1',
        to: 'p_2',
      })
    );
    next.state.players[3].alive = false;
    next.state.players[5].silenced = true;
    expect(readField(next.state).bonds).toHaveLength(0);
    expect(readField(next.state).sky).toBeUndefined();
  });

  it('神魔决胜技各有独立演出，次级技能不抢走主场', () => {
    const t = table();
    const skills: [HeroId, string][] = [
      ['shen_diaochan', 'suyue'],
      ['mo_diaochan', 'duopo'],
      ['shen_zhaoyun', 'qijin'],
      ['mo_zhaoyun', 'gulong'],
      ['shen_lubu', 'tianzheng'],
      ['mo_lubu', 'bengshan'],
      ['shen_zhugeliang', 'gaitian'],
      ['mo_zhugeliang', 'xuansi'],
      ['shen_zhenji', 'yichao'],
      ['mo_zhenji', 'chenyuan'],
      ['shen_xiaoqiao', 'niepan'],
      ['mo_xiaoqiao', 'youmeng'],
    ];
    const kinds = new Set(
      skills.map(([heroId, skillId]) => {
        const skill: GameEvent = {
          type: 'SKILL_CUTIN',
          skillId,
          heroId,
          major: true,
          id: 'big',
          actorId: 'p_0',
          skillName: '',
          quote: '',
        };
        const cues = fieldCues(t.state, [skill, { ...skill, id: 'small', major: false }], 1);
        expect(cues.length).toBe(1);
        return cues[0].kind;
      })
    );
    expect(kinds.size).toBe(skills.length);
  });

  it('蓄势、闪避、顿帧、身亡按真实事件触发，双倍速缩短所有时长', () => {
    const t = table();
    const shot: GameEvent = {
      type: 'VFX_SHOT',
      style: 'slash',
      fromId: 'p_0',
      toId: 'p_1',
      id: 's',
      charged: true,
    };
    const dodge: GameEvent = { type: 'DEFENSE', targetId: 'p_1', outcome: 'dodge', id: 'f' };
    const hit: GameEvent = {
      type: 'DAMAGE',
      sourceId: 'p_0',
      targetId: 'p_1',
      amount: 2,
      isHpLoss: false,
      element: 'fire',
      charged: true,
      id: 'h',
    };
    const death: GameEvent = { type: 'DEATH', playerId: 'p_1', role: 'loyalist', id: 'd' };
    const miss = fieldCues(t.state, [shot, dodge], 1);
    expect(miss.map((c) => c.kind)).toEqual(['charge', 'draw', 'miss']);
    const events = [shot, hit, death];
    const full = fieldCues(t.state, events, 1);
    const fast = fieldCues(t.state, events, 2);
    expect(full.map((c) => c.kind)).toEqual(['charge', 'draw', 'heavy', 'burn', 'shatter']);
    expect(full.at(-1)!.delay).toBeGreaterThan(full[2].delay);
    full.forEach((c, i) => {
      expect(fast[i].duration * 2).toBe(c.duration);
      expect(fast[i].delay * 2).toBe(c.delay);
    });
  });
});
