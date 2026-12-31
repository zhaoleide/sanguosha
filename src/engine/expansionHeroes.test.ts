import { describe, expect, it } from 'vitest';
import { getAttackRange, getHandLimit, getLegalTargetsForCard } from './gameEngine';
import { techniques } from './techniques';
import { card, table } from './testTable';

describe('新增蜀将', () => {
  it('仁德一次可以送出三张牌，拒绝重复费用，最多回复一点', () => {
    const t = table('liubei');
    t.p(0).hp = 2;
    const hand = [card('jiu'), card('shan'), card('sha')];
    t.p(0).hand = [...hand];
    const move = (cardIds: string[]) => t.act({
      type: 'USE_TECHNIQUE', skillId: 'rende', playerId: 'p_0', cardIds, targetIds: ['p_1'],
    });
    const before = t.state;
    move([hand[0].id, hand[0].id]);
    expect(t.state).toEqual(before);
    move(hand.map(c => c.id));
    expect(t.p(1).hand).toEqual(hand);
    expect(t.p(0)).toMatchObject({ hand: [], hp: 3 });
    t.p(0).hand.push(card('shan'));
    expect(techniques(t.state, t.p(0))).toEqual([]);
  });

  it('聚义只给有其他蜀将在场的主公多摸一张', () => {
    for (const lord of [true, false]) {
      const t = table();
      t.p(1).heroId = 'liubei';
      if (lord) {
        t.p(0).role = 'rebel';
        t.p(1).role = 'monarch';
      }
      t.end();
      expect(t.p(1).hand).toHaveLength(lord ? 3 : 2);
    }
  });

  it('武圣可转红牌，赤心无视藤甲，不能拿黑牌伪造杀', () => {
    const t = table('guanyu');
    const invalid = card('shan', 'club');
    t.p(1).equips.armor = card('rattan');
    t.useAs(invalid, 'sha', 1);
    expect(t.p(0).hand).toEqual([invalid]);
    t.useAs(card('shan', 'diamond'), 'sha', 1);
    expect(t.state.prompt).toMatchObject({ needed: 'shan' });
    t.respond();
    expect(t.p(1).hp).toBe(3);
  });

  it('咆哮不限次数，断喝只在第二张杀时生效', () => {
    const t = table('zhangfei');
    for (let i = 0; i < 3; i++) {
      t.use(card('sha'), 1);
      t.respond();
      expect(t.p(0).hand).toHaveLength(i ? 2 : 0);
    }
    expect(t.p(0).shaUsedCount).toBe(3);
    expect(t.p(1).hp).toBe(1);
  });

  it('马术缩短距离，红色铁骑跳过闪避但不忽略防具', () => {
    const t = table('machao');
    t.state.drawPile[0] = card('sha', 'heart');
    t.p(2).hand = [card('shan')];
    t.use(card('sha'), 2);
    expect(t.p(2).hp).toBe(3);
    expect(t.p(2).hand).toHaveLength(1);
    expect(t.state.prompt?.type).toBe('PLAY_PHASE');
    const blocked = table('machao');
    blocked.p(2).equips.armor = card('rattan');
    blocked.state.drawPile[0] = card('sha', 'diamond');
    blocked.use(card('sha'), 2);
    expect(blocked.p(2).hp).toBe(4);
  });

  it('护城消耗黑牌时补牌，受伤星彩结束回合自动获得护盾', () => {
    const t = table('xingcai');
    t.p(0).hp = 3;
    t.p(0).hand = [card('sha')];
    t.skill('hucheng', 1);
    expect(t.p(0).hand).toHaveLength(1);
    expect(t.p(1).shield).toBe(1);
    t.end();
    expect(t.p(0).shield).toBe(1);
  });
});

