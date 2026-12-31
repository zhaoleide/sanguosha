import { describe, expect, it } from 'vitest';
import { attackForecast, canPassAutomatically } from './combatGuide';
import { applyAction } from './gameEngine';
import { card, table } from './testTable';
import type { GamePrompt } from './types';
import { flightDelay, impactDelay, arrival, shotDuration } from '../vfx/timing';

describe('公开战局预估', () => {
  it('按正式结算顺序计算酒杀、东风、古锭刀、藤甲、护盾和连环', () => {
    const t = table('lubu');
    const [p, victim, linked, seer] = t.state.players;
    p.equips.weapon = card('guding_blade');
    victim.equips.armor = card('rattan');
    victim.hp = victim.maxHp = 6;
    p.jiuActive = victim.chained = linked.chained = true;
    victim.shield = 1;
    seer.heroId = 'shen_zhugeliang';
    seer.myth.sky = 'wind';
    const sha = card('sha');
    const snapshot = structuredClone(t.state);
    expect(attackForecast(t.state, p, victim, sha)).toMatchObject({
      amount: 4,
      element: 'fire',
      dodges: 2,
      linked: [linked.id],
    });
    expect(t.state).toEqual(snapshot);
    t.use(sha, 1);
    t.respond();
    expect(t.p(1).hp).toBe(2);
  });
  it('预估不读对方身份、手牌内容或判定牌，不把大雾、仁王盾和溯月报成击杀', () => {
    const t = table('guanyu');
    const [p, target, mirror] = t.state.players;
    target.equips.armor = card('renwang_shield');
    target.hand.push(card('tao'));
    expect(attackForecast(t.state, p, target, card('sha')).amount).toBe(0);
    const sha = card('sha', 'heart');
    const first = attackForecast(t.state, p, target, sha);
    expect(first.amount).toBe(1);
    target.hand = [card('shan')];
    target.role = 'loyalist';
    t.state.drawPile.reverse();
    expect(attackForecast(t.state, p, target, sha)).toEqual(first);
    target.hp = 1;
    target.myth.moonOwner = mirror.id;
    mirror.heroId = 'shen_diaochan';
    mirror.myth.moon = 1;
    target.shield = 1;
    target.shieldOwner = mirror.id;
    p.jiuActive = true;
    expect(attackForecast(t.state, p, target, sha)).toMatchObject({ amount: 0, reason: '溯月' });
    t.p(4).myth.sky = 'mist';
    target.myth.mist = true;
    expect(attackForecast(t.state, p, target, sha)).toMatchObject({ amount: 0, reason: '大雾' });
  });
  it('区分铁索伤害、体力流失和人物减伤', () => {
    const t = table('mo_zhaoyun');
    const [p, target] = t.state.players;
    p.hp = 2;
    target.heroId = 'shen_zhenji';
    const sha = card('thunder_sha');
    const predict = () => attackForecast(t.state, p, target, sha);
    expect(predict().amount).toBe(1);
    target.turnUses.luoshui = true;
    expect(predict().amount).toBe(2);
    target.equips.armor = card('silver_lion');
    expect(predict().amount).toBe(1);
    p.heroId = 'zhangchunhua';
    p.jiuActive = target.chained = t.p(2).chained = true;
    expect(predict()).toMatchObject({ amount: 2, loss: true, linked: [] });
  });
});

describe('安全跳过无牌响应', () => {
  it('保留转化、木牛、护驾、八卦阵、丈八、濒死、试招和非本人响应', () => {
    const t = table('zhaoyun');
    const p = t.p(0);
    const ask = (needed: 'sha' | 'shan' | 'tao_or_jiu', extra = {}) => {
      t.state.prompt = {
        type: 'ASK_RESPONSE_CARD',
        playerId: p.id,
        needed,
        promptText: '',
        ...extra,
      } as GamePrompt;
      return canPassAutomatically(t.state);
    };
    expect(ask('shan')).toBe(true);
    expect(ask('shan', { allowHujia: true })).toBe(false);
    expect(ask('shan', { allowEightTrigrams: true })).toBe(false);
    expect(ask('shan', { playerId: t.p(1).id })).toBe(false);
    expect(ask('tao_or_jiu')).toBe(false);
    p.stored.push(card('fire_sha'));
    expect(ask('shan')).toBe(false);
    p.stored = [];
    p.hand = [card('tao'), card('wuxie')];
    p.equips.weapon = card('serpent_spear');
    expect(ask('sha')).toBe(false);
    p.hand.pop();
    expect(ask('sha')).toBe(true);
    t.state.practice = true;
    expect(ask('sha')).toBe(false);
  });
});

it('酒杀蓄势只在出刀时播放，标记跨过响应保留至真正命中', () => {
  const t = table();
  const p = t.p(0);
  p.jiuActive = true;
  const c = card('sha');
  p.hand = [c];
  const { state, events } = applyAction(t.state, {
    type: 'USE_CARD',
    playerId: p.id,
    cardId: c.id,
    targetIds: ['p_1'],
  });
  const shot = events.find((e) => e.type === 'VFX_SHOT')!;
  expect(shot).toMatchObject({ charged: true });
  expect(flightDelay(events, shot, 1)).toBeGreaterThan(100);
  expect(impactDelay(events, 'p_1', 2)).toBe((flightDelay(events, shot, 1) + arrival * shotDuration) / 2);
  const hit = applyAction(state, { type: 'RESPOND_CARD', playerId: 'p_1', cardId: null });
  expect(hit.events.find((e) => e.type === 'DAMAGE')).toMatchObject({ charged: true, amount: 2 });
  expect(impactDelay(hit.events, 'p_1', 1)).toBe(0);
});
