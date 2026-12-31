import { it, expect, describe } from 'vitest';
import { computeAiAction } from './ai';
import { table, card } from './testTable';

function fight() {
  const t = table('caocao');
  t.state.difficulty = 'expert';
  t.p(1).monarchHostility = 70;
  for (const p of t.state.players.slice(2)) p.monarchHostility = -55;
  return t;
}
describe('军师的控场、爆发与协防', () => {
  it('不用黑杀打仁王盾，同一手牌对藤甲改用火杀', () => {
    const t = fight(),
      basic = card('sha'),
      red = card('sha', 'heart'),
      fire = card('fire_sha', 'diamond');
    t.p(0).hand = [basic, red, fire];
    t.p(1).equips.armor = card('renwang_shield');
    expect(computeAiAction(t.state)).toMatchObject({ cardId: red.id });
    t.p(1).equips.armor = card('rattan');
    expect(computeAiAction(t.state)).toMatchObject({ cardId: fire.id });
  });
  it('同为致命伤时不浪费酒，不花酒突破白银狮子上限', () => {
    const t = fight(),
      hit = card('sha'),
      wine = card('jiu');
    t.p(0).hand = [hit, wine];
    t.p(1).hp = 1;
    expect(computeAiAction(t.state)).toMatchObject({ cardId: hit.id });
    t.p(1).hp = 2;
    expect(computeAiAction(t.state)).toMatchObject({ cardId: wine.id });
    t.p(1).equips.armor = card('silver_lion');
    expect(computeAiAction(t.state)).toMatchObject({ cardId: hit.id });
  });
  it('横置的残血同伴会被波及时改用普杀，无安全目标则忍住群攻', () => {
    const t = fight(),
      fire = card('fire_sha'),
      normal = card('sha');
    t.p(1).chained = t.p(3).chained = true;
    t.p(3).hp = 1;
    t.p(0).hand = [fire, normal];
    expect(computeAiAction(t.state)).toMatchObject({ cardId: normal.id });
    t.p(0).hand = [card('wanjian'), fire];
    expect(computeAiAction(t.state).type).toBe('END_PLAY_PHASE');
    t.p(3).chained = false;
    t.p(4).chained = true;
    t.p(4).monarchHostility = 75;
    t.p(0).hand = [normal, fire];
    expect(computeAiAction(t.state)).toMatchObject({ cardId: fire.id });
  });
  it('能直接点燃藤甲时先打火杀，受伤同伴有危险时会留最后一张桃', () => {
    const t = fight(),
      fire = card('fire_sha'),
      trick = card('guohe'),
      heal = card('tao');
    t.p(1).equips.armor = card('rattan');
    t.p(1).hp = 2;
    t.p(0).hand = [fire, trick];
    expect(computeAiAction(t.state)).toMatchObject({ cardId: fire.id });
    t.p(0).hp = 3;
    t.p(4).hp = 1;
    t.p(0).hand = [heal];
    expect(computeAiAction(t.state).type).toBe('END_PLAY_PHASE');
    t.p(0).hp = 1;
    expect(computeAiAction(t.state)).toMatchObject({ cardId: heal.id });
  });
  it('能先用过河拆桥破防，确认无闪机会再酒杀', () => {
    const t = fight(),
      hit = card('sha'),
      trick = card('guohe'),
      wine = card('jiu');
    t.p(1).equips.armor = card('renwang_shield');
    t.p(0).hand = [wine, hit, trick];
    t.act(computeAiAction(t.state));
    expect(t.state.prompt?.type).toBe('PICK_TARGET_CARD');
    t.act(computeAiAction(t.state));
    expect(t.p(1).equips.armor).toBeNull();
    expect(computeAiAction(t.state)).toMatchObject({ cardId: wine.id });
  });
  it('入门档先打出一张可用杀，军师档先控局，三档都能完成出牌流程', () => {
    const t = fight(),
      hit = card('sha'),
      draw = card('wuzhong');
    t.p(0).hand = [hit, draw];
    t.state.difficulty = 'casual';
    expect(computeAiAction(t.state)).toMatchObject({ cardId: hit.id });
    t.state.difficulty = 'standard';
    expect(computeAiAction(t.state)).toMatchObject({ cardId: draw.id });
    t.state.difficulty = 'expert';
    expect(computeAiAction(t.state)).toMatchObject({ cardId: draw.id });
  });
});

it('入门档单挑也能用酒杀击穿每回合恢复的护盾', () => {
  const t = fight();
  t.state.difficulty = 'casual';
  for (const p of t.state.players.slice(2)) p.alive = false;
  t.p(1).heroId = 'xingcai';
  t.p(1).shield = 1;
  t.p(0).hand = [card('sha'), card('jiu')];
  expect(computeAiAction(t.state)).toMatchObject({ cardId: t.p(0).hand[1].id });
});

it('单挑时神甄姬保留能破盾的红杀，不用于无异常状态的灵汐', () => {
  const t = fight();
  for (const p of t.state.players.slice(2)) p.alive = false;
  t.p(0).heroId = 'shen_zhenji';
  t.p(1).heroId = 'xingcai';
  t.p(1).shield = 1;
  t.p(0).hand = [card('sha', 'heart'), card('jiu')];
  expect(computeAiAction(t.state)).toMatchObject({ type: 'USE_CARD', cardId: t.p(0).hand[1].id });
});

it('军师保留最后一张桃，不把救命牌拿去突袭或换盾', () => {
  const t = fight();
  t.p(3).hp = 1;
  t.p(1).hand = [card('sha')];
  t.p(0).hand = [card('tao', 'heart')];
  for (const id of ['zhangliao', 'xingcai'] as const) {
    t.p(0).heroId = id;
    expect(computeAiAction(t.state).type).toBe('END_PLAY_PHASE');
  }
  t.p(0).heroId = 'caojie';
  expect(computeAiAction(t.state)).toMatchObject({ type: 'USE_TECHNIQUE', skillId: 'huimin', targetIds: ['p_3'] });
});

it('军师留无懈救后排濒危队友，不从对方手牌读取闪', () => {
  const t = fight(),
    counter = card('wuxie');
  t.p(2).monarchHostility = 68;
  t.p(2).hp = 1;
  t.p(3).hand = [counter];
  t.use(card('wanjian'));
  expect(t.state.prompt).toMatchObject({ playerId: 'p_3', targetId: 'p_1' });
  expect(computeAiAction(t.state)).toMatchObject({ cardId: null });
  t.p(2).hand = [card('shan')];
  expect(computeAiAction(t.state)).toMatchObject({ cardId: null });
  t.p(2).equips.armor = card('rattan');
  expect(computeAiAction(t.state)).toMatchObject({ cardId: counter.id });
});

it('友方拆除唯一的延时锦囊时不误用无懈阻挠', () => {
  const t = fight(),
    counter = card('wuxie');
  t.p(4).role = 'loyalist';
  t.p(4).hand = [counter];
  t.p(3).judges = [card('lebusishu')];
  t.use(card('guohe'), 3);
  expect(t.state.prompt).toMatchObject({ needed: 'wuxie', playerId: 'p_4' });
  expect(computeAiAction(t.state)).toMatchObject({ cardId: null });
});
