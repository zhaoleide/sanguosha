import { describe, it, expect } from 'vitest';
import { table, card, seeded } from './testTable';
import { beginJourney, depart, makeStage, type BoonId } from './journey';
import { createGame, getLegalTargetsForCard } from './gameEngine';
import { moonRelease } from './mythState';
import type { DamageFrame } from './types';

function equipped(...loot: BoonId[]) {
  return makeStage({ ...depart(beginJourney('zhaoyun', 'expert', 77), 0), loot });
}

function battle(...loot: BoonId[]) {
  const t = table();
  t.state.scenario = equipped(...loot);
  t.p(0).turnUses.marching = true;
  const hit = (targetId: string, amount: number, extra: Partial<DamageFrame> = {}) => {
    t.state.stack.push({
      type: 'RESOLVE_DAMAGE',
      amount,
      element: 'normal',
      targetId,
      sourceId: targetId === 'p_0' ? 'p_1' : 'p_0',
      ...extra,
    });
    t.use(card('wuzhong'));
  };
  return {
    ...t,
    hit,
    get state() {
      return t.state;
    },
  };
}

describe('远征中的战利品结算', () => {
  it('奇兵、金城可升级，回春增加生命上限，每件装备实际离开牌堆', () => {
    const scenario = equipped('sword', 'trigrams', 'provision', 'provision', 'heart', 'ward', 'ward');
    const { state } = createGame({ humanHeroId: 'zhaoyun', scenario, rng: seeded(102) });
    const p = state.players[0];
    expect(p.shield).toBe(2);
    expect(p.hand.length).toBe(10);
    expect(p.maxHp).toBe(6);
    expect(p.equips.weapon?.name).toBe('qinggang_sword');
    expect(p.equips.armor?.name).toBe('eight_trigrams');
    for (const c of [p.equips.weapon, p.equips.armor]) expect(state.drawPile).not.toContainEqual(c);
  });
  it('绝影对杀和有距离的锦囊生效', () => {
    const scenario = equipped('reach');
    const { state } = createGame({ humanHeroId: 'zhaoyun', scenario, rng: seeded(10) });
    const [actor, enemy] = state.players;
    enemy.heroId = 'zhaoyun';
    enemy.equips.plusHorse = card('dilu');
    enemy.hand = [card('shan')];
    for (const c of [card('shunshou'), card('sha')]) {
      expect(getLegalTargetsForCard(state, actor.id, c).validTargetIds).toContain(enemy.id);
      actor.unlimitedRangeThisTurn = false;
      expect(getLegalTargetsForCard(state, actor.id, c).validTargetIds).not.toContain(enemy.id);
      actor.unlimitedRangeThisTurn = true;
    }
  });
  it('集智只奖励当回合首张非延时锦囊', () => {
    const t = battle('scroll');
    t.use(card('lebusishu'), 1);
    expect(t.p(0).hand).toHaveLength(0);
    t.use(card('wuzhong'));
    expect(t.p(0).hand).toHaveLength(4);
    t.use(card('wuzhong'));
    expect(t.p(0).hand).toHaveLength(6);
  });
  it('乘胜只计算该回合首次伤害，护盾抵消和体力流失不消耗机会', () => {
    const t = battle('harvest');
    t.p(0).hp = 2;
    t.p(1).shield = 1;
    t.hit('p_1', 1);
    expect(t.p(0).hp).toBe(2);
    t.hit('p_1', 1, { isHpLoss: true });
    expect(t.p(0).hp).toBe(2);
    t.hit('p_1', 1);
    expect(t.p(0).hp).toBe(3);
    t.hit('p_2', 1);
    expect(t.p(0).hp).toBe(3);
  });
  it('还魂能从负体力恢复并摸两张，第二次濒死照常询问救援', () => {
    const t = battle('rebirth');
    t.p(0).hp = 1;
    t.hit('p_0', 3);
    expect(t.p(0).hp).toBe(1);
    expect(t.p(0).hand).toHaveLength(4);
    t.p(0).hand.push(card('tao', 'heart'));
    t.hit('p_0', 1);
    expect(t.p(0).hp).toBe(0);
    expect(t.state.prompt).toMatchObject({ type: 'ASK_RESPONSE_CARD', needed: 'tao_or_jiu' });
  });
  it('多层盾每次只用一层，解除月镜不能带走首领后续获得的护盾', () => {
    const t = battle();
    const p = t.p(1);
    p.myth.moonOwner = p.shieldOwner = 'p_1';
    p.shield = 3;
    moonRelease(p);
    expect(p.shield).toBe(2);
    t.hit('p_1', 2);
    expect(t.p(1).hp).toBe(3);
    expect(t.p(1).shield).toBe(1);
  });
});
