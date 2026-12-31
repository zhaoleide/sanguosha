import { describe, expect, it } from 'vitest';
import { buildDeck, CARD_META } from './cards';
import { canRespondWithCard, createGame, getLegalTargetsForCard, getDistance } from './gameEngine';
import { baseHero, HEROES } from './heroes';
import { card, seeded, table } from './testTable';

describe('身份场与牌组', () => {
  it('新牌组保持经典编号，每张牌有元数据与合法花色点数', () => {
    const deck = buildDeck(seeded(3), 'expanded');
    expect(deck).toHaveLength(161);
    expect(new Set(deck.map(c => c.id)).size).toBe(161);
    expect(new Set(deck.map(c => c.name))).toEqual(new Set(Object.keys(CARD_META)));
    expect(new Set(deck.map(c => c.name)).size).toBe(44);
    for (const c of buildDeck(seeded(5))) expect(deck).toContainEqual(c);
    expect(deck.every(c => c.rank > 0 && c.rank < 14)).toBe(true);
  });
  it('八人局一主两忠四反一内，不出现同将的不同形态', () => {
    for (let i = 0; i < 80; i++) {
      const { state } = createGame({ humanHeroId: 'mo_zhenji', seatCount: 8, rng: seeded(i) });
      expect(state.edition).toBe('expanded');
      expect(new Set(state.players.map(p => baseHero(p.heroId))).size).toBe(8);
      expect(state.players.map(p => p.role).sort()).toEqual(['loyalist', 'loyalist', 'monarch', 'rebel', 'rebel', 'rebel', 'rebel', 'renegade']);
      expect(state.players.filter(p => p.roleRevealed)).toHaveLength(1);
      const lord = state.players[state.turnIndex];
      expect(lord.role).toBe('monarch');
      expect(lord.maxHp).toBe(HEROES[lord.heroId].maxHp + 1);
      expect(getDistance(state, 'p_0', 'p_4')).toBe(4);
    }
  });
});