describe('新增魏将', () => {
  it('诡谋先摸牌再置顶，反馈只从真实来源获取手牌', () => {
    const t = table('simayi');
    const top = t.state.drawPile[0];
    const placed = card('shan', 'heart');
    t.p(0).hand = [placed];
    t.skill('guimou');
    expect(t.p(0).hand).toEqual([top]);
    expect(t.state.drawPile[0]).toEqual(placed);
    const m = table();
    const fee = card('shan');
    m.p(0).hand = [fee];
    m.p(1).heroId = 'simayi';
    m.use(card('sha'), 1);
    m.respond();
    expect(m.p(0).hand).toHaveLength(0);
    expect(m.p(1).hand).toEqual([fee]);
  });

  it('刚烈按回合判定一次，武烈随损失体力实时增加攻击范围', () => {
    const t = table('zhangfei');
    t.p(1).heroId = 'xiahoudun';
    for (let i = 1; i <= 2; i++) {
      t.use(card('sha'), 1);
      t.respond();
      expect(getAttackRange(t.p(1))).toBe(i + 1);
      expect(t.p(0).hp).toBe(3);
    }
  });

  it('突袭按目标各取一张，止啼在首次杀伤后再弃置一张', () => {
    const t = table('zhangliao');
    t.p(0).hand = [card('sha')];
    t.p(1).hand = [card('shan'), card('sha')];
    t.p(4).hand = [card('shan')];
    t.skill('tuxi', 1, 4);
    expect(t.p(0).hand).toHaveLength(2);
    expect(t.p(1).hand).toHaveLength(1);
    expect(t.p(4).hand).toHaveLength(0);
    t.use(card('sha'), 1);
    t.respond();
    expect(t.p(1).hand).toHaveLength(0);
  });

  it('惠民救助伤员后补牌，守玺首次濒死清空判定区', () => {
    const t = table('caojie');
    t.p(0).hand = [card('sha')];
    t.p(1).hp = 1;
    t.skill('huimin', 1);
    expect(t.p(1).hp).toBe(2);
    expect(t.p(0).hand).toHaveLength(1);
    const m = table();
    m.p(1).heroId = 'caojie';
    m.p(1).hp = 1;
    const judge = card('shandian');
    m.p(1).judges = [judge];
    m.use(card('sha'), 1);
    m.respond();
    expect(m.p(1)).toMatchObject({ judges: [], hp: 2, limitedUsed: true });
    expect(m.state.discardPile).toContainEqual(judge);
  });
});

describe('新增吴将', () => {
  it('孙策在低体力时觉醒一次，回复体力、多摸牌并增加出杀次数', () => {
    const t = table();
    t.p(1).heroId = 'sunce';
    t.p(1).hp = 2;
    t.end();
    expect(t.p(1)).toMatchObject({ hp: 3, maxHp: 3, awakened: true, extraShaAllowance: 1 });
    expect(t.p(1).hand).toHaveLength(3);
  });

  it('甘宁可以用奇袭拆牌，锦帆一回合仅摸一次', () => {
    const t = table('ganning');
    const a = card('sha'), b = card('jiu');
    t.p(1).hand = [a];
    t.p(2).hand = [b];
    t.useAs(card('sha', 'club'), 'guohe', 1);
    t.pick('hand', a);
    expect(t.p(0).hand).toHaveLength(1);
    t.use(card('guohe'), 2);
    t.pick('hand', b);
    expect(t.p(0).hand).toHaveLength(1);
    expect(t.p(1).hand).toEqual([]);
    expect(t.p(2).hand).toEqual([]);
  });

  it('陆逊对顺手与乐不思蜀免疫，失去最后一张手牌触发连营', () => {
    const t = table();
    const last = card('jiu');
    t.p(1).heroId = 'luxun';
    t.p(1).hand = [last];
    for (const name of ['shunshou', 'lebusishu'] as const)
      expect(getLegalTargetsForCard(t.state, 'p_0', card(name)).validTargetIds).not.toContain('p_1');
    t.use(card('guohe'), 1);
    t.pick('hand', last);
    expect(t.p(1).hand).toHaveLength(2);
    expect(t.p(1).turnUses.lianying).toBe(true);
  });

  it('安恤依次指定交牌者与收牌者，淑仪在结束阶段额外补牌', () => {
    const t = table('bulianshi');
    const a = card('shan');
    t.p(1).hand = [a];
    const before = t.state;
    t.act({ type: 'USE_TECHNIQUE', skillId: 'anxu', playerId: 'p_0', cardIds: [], targetIds: ['p_2', 'p_1'] });
    expect(t.state).toEqual(before);
    t.skill('anxu', 1, 2);
    expect(t.p(2).hand).toEqual([a]);
    expect(t.p(0).hand).toHaveLength(1);
    t.end();
    expect(t.p(0).hand).toHaveLength(2);
  });

  it('谮言关闭武将技能一个回合，翦媚可以针对被封印的武将触发', () => {
    const t = table('sunluban');
    t.p(0).hand = [card('shan')];
    t.p(1).heroId = 'zhugeliang';
    expect(getLegalTargetsForCard(t.state, 'p_0', card('sha')).validTargetIds).not.toContain('p_1');
    t.skill('zenyan', 1);
    expect(t.p(1).silenced).toBe(true);
    t.use(card('sha'), 1);
    t.respond();
    expect(t.p(0).hand).toHaveLength(2);
    expect(t.p(1).hp).toBe(3);
    t.end();
    expect(t.p(1).silenced).toBe(false);
    expect(t.state.prompt?.type).toBe('GUANXING_ARRANGE');
  });
});

