import { describe, it, expect } from 'vitest';
import { createGame } from './gameEngine';
import { adjustHostility } from './rules';
import { computeAiAction, evaluateRelation } from './ai';
import { temperament, recollection, renegadePlan } from './counsel';
import { table, card, seeded } from './testTable';
import { HERO_LIST } from './heroes';

describe('军师只凭公开情报判断身份', () => {
  it('同种子各档得到相同座次、装备、手牌与牌堆', () => {
    const deal = (difficulty: 'casual' | 'standard' | 'expert') => {
      const { state } = createGame({ humanHeroId: 'liubei', rng: seeded(300), difficulty });
      expect(state.difficulty).toBe(difficulty);
      return [state.players, state.drawPile];
    };
    expect(deal('casual')).toEqual(deal('standard'));
    expect(deal('expert')).toEqual(deal('standard'));
    expect(new Set(HERO_LIST.map((h) => temperament(h.id).name)).size).toBe(4);
  });

  it('定向记住攻击、受助和回合衰减，行动不污染上一步', () => {
    const t = table();
    const victim = t.p(1),
      source = t.p(0),
      before = t.state;
    const target = t.p(2);
    const base = evaluateRelation(t.state, victim, target);
    adjustHostility(t.state, target.id, victim.id, 'attack');
    expect(evaluateRelation(t.state, victim, target)).toBeLessThan(base);
    expect(recollection(t.state, victim, target)).toBeLessThan(0);
    expect(recollection(t.state, t.p(3), target)).toBe(0);
    adjustHostility(t.state, target.id, victim.id, 'help');
    adjustHostility(t.state, target.id, victim.id, 'help');
    expect(evaluateRelation(t.state, victim, target)).toBeGreaterThan(base);
    t.use(card('sha'), 1);
    expect(recollection(before, victim, source)).toBe(0);
    expect(recollection(t.state, t.p(1), t.p(0))).toBeLessThan(0);
    t.state.round += 10;
    expect(recollection(t.state, t.p(1), t.p(2))).toBe(0);
  });

  it('内奸可藏忠，公认保皇方占明显优势时反制，危局救主，单挑才弑君', () => {
    const t = table();
    t.state.difficulty = 'expert';
    const spy = t.p(7),
      king = t.p(0);
    expect(renegadePlan(t.state, spy)).toBe('mask');
    expect(evaluateRelation(t.state, spy, king)).toBeGreaterThanOrEqual(40);
    t.p(1).monarchHostility = 75;
    t.p(1).hp = 1;
    t.p(5).monarchHostility = -65;
    t.p(6).monarchHostility = -45;
    expect(renegadePlan(t.state, spy)).toBe('balance');
    expect(evaluateRelation(t.state, spy, t.p(5))).toBeLessThan(evaluateRelation(t.state, spy, t.p(1)));
    king.hp = 0;
    expect(renegadePlan(t.state, spy)).toBe('support');
    spy.hand = [card('tao')];
    t.state.prompt = {
      type: 'ASK_RESPONSE_CARD',
      playerId: spy.id,
      needed: 'tao',
      targetId: king.id,
      sourceId: t.p(1).id,
      promptText: '求桃',
    };
    expect(computeAiAction(t.state)).toMatchObject({ cardId: spy.hand[0].id });
    king.hp = 2;
    for (const p of t.state.players.slice(1, 7)) p.alive = false;
    expect(renegadePlan(t.state, spy)).toBe('duel');
    expect(evaluateRelation(t.state, spy, king)).toBe(-100);
  });

  it('暗换其他玩家的未亮身份、牌面、牌堆和玩家身份标记不会影响决策', () => {
    const t = table('zhugeliang');
    t.state.difficulty = 'expert';
    t.p(0).hand = [card('sha'), card('fire_sha'), card('jiu'), card('guohe')];
    for (const p of t.state.players.slice(1)) p.hand = [card('tao')];
    t.p(1).monarchHostility = 63;
    t.p(7).monarchHostility = 55;
    const original = computeAiAction(t.state);
    const swap = structuredClone(t.state);
    swap.drawPile = [card('wuxie')];
    for (const p of swap.players.slice(1)) {
      p.role = t.p(8 - p.seat).role;
      p.guessedRole = 'rebel';
      p.hand = [card('shan')];
    }
    expect(computeAiAction(swap)).toEqual(original);
  });
});

it('反贼全部明置阵亡后，即使主公残血、自己伪装得很好，内奸仍须清除忠臣', () => {
  const t = table();
  for (const p of t.state.players.slice(1, 5)) {
    p.alive = false;
    p.roleRevealed = true;
  }
  for (const p of t.state.players) p.monarchHostility = -100;
  t.p(0).hp = 1;
  for (const difficulty of ['casual', 'standard', 'expert'] as const) {
    t.state.difficulty = difficulty;
    expect(evaluateRelation(t.state, t.p(7), t.p(6))).toBeLessThan(-40);
    expect(evaluateRelation(t.state, t.p(7), t.p(0))).toBeGreaterThan(40);
  }
});

it('拆除队友的乐不思蜀记作援助，不误判为攻击', () => {
  const t = table();
  const delay = card('lebusishu');
  t.p(2).judges = [delay];
  t.use(card('guohe'), 2);
  t.pick('judge', delay);
  expect(recollection(t.state, t.p(2), t.p(0))).toBeGreaterThan(0);
});

it('反贼全灭后识破全场伪忠造成的僵局，内奸刘备不再把进攻牌都送给主公', () => {
  const t = table();
  for (const p of t.state.players.slice(1, 5)) {
    p.alive = false;
    p.roleRevealed = true;
  }
  for (const p of t.state.players) p.monarchHostility = -100;
  const spy = t.p(7);
  spy.heroId = 'liubei';
  spy.hand = [card('sha'), card('shan'), card('jiu')];
  t.state.prompt = { type: 'PLAY_PHASE', playerId: spy.id };
  t.state.turnIndex = 7;
  expect(computeAiAction(t.state)).toMatchObject({ type: 'USE_CARD', cardId: spy.hand[2].id });
  // The court must be able to identify a suspect from a public betrayal.
  adjustHostility(t.state, spy.id, t.p(5).id, 'attack');
  for (const i of [0, 5, 6]) expect(evaluateRelation(t.state, t.p(i), spy)).toBeLessThan(-40);
});
