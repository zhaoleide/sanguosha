import { describe, expect, it } from 'vitest';
import { getDistance, getLegalTargetsForCard, maxTargets } from './gameEngine';
import { techniques } from './techniques';
import { card, table } from './testTable';

describe('扩展装备结算', () => {
  it('寒冰剑防止整次伤害，先弃装备再弃手牌，判定牌不可选', () => {
    const t = table();
    const ice = card('ice_sword');
    const armor = card('silver_lion');
    const hand = card('sha');
    const delayed = card('shandian');
    t.p(0).equips.weapon = ice;
    t.p(1).hp = 2;
    t.p(1).equips.armor = armor;
    t.p(1).hand = [hand];
    t.p(1).judges = [delayed];
    t.p(1).chained = t.p(2).chained = true;
    t.use(card('fire_sha'), 1);
    t.respond();
    expect(t.state.prompt).toMatchObject({ reason: 'ice', cards: [ice] });
    t.choose(ice);
    const before = t.state;
    t.pick('judge', delayed);
    expect(t.state).toEqual(before);
    t.pick('equip', armor);
    expect(t.p(1).hp).toBe(3);
    t.pick('hand', hand);
    expect(t.p(1)).toMatchObject({ hp: 3, chained: true, hand: [], judges: [delayed] });
    expect(t.p(2)).toMatchObject({ hp: 4, chained: true });
    expect(t.state.prompt?.type).toBe('PLAY_PHASE');
  });

  it('寒冰剑目标仅剩一张牌时，弃完即结束', () => {
    const t = table();
    const ice = t.p(0).equips.weapon = card('ice_sword');
    const only = t.p(1).equips.plusHorse = card('hualiu');
    t.use(card('sha'), 1);
    t.respond();
    t.choose(ice);
    t.pick('equip', only);
    expect(t.p(1).hp).toBe(4);
    expect(t.state.prompt?.type).toBe('PLAY_PHASE');
  });

  it('贯石斧不接受重复费用或弃斧本身，支付两张后保留酒杀加成', () => {
    const t = table();
    const axe = t.p(0).equips.weapon = card('stone_axe');
    const mount = t.p(0).equips.minusHorse = card('dayuan');
    const fee = card('shan');
    const dodge = card('shan');
    t.p(0).hand.push(fee);
    t.p(1).hand.push(dodge);
    t.use(card('jiu'));
    t.use(card('sha'), 1);
    t.respond(dodge);
    expect(t.state.prompt).toMatchObject({ reason: 'axe', count: 2, cards: [fee, mount] });
    const before = t.state;
    t.choose(axe, fee);
    t.choose(fee, fee);
    t.choose(mount);
    expect(t.state).toEqual(before);
    t.choose(fee, mount);
    expect(t.p(0).equips).toMatchObject({ weapon: axe, minusHorse: null });
    expect(t.p(1).hp).toBe(2);
    expect(t.state.prompt?.type).toBe('PLAY_PHASE');
  });

  it('丈八蛇矛两张异色牌为无色，黑色合牌仍受仁王盾阻挡', () => {
    for (const suit of ['heart', 'club'] as const) {
      const t = table();
      t.p(0).equips.weapon = card('serpent_spear');
      t.p(0).hand = [card('jiu'), card('shan', suit)];
      t.p(1).equips.armor = card('renwang_shield');
      t.skill('serpent_spear', 1);
      if (suit === 'heart') t.respond();
      expect(t.p(1).hp).toBe(suit === 'heart' ? 3 : 4);
      expect(t.p(0).shaUsedCount).toBe(1);
      expect(t.state.discardPile).toHaveLength(2);
      expect(t.state.prompt?.type).toBe('PLAY_PHASE');
    }
  });

  it('丈八蛇矛计算红色合牌的激昂，异色组合不发动', () => {
    for (const suit of ['diamond', 'club'] as const) {
      const t = table('sunce');
      t.p(0).equips.weapon = card('serpent_spear');
      t.p(0).hand = [card('jiu', 'heart'), card('tao', suit)];
      t.skill('serpent_spear', 1);
      expect(t.p(0).hand).toHaveLength(suit === 'diamond' ? 1 : 0);
    }
  });

  it('决斗响应可合杀，不能用同一张牌两次，也不能合成闪', () => {
    const t = table();
    const a = card('tao'), b = card('jiu');
    t.p(1).equips.weapon = card('serpent_spear');
    t.p(1).hand = [a, b];
    t.use(card('juedou'), 1);
    const respond = (id: string) => t.act({ type: 'RESPOND_CARD', playerId: 'p_1', cardId: a.id, withCardId: id });
    const before = t.state;
    respond(a.id);
    expect(t.state).toEqual(before);
    respond(b.id);
    expect(t.p(1).hand).toHaveLength(0);
    expect(t.state.prompt).toMatchObject({ playerId: 'p_0', needed: 'sha' });
    t.respond();
    t.p(1).hand = [card('tao'), card('jiu')];
    t.use(card('sha'), 1);
    const current = t.state;
    t.act({ type: 'RESPOND_CARD', playerId: 'p_1', cardId: t.p(1).hand[0].id, withCardId: t.p(1).hand[1].id });
    expect(t.state).toEqual(current);
  });

  it('雌雄双股剑只询问一次，异性目标可弃牌或令来源摸牌', () => {
    for (const pass of [true, false]) {
      const t = table();
      t.p(0).equips.weapon = card('twin_swords');
      const c = card('sha');
      t.p(1).heroId = 'diaochan';
      t.p(1).hand.push(c);
      t.use(card('sha'), 1);
      expect(t.state.prompt).toMatchObject({ reason: 'swords', playerId: 'p_1' });
      if (pass) t.choose();
      else t.choose(c);
      expect(t.p(0).hand).toHaveLength(Number(pass));
      expect(t.p(1).hand).toHaveLength(Number(pass));
      expect(t.state.prompt).toMatchObject({ needed: 'shan' });
      t.respond();
      expect(t.state.prompt?.type).toBe('PLAY_PHASE');
    }
  });

  it('方天画戟只允许末手杀多选，按座次逐个响应，酒只消耗一次', () => {
    const t = table();
    t.p(0).equips.weapon = card('sky_halberd');
    t.p(0).jiuActive = true;
    const sha = card('sha');
    t.p(0).hand = [sha, card('sha')];
    expect(maxTargets(t.p(0), sha)).toBe(1);
    t.p(0).hand.pop();
    expect(maxTargets(t.p(0), sha)).toBe(3);
    const slash = (...targetIds: string[]) => t.act({ type: 'USE_CARD', playerId: 'p_0', cardId: sha.id, targetIds });
    const before = t.state;
    slash('p_7', 'p_1', 'p_3', 'p_4');
    slash('p_1', 'p_1');
    expect(t.state).toEqual(before);
    slash('p_7', 'p_4', 'p_1');
    for (const i of [1, 4, 7]) {
      expect(t.state.prompt).toMatchObject({ playerId: 'p_' + i, needed: 'shan' });
      t.respond();
      expect(t.p(i).hp).toBe(2);
    }
    expect(t.p(0)).toMatchObject({ shaUsedCount: 1, jiuActive: false });
  });

  it('普通杀被藤甲挡下，羽扇转火增伤并传导，青釭剑无视藤甲', () => {
    const t = table('zhangfei');
    t.p(0).equips.weapon = card('vermilion_fan');
    t.p(1).equips.armor = card('rattan');
    t.p(1).chained = t.p(3).chained = true;
    t.use(card('sha'), 1);
    expect(t.p(1)).toMatchObject({ hp: 4, chained: true });
    t.useAs(card('sha'), 'fire_sha', 1);
    t.respond();
    expect(t.p(1)).toMatchObject({ hp: 2, chained: false });
    expect(t.p(3)).toMatchObject({ hp: 2, chained: false });
    t.use(card('qinggang_sword'));
    t.use(card('fire_sha'), 1);
    t.respond();
    expect(t.p(1).hp).toBe(1);
  });

  it.each(['nanman', 'wanjian'] as const)('藤甲免疫 %s 并跳过该角色响应', name => {
    const t = table();
    t.p(1).equips.armor = card('rattan');
    t.use(card(name));
    expect(t.state.prompt?.playerId).toBe('p_2');
    expect(t.p(1).hp).toBe(4);
  });

  it('大宛与防御坐骑叠加时考虑马术、存活座次和最小距离', () => {
    const t = table('machao');
    t.use(card('dayuan'));
    t.p(3).equips.plusHorse = card('zhuahuang');
    expect(getDistance(t.state, 'p_0', 'p_3')).toBe(2);
    expect(getDistance(t.state, 'p_0', 'p_1')).toBe(1);
    t.p(2).alive = false;
    expect(getDistance(t.state, 'p_0', 'p_3')).toBe(1);
    expect(getDistance(t.state, 'p_3', 'p_0')).toBe(2);
  });
});