describe('新增群雄', () => {
  it('乱击要求同花色，逐人响应；血裔仅统计其他存活群雄', () => {
    const t = table('yuanshao');
    t.p(1).heroId = 'diaochan';
    t.p(2).heroId = 'lvlingqi';
    const a = card('jiu', 'club'), b = card('sha', 'spade');
    t.p(0).hand = [a, b];
    expect(techniques(t.state, t.p(0))).toEqual([]);
    t.p(0).hand.push(card('shan', 'club'));
    expect(getHandLimit(t.p(0), t.state)).toBe(8);
    t.p(1).alive = false;
    expect(getHandLimit(t.p(0), t.state)).toBe(6);
    t.skill('luanji');
    expect(t.p(0).hand).toEqual([b]);
    for (let i = 2; i <= 7; i++) {
      expect(t.state.prompt).toMatchObject({ playerId: 'p_' + i, needed: 'shan' });
      t.respond();
      expect(t.p(i).hp).toBe(3);
    }
  });

  it('酒池能用黑桃牌饮酒增伤，崩坏结算一次体力流失', () => {
    const t = table('dongzhuo');
    t.useAs(card('shan', 'spade'), 'jiu');
    expect(t.p(0).jiuActive).toBe(true);
    t.use(card('sha'), 1);
    t.respond();
    expect(t.p(1).hp).toBe(2);
    t.end();
    expect(t.p(0).hp).toBe(3);
    expect(t.state.turnIndex).toBe(1);
  });

  it('濒死酒池只能自救', () => {
    const t = table();
    const black = card('shan', 'spade');
    t.p(1).heroId = 'dongzhuo';
    t.p(1).hand = [black];
    t.p(1).hp = 1;
    t.use(card('sha'), 1);
    t.respond();
    expect(t.state.prompt).toMatchObject({ needed: 'tao_or_jiu', playerId: 'p_1' });
    t.respond(black);
    expect(t.p(1)).toMatchObject({ alive: true, hp: 1, hand: [] });
  });

  it('符雷切换连环并补牌，雷击可在成功闪避后传导到其他连环角色', () => {
    const t = table('zhangjiao');
    t.p(0).hand = [card('jiu')];
    t.skill('fulei', 0);
    expect(t.p(0).chained).toBe(true);
    expect(t.p(0).hand).toHaveLength(1);
    const m = table();
    m.p(1).heroId = 'zhangjiao';
    const dodge = card('shan');
    m.p(1).hand = [dodge];
    m.p(0).chained = m.p(3).chained = true;
    m.use(card('sha'), 1);
    m.respond(dodge);
    expect([m.p(1).hp, m.p(0).hp, m.p(3).hp]).toEqual([4, 3, 3]);
  });

  it('鸩毒无视护盾，只给存活目标补牌，击杀后触发戚乱与反贼奖励', () => {
    for (const hp of [1, 2]) {
      const t = table('hetaihou');
      t.p(0).hand = [card('jiu'), card('shan')];
      t.p(1).hp = hp;
      t.p(1).shield = 1;
      t.skill('zhendu', 1);
      expect(t.p(1).alive).toBe(hp === 2);
      expect(t.p(1).hand).toHaveLength(hp - 1);
      expect(t.p(0).hand).toHaveLength(hp === 1 ? 5 : 0);
      if (hp === 2) expect(t.p(1).shield).toBe(1);
    }
  });

  it('倾城可翻回正面，迷音能减免背面角色造成的伤害', () => {
    const t = table('zoushi');
    t.p(0).hand = [card('jiu', 'spade'), card('sha', 'club')];
    t.p(1).faceDown = true;
    t.skill('qingcheng', 1);
    expect(t.p(1).faceDown).toBe(false);
    t.end();
    expect(t.state.turnIndex).toBe(1);
    const m = table();
    m.p(0).faceDown = true;
    m.p(1).heroId = 'zoushi';
    m.use(card('sha'), 1);
    m.respond();
    expect(m.p(1).hp).toBe(4);
  });
});