describe('独立结算窗口与复杂响应', () => {
  it('五谷丰登按座次各选一次，一人的无懈不影响其他人', () => {
    const t = table();
    const cancel = card('wuxie');
    t.p(2).hand.push(cancel);
    t.use(card('wugu'));
    expect(t.state.prompt).toMatchObject({ needed: 'wuxie', targetId: 'p_0' });
    t.respond(cancel);
    expect(t.p(0).hand).toHaveLength(0);
    for (let i = 1; i < 8; i++) {
      const prompt = t.state.prompt;
      if (prompt?.type !== 'CHOOSE_CARDS') throw new Error('缺少选牌窗口');
      expect(prompt.playerId).toBe('p_' + i);
      expect(prompt.cards).toHaveLength(9 - i);
      t.choose(prompt.cards[0]);
      expect(t.p(i).hand).toEqual([prompt.cards[0]]);
    }
    expect(t.state.discardPile).toHaveLength(3);
    expect(t.state.prompt?.type).toBe('PLAY_PHASE');
  });
  it('借刀校验两个目标，持刀者可交刀或出杀，由真正的攻击者造成伤害', () => {
    const t = table();
    const blade = card('ice_sword');
    t.p(1).equips.weapon = blade;
    const invalid = card('jiedao');
    t.use(invalid, 1, 5);
    expect(t.p(0).hand).toContainEqual(invalid);
    t.use(card('jiedao'), 1, 2);
    expect(t.p(0).hand).toContainEqual(blade);
    expect(t.p(1).equips.weapon).toBeNull();
    t.p(1).equips.weapon = card('qinggang_sword');
    const sha = card('fire_sha');
    t.p(1).hand = [sha];
    t.use(card('jiedao'), 1, 2);
    expect(t.state.prompt).toMatchObject({ playerId: 'p_1', needed: 'sha' });
    t.respond(sha);
    expect(t.state.prompt).toMatchObject({ playerId: 'p_2', sourceId: 'p_1', needed: 'shan' });
    t.respond();
    expect(t.p(2).hp).toBe(3);
    expect(t.p(1).shaUsedCount).toBe(0);
  });
  it('连环传导等救援结束后再推进，藤甲增伤、白银狮子限伤，原快照不变', () => {
    const t = table();
    const fuel = card('sha', 'heart');
    const reveal = card('shan', 'heart');
    const rescue = card('tao', 'diamond');
    t.p(0).hand.push(fuel);
    t.p(1).hand.push(reveal);
    t.p(1).equips.armor = card('rattan');
    t.p(1).hp = 2;
    t.p(2).equips.armor = card('silver_lion');
    t.p(4).hand.push(rescue);
    t.use(card('tiesuo'), 1, 2);
    t.p(3).chained = true;
    const old = t.state;
    t.use(card('huogong'), 1);
    t.choose(reveal);
    const before = t.state;
    t.choose(reveal);
    expect(t.state).toEqual(before);
    t.choose(fuel);
    expect(t.p(1).hp).toBe(0);
    expect(t.p(2).hp).toBe(4);
    expect(t.state.prompt).toMatchObject({ playerId: 'p_4', needed: 'tao' });
    t.respond(rescue);
    expect(t.state.players.slice(1, 4).map(p => p.hp)).toEqual([1, 3, 2]);
    expect(t.state.players.every(p => !p.chained)).toBe(true);
    expect(old.players[1].chained).toBe(true);
    expect(old.players[1].hp).toBe(2);
  });
  it('铁索可以重铸，不触发集智，也不要求无懈', () => {
    const t = table('huangyueying');
    t.p(1).hand = [card('wuxie')];
    t.use(card('tiesuo'));
    expect(t.p(0).hand).toHaveLength(1);
    expect(t.state.prompt?.type).toBe('PLAY_PHASE');
  });
  it('闪电传给下一席，命中无来源，跳过已有闪电者', () => {
    const t = table();
    const bolt = card('shandian');
    t.use(bolt);
    expect(t.p(0).judges).toEqual([bolt]);
    expect(getLegalTargetsForCard(t.state, t.p(0).id, card('shandian')).playable).toBe(false);
    t.p(0).judges = [];
    t.p(1).judges = [bolt];
    t.p(2).judges = [card('shandian')];
    t.state.drawPile[0] = card('shan', 'heart');
    t.end();
    expect(t.p(3).judges).toEqual([bolt]);
    t.end();
    expect(t.p(2).hp).toBe(1);
    t.end();
    expect(t.state.prompt).toMatchObject({ type: "DISCARD_CARDS", playerId: t.p(2).id, count: 1 });
    t.act({ type: "SUBMIT_DISCARD", playerId: t.p(2).id, cardIds: [t.p(2).hand[0].id] });
    expect(t.p(3).hp).toBe(1);
  });
  it('拼点未亮牌前不暴露对方点数，同点发起者输', () => {
    const t = table('xunyu');
    const a = card('tao', 'heart', 11);
    const b = card('sha', 'club', 11);
    t.p(0).hand = [a];
    t.p(1).hand = [b];
    t.skill('quhu', 1);
    expect(t.state.prompt).toMatchObject({ reason: 'duel', cards: [b] });
    expect(t.state.recentShowcase.some(s => s.card.id === a.id)).toBe(false);
    t.choose(b);
    expect(t.p(0).hp).toBe(3);
    expect(t.p(0).hand).toHaveLength(4);
    expect(t.state.discardPile).toEqual([a, b]);
  });
  it('翻面只跳过一次，食梦与下个回合正常触发', () => {
    const t = table('mo_xiaoqiao');
    t.p(0).hand = [card('sha', 'heart', 13)];
    const b = card('shan', 'club', 6);
    t.p(1).hand = [b];
    t.skill('dieyu', 1);
    t.choose(b);
    expect(t.p(0).hand).toEqual([b]);
    expect(t.p(1).faceDown).toBe(true);
    t.end();
    expect(t.p(1).faceDown).toBe(false);
    expect(t.state).toMatchObject({ turnIndex: 0, dreamSeat: 1, phase: 'play' });
    expect(t.p(0).hand).toHaveLength(3);
    t.end();
    expect(t.state.dreamSeat).toBeUndefined();
    expect(t.state.turnIndex).toBe(2);
    expect(t.p(0).hand).toHaveLength(3);
  });
  it('神魔互为独立武将，月华防护只生效一次且不阻挡体力流失', () => {
    const t = table('shen_diaochan');
    t.p(0).hand = [card('sha')];
    t.skill('fenhui', 1);
    t.use(card('fire_sha'), 1);
    t.respond();
    expect(t.p(1)).toMatchObject({ hp: 4, shield: 0 });
    expect(t.p(0).hand).toHaveLength(1);
    expect(t.p(1).hand).toHaveLength(2);
    const m = table('mo_diaochan');
    m.p(0).shield = 1;
    m.p(1).hand = [card('sha')];
    m.p(2).hand = [card('jiu')];
    m.skill('duopo', 1, 2);
    expect(m.p(0)).toMatchObject({ hp: 3, shield: 1 });
    for (const seat of [1, 2]) {
      expect(m.state.prompt).toMatchObject({ reason: 'mirror', playerId: m.p(seat).id });
      m.choose(m.p(seat).hand[0]);
    }
    expect(m.p(0).hand).toHaveLength(2);
    m.use(card('sha'), 1);
    m.respond();
    expect(m.p(0).hp).toBe(4);
    expect([m.p(1).hp, m.p(2).hp]).toEqual([3, 3]);
  });
  it('神赵云转化发动云腾，武将技能被封时转化失效', () => {
    const t = table('shen_zhaoyun');
    const c = card('shan', 'spade');
    expect(getLegalTargetsForCard(t.state, t.p(0).id, c, 'thunder_sha').validTargetIds).toContain('p_4');
    expect(canRespondWithCard(t.p(0), c, 'sha').valid).toBe(true);
    t.p(0).silenced = true;
    expect(canRespondWithCard(t.p(0), c, 'sha').valid).toBe(false);
  });
});