describe('木牛流马储牌区', () => {
  it('储牌和宝物一起转移，接收者能直接出闪，不能重复打出', () => {
    const t = table();
    const dodge = card('shan');
    const ox = card('wooden_ox');
    t.use(ox);
    t.p(0).hand = [dodge];
    t.skill('wooden_ox', 1);
    expect(t.p(0).stored).toEqual([]);
    expect(t.p(0).equips.treasure).toBeNull();
    expect(t.p(1)).toMatchObject({ hand: [], stored: [dodge], equips: { treasure: ox } });
    expect(t.state.discardPile).not.toContainEqual(dodge);
    t.use(card('sha'), 1);
    t.respond(dodge);
    expect(t.p(1)).toMatchObject({ hp: 4, stored: [] });
    expect(t.state.discardPile.filter(c => c.id === dodge.id)).toHaveLength(1);
  });

  it('每回合限储一次，不占手牌上限，不能当作额外手牌交给其他人', () => {
    const t = table('liubei');
    t.use(card('wooden_ox'));
    const stored = card('wuzhong');
    t.p(0).hand = [stored, card('sha')];
    t.skill('wooden_ox');
    const available = techniques(t.state, t.p(0));
    expect(available.map(x => x.id)).toEqual(['rende']);
    expect(available[0].choices.every(c => !c.cards.some(x => x.id === stored.id))).toBe(true);
    t.act({ type: 'USE_CARD', playerId: 'p_0', cardId: stored.id, targetIds: [] });
    expect(t.p(0).stored).toHaveLength(0);
    expect(t.p(0).hand).toHaveLength(3);
  });

  it('只剩宝物也可拆除，储牌随之进入弃牌堆，不能直接选储牌', () => {
    const t = table();
    const ox = t.p(1).equips.treasure = card('wooden_ox');
    const stored = card('jiu');
    t.p(1).stored = [stored];
    expect(getLegalTargetsForCard(t.state, 'p_0', card('guohe')).validTargetIds).toContain('p_1');
    t.use(card('guohe'), 1);
    const before = t.state;
    t.pick('hand', stored);
    expect(t.state).toEqual(before);
    t.pick('equip', ox);
    expect(t.p(1).stored).toEqual([]);
    expect(t.state.discardPile).toEqual(expect.arrayContaining([ox, stored]));
  });

  it('貂蝉可以用宝物支付离间，储牌不会留在角色身上', () => {
    const t = table('diaochan');
    const ox = t.p(0).equips.treasure = card('wooden_ox');
    const stored = card('sha');
    t.p(0).stored = [stored];
    t.act({ type: 'USE_SKILL', playerId: 'p_0', skillId: 'lijian', cardIds: [ox.id], targetIds: ['p_1', 'p_2'] });
    expect(t.state.prompt).toMatchObject({ needed: 'sha', playerId: 'p_2' });
    expect(t.p(0).stored).toEqual([]);
    expect(t.state.discardPile).toEqual(expect.arrayContaining([ox, stored]));
  });
});
