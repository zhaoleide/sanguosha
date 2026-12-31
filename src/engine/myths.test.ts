import { describe, expect, it } from 'vitest';
import { createGame, getLegalTargetsForCard } from './gameEngine';
import { baseHero, HEROES } from './heroes';
import { MYTHS } from './myths';
import { techniques } from './techniques';
import { card, seeded, table } from './testTable';

describe('神魔独立技能', () => {
  it('六个家族各有独立神、魔将，技能不与原将或另一形态共用', () => {
    const ids = Object.values(MYTHS);
    expect(ids).toHaveLength(12);
    const names = new Set(ids.map(h => baseHero(h.id)));
    expect(names.size).toBe(6);
    for (const base of names) {
      const forms = ids.filter(h => baseHero(h.id) === base);
      expect(forms.map(h => h.faction).sort()).toEqual(['mo', 'shen']);
      const all = [HEROES[base], ...forms];
      const skills = all.flatMap(h => h.skills.map(s => s.id));
      expect(new Set(skills).size).toBe(skills.length);
      expect(new Set(all.map(h => h.portrait)).size).toBe(3);
    }
  });

  it('龙翔可将黑牌转成远程雷杀，云腾每回合限摸一张', () => {
    const t = table('shen_zhaoyun');
    t.p(0).extraShaAllowance++;
    t.p(4).chained = t.p(5).chained = true;
    t.useAs(card('shan', 'club'), 'thunder_sha', 4);
    expect(t.p(0).hand).toHaveLength(1);
    t.respond();
    expect([t.p(4).hp, t.p(5).hp]).toEqual([3, 3]);
    t.useAs(card('jiu', 'spade'), 'thunder_sha', 4);
    t.respond();
    expect(t.p(4).hp).toBe(2);
    expect(t.p(0).hand).toHaveLength(1);
  });

  it('回合外龙翔可以红牌响应闪', () => {
    const t = table();
    t.p(1).heroId = 'shen_zhaoyun';
    const red = card('tao', 'heart');
    t.p(1).hand = [red];
    t.use(card('sha'), 1);
    t.respond(red);
    expect(t.p(1).hp).toBe(4);
    expect(t.p(1).hand).toHaveLength(1);
    expect(t.p(1).hand).not.toContainEqual(red);
  });

  it('逆鳞流失体力换摸牌和出杀次数，骨龙只给首击加伤', () => {
    const t = table('mo_zhaoyun');
    t.p(0).hp = 3;
    t.skill('nilin');
    expect(t.p(0)).toMatchObject({ hp: 2, extraShaAllowance: 1 });
    expect(t.p(0).hand).toHaveLength(2);
    expect(techniques(t.state, t.p(0))).toHaveLength(0);
    for (const hp of [2, 1]) {
      const cardId = t.p(0).hand[0].id;
      t.act({ type: 'USE_CARD', playerId: 'p_0', targetIds: ['p_1'], cardId });
      t.respond();
      expect(t.p(1).hp).toBe(hp);
    }
    expect(getLegalTargetsForCard(t.state, 'p_0', card('sha')).playable).toBe(false);
  });

  it('天威按实际伤害累计战意，六臂支付三点依次攻击三人', () => {
    const t = table('shen_lubu');
    t.p(0).rage = 2;
    t.use(card('sha'), 1);
    t.respond();
    expect(t.p(0).rage).toBe(3);
    t.p(3).shield = 1;
    t.skill('liubi', 1, 3, 5);
    expect([t.p(1).hp, t.p(3).hp, t.p(5).hp]).toEqual([2, 4, 3]);
    expect(t.p(3).shield).toBe(0);
    expect(t.p(0).rage).toBe(2);
    t.p(0).rage = 6;
    expect(techniques(t.state, t.p(0))).toHaveLength(0);
  });

  it('天威承受伤害时也累计，最高六点', () => {
    const t = table();
    t.p(1).heroId = 'shen_lubu';
    t.p(1).rage = 5;
    t.use(card('jiu'));
    t.use(card('sha'), 1);
    t.respond();
    expect(t.p(1)).toMatchObject({ hp: 2, rage: 6 });
  });

  it('崩山只攻击距离一的角色，先结算血契与反贼奖励，再流失体力', () => {
    const t = table('mo_lubu');
    t.p(0).hand = [card('sha')];
    t.p(0).hp = 1;
    t.p(1).hp = 1;
    t.p(7).equips.armor = card('rattan');
    t.skill('bengshan');
    expect(t.p(1).alive).toBe(false);
    expect(t.p(7).hp).toBe(2);
    expect(t.p(2).hp).toBe(4);
    expect(t.p(0)).toMatchObject({ hp: 1, alive: true });
    expect(t.p(0).hand).toHaveLength(4);
  });

  it('星盘开局七星独立于手牌，换入红星可用于星落治疗', () => {
    const { state } = createGame({ humanHeroId: 'shen_zhugeliang', preferredRole: 'monarch', rng: seeded(2) });
    const z = state.players[0];
    expect(z.stars).toHaveLength(7);
    expect(z.stars.some(c => z.hand.includes(c))).toBe(false);
    const t = table('shen_zhugeliang');
    const oldStar = card('sha');
    const red = card('shan', 'heart');
    t.p(0).stars = [oldStar, card('shan', 'club')];
    t.p(0).hand = [red];
    t.p(2).hp = 2;
    const before = t.state;
    t.skill('xingpan');
    expect(t.p(0).stars[0]).toEqual(red);
    expect(t.p(0).hand).toEqual([oldStar]);
    expect(before.players[0].stars[0]).toEqual(oldStar);
    t.skill('xingluo', 2);
    expect(t.p(2).hp).toBe(3);
    expect(t.p(0).stars).toHaveLength(1);
    expect(t.state.discardPile).toEqual([red]);
    expect(techniques(t.state, t.p(0))).toHaveLength(0);
  });

  it('黑星不能对自己使用，改目标后触发雷电传导', () => {
    const t = table('shen_zhugeliang');
    const black = card('jiu');
    t.p(0).stars = [black];
    t.p(2).chained = t.p(4).chained = true;
    const before = t.state;
    t.act({ type: 'USE_TECHNIQUE', skillId: 'xingluo', cardIds: [black.id], targetIds: ['p_0'], playerId: 'p_0' });
    expect(t.state).toEqual(before);
    t.skill('xingluo', 4);
    expect([t.p(2).hp, t.p(4).hp]).toEqual([3, 3]);
    expect(t.p(0).stars).toHaveLength(0);
  });

  it('傀儡拒绝出杀时扣除体力并触发引戏，不消耗护盾', () => {
    const t = table('mo_zhugeliang');
    t.p(0).hand = [card('guohe')];
    t.p(1).shield = 1;
    t.p(1).hand = [card('sha')];
    t.skill('kuilei', 1, 2);
    expect(t.state.prompt).toMatchObject({ needed: 'sha', playerId: 'p_1', targetId: 'p_2' });
    t.respond();
    expect(t.p(1)).toMatchObject({ hp: 3, shield: 1 });
    expect(t.p(0).hand).toHaveLength(1);
  });

  it('傀儡出杀按受控者的攻击范围判断，未造成体力流失时不引戏', () => {
    const t = table('mo_zhugeliang');
    const fee = card('guohe');
    const attack = card('fire_sha');
    t.p(0).hand = [fee];
    t.p(1).hand = [attack];
    const before = t.state;
    t.act({ type: 'USE_TECHNIQUE', skillId: 'kuilei', cardIds: [fee.id], targetIds: ['p_1', 'p_7'], playerId: 'p_0' });
    expect(t.state).toEqual(before);
    t.skill('kuilei', 1, 2);
    t.respond(attack);
    t.respond();
    expect(t.p(1).shaUsedCount).toBe(0);
    expect(t.p(2).hp).toBe(3);
    expect(t.p(0).hand).toHaveLength(0);
  });

  it('灵汐可选自己与另一人，解除连环并各摸一张牌', () => {
    const t = table('shen_zhenji');
    t.p(0).hand = [card('sha', 'diamond')];
    t.p(0).chained = t.p(2).chained = true;
    t.skill('lingxi', 0, 2);
    for (const seat of [0, 2]) {
      expect(t.p(seat).hand).toHaveLength(1);
      expect(t.p(seat).chained).toBe(false);
    }
  });

  it('洛水阻止首次属性伤害和传导，再次受击会正常传播', () => {
    const t = table('zhangfei');
    t.p(1).heroId = 'shen_zhenji';
    t.p(1).chained = t.p(2).chained = true;
    t.use(card('fire_sha'), 1);
    t.respond();
    expect(t.p(1)).toMatchObject({ hp: 4, chained: true });
    expect(t.p(1).hand).toHaveLength(1);
    t.use(card('thunder_sha'), 1);
    t.respond();
    expect(t.p(1)).toMatchObject({ hp: 3, chained: false });
    expect(t.p(2)).toMatchObject({ hp: 3, chained: false });
    expect(t.p(1).hand).toHaveLength(1);
  });

  it('玄潮连环，溺水以黑牌转火攻，传导只触发一次摸牌', () => {
    const t = table('mo_zhenji');
    t.p(0).hand = [card('jiu')];
    t.skill('xuanchao', 1, 2);
    const fuel = card('shan', 'heart');
    const reveal = card('sha', 'heart');
    t.p(1).hand = [reveal];
    t.p(0).hand = [fuel];
    t.useAs(card('jiu', 'club'), 'huogong', 1);
    t.choose(reveal);
    t.choose(fuel);
    expect([t.p(1).hp, t.p(2).hp]).toEqual([3, 3]);
    expect(t.p(0).hand).toHaveLength(1);
  });

  it('朝阳送红牌并回复体力，涅槃只有一次且会解除翻面', () => {
    const t = table('shen_xiaoqiao');
    const gift = card('sha', 'heart');
    t.p(0).hand = [gift];
    t.p(1).hp = 1;
    t.skill('chaoyang', 1);
    expect(t.p(1)).toMatchObject({ hand: [gift], hp: 2 });
    expect(t.p(0).hand).toHaveLength(1);
    const enemy = table('zhangfei');
    enemy.p(1).heroId = 'shen_xiaoqiao';
    enemy.p(1).hp = 1;
    enemy.p(1).chained = enemy.p(1).faceDown = true;
    enemy.use(card('sha'), 1);
    enemy.respond();
    expect(enemy.p(1)).toMatchObject({ hp: 2, faceDown: false, chained: false, limitedUsed: true });
    expect(enemy.p(1).hand).toHaveLength(2);
    enemy.use(card('jiu'));
    enemy.use(card('sha'), 1);
    enemy.respond();
    expect(enemy.p(1).alive).toBe(false);
  });

  it('蝶狱拼点失败流失体力，不当作受到伤害', () => {
    const t = table('mo_xiaoqiao');
    t.p(0).shield = 1;
    t.p(0).hand = [card('sha', 'club', 6)];
    const high = card('shan', 'diamond', 12);
    t.p(1).hand = [high];
    t.skill('dieyu', 1);
    t.choose(high);
    expect(t.p(0)).toMatchObject({ hp: 3, shield: 1 });
    expect(t.p(1).faceDown).toBe(false);
  });
});
