import { describe, expect, it } from 'vitest';
import { applyAction, createGame } from './gameEngine';
import { MYTHS } from './myths';
import { skyFor } from './mythState';
import { techniques } from './techniques';
import { card, seeded, table } from './testTable';
import type { CardInstance, DamageFrame, TechniqueId } from './types';

type Table = ReturnType<typeof table>;
const canUse = (t: Table, id: TechniqueId) => techniques(t.state, t.p(0)).some(s => s.id === id);

function queueDamage(t: Table, target: number, amount: number, options: Partial<DamageFrame> = {}) {
  // Run the hit behind a normal card, preserving the play phase for follow-ups.
  t.state.stack.push({ type: 'RESOLVE_DAMAGE', amount, targetId: t.p(target).id, sourceId: 'p_1',
    element: 'normal', ...options });
  t.use(card('jiu'));
}

function discard(t: Table) {
  const prompt = t.state.prompt;
  if (prompt?.type !== 'DISCARD_CARDS') return;
  const p = t.state.players.find(p => p.id === prompt.playerId)!;
  t.act({ type: 'SUBMIT_DISCARD', playerId: p.id, cardIds: p.hand.slice(0, prompt.count).map(c => c.id) });
}

describe('神魔 · 因果与代价', () => {
  it('每位三技，有独立招名、台词，开局资源属于对应武将', () => {
    const list = Object.values(MYTHS);
    const all = list.flatMap(h => h.skills);
    for (const entry of list) expect(entry.skills).toHaveLength(3);
    for (const key of ['id', 'name', 'quote'] as const) expect(new Set(all.map(s => s[key])).size).toBe(36);
    for (const id of ['shen_lubu', 'shen_zhenji'] as const) {
      const { state } = createGame({ humanHeroId: id, preferredRole: 'monarch', rng: seeded(4) });
      const p = state.players[0];
      expect(id === 'shen_lubu' ? p.rage : p.myth.tide).toBe(id === 'shen_lubu' ? 2 : 1);
    }
  });

  it('破盾当场满月，致命酒杀被倒转，优先于涅槃且不传导', () => {
    const t = table('shen_diaochan');
    t.p(0).hand.push(card('sha'));
    t.p(1).heroId = 'shen_xiaoqiao';
    t.p(1).chained = t.p(2).chained = true;
    t.p(1).hp = 3;
    t.skill('fenhui', 1);
    const before = t.state;
    expect(t.p(0).myth.moon).toBe(1);
    expect(t.p(1).myth.moonHp).toBe(3);
    t.use(card('jiu'));
    t.p(1).hp = 1;
    t.use(card('fire_sha'), 1);
    const result = applyAction(t.state, { type: 'RESPOND_CARD', playerId: 'p_1', cardId: null });
    const [owner, target, third] = result.state.players;
    expect(owner.limitedUsed).toBe(true);
    expect(target).toMatchObject({ hp: 3, shield: 0, chained: true, limitedUsed: false });
    expect(target.myth.moonOwner).toBeUndefined();
    expect(third).toMatchObject({ hp: 4, chained: true });
    expect(result.events.some(e => e.type === 'DAMAGE')).toBe(false);
    expect(result.events.some(e => e.type === 'SKILL_CUTIN' && e.skillId === 'suyue')).toBe(true);
    expect(before.players[0].myth.moon).toBe(1);
  });

  it('移镜撤回旧盾，不叠加星彩的盾，体力流失绕开满月', () => {
    const t = table('shen_diaochan');
    t.p(0).hand = [card('shan'), card('shan')];
    t.skill('fenhui', 1);
    t.p(0).turnUses = {};
    t.p(2).hp = 1;
    t.p(2).shield = 1;
    t.skill('fenhui', 2);
    expect(t.p(1).shield).toBe(0);
    expect(t.p(2).shield).toBe(1);
    expect(t.p(0).myth.moon).toBe(2);
    queueDamage(t, 2, 1, { isHpLoss: true });
    expect(t.p(2).alive).toBe(false);
    expect(t.p(0).limitedUsed).toBe(false);
  });

  it('自照只补一张，满月或溯月后不能反复为自己叠盾', () => {
    const t = table('shen_diaochan');
    t.p(0).hand = [card('sha')];
    t.skill('fenhui', 0);
    expect(t.p(0).hand).toHaveLength(0);
    queueDamage(t, 0, 1);
    expect(t.p(0).hand).toHaveLength(1);
    for (const used of [false, true]) {
      t.p(0).turnUses = {};
      t.p(0).limitedUsed = used;
      if (used) t.p(0).myth.moon = 0;
      const recipients = techniques(t.state, t.p(0)).find(o => o.id === 'fenhui')!.choices;
      expect(recipients.every(c => c.targets[0] !== t.p(0))).toBe(true);
    }
  });

  it('血镜先问完两人再伤害。不能交他人手牌，献祭不向桌面亮牌', () => {
    const t = table('mo_diaochan');
    const red = card('shan', 'heart');
    const black = card('sha');
    t.p(1).hand = [red];
    t.p(2).hand = [black];
    t.skill('duopo', 1, 2);
    const before = t.state;
    t.choose(black);
    expect(t.state).toEqual(before);
    t.choose();
    expect(t.p(1).hp).toBe(4);
    expect(t.state.prompt).toMatchObject({ playerId: 'p_2', reason: 'mirror' });
    t.choose(black);
    expect(t.p(0).hand).toEqual([black]);
    expect(t.p(1).hp).toBe(3);
    expect(t.p(2).hp).toBe(4);
    expect(t.state.recentShowcase.some(s => s.card.id === black.id)).toBe(false);
    expect([t.p(1).myth.bloodOwner, t.p(2).myth.bloodOwner]).toEqual(['p_0', 'p_0']);
    t.p(2).shield = 1;
    t.use(card('sha'), 1);
    t.respond();
    expect(t.p(2)).toMatchObject({ hp: 3, shield: 1 });
    expect(t.p(0).hp).toBe(4);
    expect(t.p(1).myth.bloodOwner).toBeUndefined();
    expect(t.p(2).myth.bloodOwner).toBeUndefined();
  });

  it('两人均拒绝献祭，第一次濒死救援完成后仍结算第二次照影', () => {
    const t = table('mo_diaochan');
    const peach = card('tao', 'heart');
    t.p(6).hand.push(peach);
    t.p(1).hp = 1;
    t.skill('duopo', 1, 2);
    expect(t.state.prompt).toMatchObject({ needed: 'tao', playerId: 'p_6', targetId: 'p_1' });
    expect(t.p(2).hp).toBe(4);
    t.respond();
    expect(t.p(1).alive).toBe(false);
    expect(t.p(2).hp).toBe(3);
    expect(t.p(2).myth.bloodOwner).toBeUndefined();
  });

  it('单挑只能让自己入镜。破契的流失不再无限反弹', () => {
    const t = table('mo_diaochan');
    t.state.players.slice(2).forEach(p => { p.alive = false; });
    t.skill('duopo', 1);
    expect(t.p(0).myth.bloodOwner).toBe('p_0');
    t.use(card('sha'), 1);
    t.respond();
    expect(t.p(0).hp).toBe(3);
    expect(t.p(1).hp).toBe(2);
    expect(t.state.stack).toHaveLength(1);
  });

  it('七进可连打全场，闪过也不能再突入同席。每两席摸一张', () => {
    const t = table('shen_zhaoyun');
    const dodge = card('shan', 'heart');
    t.p(1).hand = [dodge];
    t.p(0).hand = Array.from({ length: 6 }, () => card('guohe'));
    expect(canUse(t, 'qijin')).toBe(false);
    t.use(card('sha'), 1);
    t.respond(dodge);
    for (let seat = 2; seat < 8; seat++) {
      const skill = techniques(t.state, t.p(0)).find(s => s.id === 'qijin')!;
      expect(skill.choices.every(c => c.targets[0].seat >= seat)).toBe(true);
      t.skill('qijin', seat);
      t.respond();
      expect(t.p(seat).hp).toBe(3);
    }
    expect(t.p(0).hand).toHaveLength(3);
    expect(t.p(0).shaUsedCount).toBe(1);
    expect(canUse(t, 'qijin')).toBe(false);
  });

  it('骨龙首次濒死锁敌，索命跨场使用红手牌，猎杀成功解契，不能再觉醒', () => {
    const t = table('mo_zhaoyun');
    t.p(0).hand = [card('shan', 'heart')];
    queueDamage(t, 0, 5, { sourceId: 'p_4' });
    expect(t.p(0)).toMatchObject({ awakened: true, hp: 1, myth: { preyId: 'p_4' } });
    t.skill('suoming', 4);
    t.respond();
    expect(t.p(4).hp).toBe(1);
    expect(t.p(0)).toMatchObject({ hp: 3, shaUsedCount: 0 });
    expect(t.p(0).myth.preyId).toBeUndefined();
    t.state.stack.push({ type: 'RESOLVE_DAMAGE', amount: 3, sourceId: 'p_4', targetId: 'p_0', element: 'normal' });
    t.end();
    expect(t.p(0).alive).toBe(false);
  });

  it('骨龙无来源时锁定最高体力，他人先击杀亦可解契', () => {
    const t = table('mo_zhaoyun');
    t.p(3).maxHp = t.p(3).hp = 5;
    queueDamage(t, 0, 4, { sourceId: null });
    expect(t.p(0).myth.preyId).toBe('p_3');
    t.p(3).hp = 1;
    t.state.stack.push({ type: 'RESOLVE_DAMAGE', amount: 1, targetId: 'p_3', sourceId: 'p_2', element: 'normal' });
    t.end();
    expect(t.p(0).hp).toBe(3);
    expect(t.p(0).myth.preyId).toBeUndefined();
  });

  it.each([false, true])('猎物阵亡即解契，即使命中结束对局或被封技（封技 %s）', silenced => {
    const t = table('mo_zhaoyun');
    t.p(0).hp = 1;
    t.p(0).myth.preyId = 'p_1';
    t.p(0).silenced = silenced;
    for (const p of t.state.players.slice(2)) p.alive = false;
    queueDamage(t, 1, 4, { sourceId: 'p_0' });
    expect(t.state.winner).toBeTruthy();
    expect(t.p(0).myth.preyId).toBeUndefined();
    expect(t.p(0).hp).toBe(silenced ? 1 : 3);
  });

  it('猎物闪避，下一次正常回合结束时付出两点体力，可求桃', () => {
    const t = table();
    t.p(1).heroId = 'mo_zhaoyun';
    t.p(1).hp = 1;
    t.use(card('sha'), 1);
    t.respond();
    t.end();
    expect(t.p(1).turnUses.huntDue).toBe(true);
    const dodge = card('shan', 'heart');
    t.p(0).hand.push(dodge, card('tao', 'heart'));
    t.act({ type: 'USE_TECHNIQUE', playerId: 'p_1', cardIds: [t.p(1).hand[0].id], targetIds: ['p_0'], skillId: 'suoming' });
    t.respond(dodge);
    t.end();
    discard(t);
    expect(t.p(1).hp).toBe(-1);
    expect(t.state.prompt).toMatchObject({ targetId: 'p_1', needed: 'tao' });
  });
});

describe('神魔 · 天征与狱火', () => {
  it('天征叠在同一席，先破白银狮子，再破兵刃，最后击落手牌，沉戟期间不回收战意', () => {
    const t = table('shen_lubu');
    t.p(0).rage = 6;
    const armor = card('silver_lion');
    const blade = card('ice_sword');
    const extra = card('sha');
    t.p(3).equips.armor = armor;
    t.p(3).equips.weapon = blade;
    t.p(3).hp = 3;
    t.p(3).hand = [extra];
    t.skill('tianzheng', 3);
    expect(t.p(3)).toMatchObject({ hp: 1, hand: [] });
    expect(t.state.discardPile).toEqual([armor, blade, extra]);
    expect(t.p(0).rage).toBe(0);
    expect(t.p(0).myth.halberdSpent).toBe(true);
    expect(canUse(t, 'liubi')).toBe(false);
    expect(canUse(t, 'tianzheng')).toBe(false);
  });

  it('天征分击在救援后依顺序继续，不重复选人，不重复扣战意', () => {
    const t = table('shen_lubu');
    t.p(0).rage = 6;
    t.p(2).hp = 1;
    const peach = card('tao', 'heart');
    t.p(6).hand = [peach];
    const saved = t.state;
    t.act({ type: 'USE_TECHNIQUE', playerId: 'p_0', cardIds: [], targetIds: ['p_2', 'p_2'], skillId: 'tianzheng' });
    expect(t.state).toEqual(saved);
    t.skill('tianzheng', 2, 4, 5);
    expect(t.state.prompt).toMatchObject({ needed: 'tao', targetId: 'p_2' });
    expect(t.p(4).hp).toBe(4);
    t.respond(peach);
    expect([2, 4, 5].map(i => t.p(i).hp)).toEqual([1, 3, 3]);
    expect(t.p(0).rage).toBe(0);
  });

  it('狱火在判定前询问，红牌可止火。未扑灭时点燃下一家，河水可清洗', () => {
    const t = table('mo_lubu');
    t.p(0).hand = [card('guohe')];
    t.p(1).judges = [card('bingliang')];
    t.p(1).hand = [card('sha'), card('shan', 'heart')];
    t.p(2).heroId = 'shen_zhenji';
    const stop = card('tao', 'heart');
    t.p(2).hand = [stop];
    t.skill('bengshan');
    expect(t.p(1).myth.emberOwner).toBe('p_0');
    t.end();
    expect(t.state.prompt).toMatchObject({ reason: 'embers', cards: [t.p(1).hand[1]] });
    const before = t.state;
    t.choose(t.p(1).hand[0]);
    expect(t.state).toEqual(before);
    t.choose();
    expect(t.p(1)).toMatchObject({ hp: 2, judges: [] });
    expect(t.p(2).myth.emberOwner).toBe('p_0');
    t.end();
    t.choose(stop);
    expect(t.p(2).hp).toBe(4);
    expect(t.p(2).myth.emberOwner).toBeUndefined();
    expect(t.p(3).myth.emberOwner).toBeUndefined();
  });

  it('火烧回源头不再蔓延', () => {
    const t = table();
    t.p(1).heroId = 'mo_lubu';
    t.p(1).myth.emberOwner = 'p_1';
    t.end();
    expect(t.p(1).hp).toBe(3);
    expect(t.p(2).myth.emberOwner).toBeUndefined();
  });
});

function castSky(t: Table, stars: CardInstance[]) {
  t.p(0).stars = stars;
  t.skill('gaitian');
  expect(t.p(0).myth.sky).toBe(skyFor(stars[0], stars[1]));
  expect(t.p(0).stars).toHaveLength(0);
  expect(t.state.discardPile).toEqual(stars);
}

describe('神魔 · 七灯与命线', () => {
  it('东风把普杀化成火杀，藤甲增伤。连环只传实际伤害，东风不会二次加成', () => {
    const t = table('shen_zhugeliang');
    castSky(t, [card('sha', 'heart'), card('shan', 'diamond')]);
    t.p(1).equips.armor = card('rattan');
    t.p(1).chained = t.p(2).chained = true;
    t.use(card('sha'), 1);
    t.respond();
    expect([t.p(1).hp, t.p(2).hp]).toEqual([1, 1]);
    expect(t.p(1).chained).toBe(false);
    t.end();
    t.p(1).hand = [card('sha')];
    t.act({ type: 'USE_CARD', playerId: 'p_1', cardId: t.p(1).hand[0].id, targetIds: ['p_0'] });
    t.respond();
    expect(t.p(0).hp).toBe(2);
  });

  it('大雾免非雷伤，独立于护盾，未波及铁索。施术者下回合清雾并补一星', () => {
    const t = table('shen_zhugeliang');
    castSky(t, [card('sha', 'spade'), card('jiu', 'heart')]);
    t.p(1).chained = t.p(2).chained = true;
    t.p(1).shield = 1;
    t.p(0).extraShaAllowance = 2;
    t.use(card('fire_sha'), 1);
    t.respond();
    expect(t.p(1)).toMatchObject({ hp: 4, shield: 1, chained: true });
    expect(t.p(1).myth.mist).toBeUndefined();
    t.use(card('thunder_sha'), 1);
    t.respond();
    expect(t.p(1).hp).toBe(4);
    t.use(card('thunder_sha'), 1);
    t.respond();
    expect(t.p(2).hp).toBe(3);
    expect(t.p(2).myth.mist).toBe(true);
    for (let i = 0; i < 8; i++) { t.end(); discard(t); }
    expect(t.state.turnIndex).toBe(0);
    expect(t.state.players.some(p => p.myth.sky || p.myth.mist)).toBe(false);
    expect(t.p(0).stars).toHaveLength(1);
  });

  it('雷劫能反噬施术者，造成伤害者可免罚。天象在施术者阵亡时消失', () => {
    const t = table('shen_zhugeliang');
    castSky(t, [card('sha'), card('shan', 'club')]);
    t.end();
    expect(t.p(0).hp).toBe(3);
    t.act({ type: 'USE_CARD', playerId: 'p_1', cardId: t.p(1).hand[0].id, targetIds: ['p_2'] });
    t.respond();
    t.end();
    expect(t.p(1).hp).toBe(4);
    t.end();
    expect(t.p(2).hp).toBe(2);
    t.p(0).hp = 1;
    t.state.stack.push({ type: 'RESOLVE_DAMAGE', element: 'normal', targetId: 'p_0', amount: 1, sourceId: 'p_3' });
    t.end();
    expect(t.p(0).myth.sky).toBeUndefined();
  });

  it.each([true, false])('悬丝割线 %s，伤害在最终承受者处按其护甲结算，留线只生效一次', cut => {
    const t = table('mo_zhugeliang');
    t.p(0).hand = [card('guohe')];
    const red = card('guohe', 'diamond');
    t.p(1).hand = [red];
    t.p(1).equips.armor = card('rattan');
    t.p(0).shield = 1;
    t.skill('kuilei', 1, 2);
    expect(t.p(1).myth.puppetOwner).toBe('p_0');
    expect(t.p(1).hp).toBe(3);
    queueDamage(t, 0, 1, { sourceId: 'p_4', element: 'fire' });
    expect(t.state.prompt).toMatchObject({ reason: 'strings', playerId: 'p_1' });
    t.choose(...(cut ? [red] : []));
    expect(t.p(1).hp).toBe(cut ? 3 : 1);
    expect(t.p(0).shield).toBe(cut ? 0 : 1);
    expect(t.p(1).myth.puppetOwner).toBeUndefined();
    expect(t.state.prompt?.type).toBe('PLAY_PHASE');
  });
});

describe('神魔 · 洛川与深渊', () => {
  it('灵汐解判定与灾厄，移潮按差额回填，失去体力的一方不能靠盾或防具抵挡', () => {
    const t = table('shen_zhenji');
    t.p(0).hand = [card('sha', 'heart')];
    t.p(1).hp = 1;
    t.p(1).chained = true;
    t.p(1).judges = [card('lebusishu'), card('shandian')];
    t.p(1).myth.emberOwner = 'p_5';
    t.p(1).myth.abyssOwner = 'p_6';
    t.p(3).shield = 1;
    t.skill('lingxi', 1);
    expect(t.p(1)).toMatchObject({ chained: false, judges: [] });
    expect(t.p(1).myth).toEqual({});
    expect(t.p(0).myth.tide).toBe(3);
    const before = t.state;
    t.act({ type: 'USE_TECHNIQUE', skillId: 'yichao', playerId: 'p_0', targetIds: ['p_1', 'p_3'], cardIds: [] });
    expect(t.state).toEqual(before);
    t.skill('yichao', 3, 1);
    expect(t.p(3)).toMatchObject({ hp: 2, shield: 1 });
    expect(t.p(1).hp).toBe(3);
    expect(t.p(0).myth.tide).toBe(1);
    expect(canUse(t, 'yichao')).toBe(false);
  });

  it('移潮差额为1时只流转1点，不将低者的体力抬到上限以上', () => {
    const t = table('shen_zhenji');
    t.p(0).myth.tide = 3;
    t.p(1).hp = 3;
    t.skill('yichao', 2, 1);
    expect(t.p(0).myth.tide).toBe(2);
    expect([t.p(1).hp, t.p(2).hp]).toEqual([4, 3]);
  });

  it('玄潮遇铁索解链解除沉渊，不因再次普通连环复发', () => {
    const t = table('mo_zhenji');
    t.p(0).hand = [card('sha')];
    t.skill('xuanchao', 1);
    t.use(card('tiesuo'), 1);
    expect(t.p(1).myth.abyssOwner).toBeUndefined();
    t.use(card('tiesuo'), 1);
    t.end();
    expect(t.p(1)).toMatchObject({ chained: true, maxHp: 4, hp: 4 });
    expect(t.state.prompt?.type).toBe('PLAY_PHASE');
  });

  it('尚可逃生时可选两张手牌沉底，禁止重复交牌或少交一张', () => {
    const t = table('mo_zhenji');
    const a = card('tao', 'heart');
    const b = card('sha');
    t.p(0).hand = [card('sha')];
    t.p(1).hand = [a, b, card('jiu')];
    t.skill('xuanchao', 1);
    t.end();
    const before = t.state;
    expect(before.prompt).toMatchObject({ reason: 'abyss', count: 2 });
    t.choose(b, b);
    t.choose(a);
    expect(t.state).toEqual(before);
    t.choose(b, a);
    expect(t.p(1)).toMatchObject({ chained: false, hp: 4, maxHp: 4 });
    expect(t.state.drawPile.slice(-2)).toEqual([b, a]);
    expect(t.p(0).maxHp).toBe(4);
  });

  it('上限转移最多两次。仅余一点时触发体力流失和濒死，不把上限降为零', () => {
    const t = table('mo_zhenji');
    t.p(0).hand = [card('sha'), card('tao', 'heart')];
    t.skill('xuanchao', 1, 2);
    for (const i of [3, 4]) {
      t.p(i).chained = true;
      t.p(i).myth.abyssOwner = 'p_0';
    }
    t.p(4).hp = t.p(4).maxHp = 1;
    for (const i of [1, 2, 3]) {
      t.end();
      expect(t.p(i)).toMatchObject({ chained: false, hp: 3, maxHp: 3 });
      expect(t.p(0).maxHp).toBe(Math.min(6, 4 + i));
    }
    t.end();
    expect(t.p(4)).toMatchObject({ chained: false, hp: 0, maxHp: 1 });
    expect(t.state.prompt).toMatchObject({ targetId: 'p_4', needed: 'tao' });
    t.respond(t.p(0).hand[0]);
    expect(t.p(4).hp).toBe(1);
    expect(t.p(0)).toMatchObject({ hp: 6, maxHp: 6, myth: { devoured: 2 } });
  });
});

describe('神魔 · 追击与窃时', () => {
  it('神赵云闪后无色雷枪反击，可再闪，单回合只反击一次', () => {
    const t = table('zhangfei');
    t.p(1).heroId = 'shen_zhaoyun';
    const first = card('shan');
    const again = card('shan');
    const reply = card('shan');
    t.p(1).hand = [first, again];
    t.p(0).hand = [reply];
    t.p(0).equips.armor = card('renwang_shield');
    t.use(card('sha'), 1);
    t.respond(first);
    expect(t.state.prompt).toMatchObject({ needed: 'shan', playerId: 'p_0', sourceId: 'p_1' });
    expect(t.state.stack.at(-1)).toMatchObject({ type: 'RESOLVE_SHA', element: 'thunder', colorless: true });
    t.respond(reply);
    t.use(card('sha'), 1);
    t.respond(again);
    expect(t.state.prompt?.type).toBe('PLAY_PHASE');
    expect(t.p(0).hp).toBe(4);
    expect(t.p(1).shaUsedCount).toBe(0);
  });

  it('云腾回击没有实体牌，奸雄不能捡回自己被闪过的杀', () => {
    const t = table('caocao');
    t.p(1).heroId = 'shen_zhaoyun';
    const sha = card('sha');
    const dodge = card('shan');
    t.p(1).hand = [dodge];
    t.use(sha, 1);
    t.respond(dodge);
    t.respond();
    expect(t.p(0).hp).toBe(3);
    expect(t.p(0).hand).toHaveLength(1);
    expect(t.state.discardPile).toContainEqual(sha);
  });

  it('凤羽追击为无色火杀，原杀被仁王盾挡住仍能追击', () => {
    const t = table('shen_xiaoqiao');
    t.p(0).myth.wingOwner = 'p_0';
    t.p(1).equips.armor = card('renwang_shield');
    t.use(card('sha'), 1);
    expect(t.state.stack.at(-1)).toMatchObject({ type: 'RESOLVE_SHA', element: 'fire', colorless: true });
    t.respond();
    expect(t.p(1).hp).toBe(3);
  });

  it('凤羽追击只结算一次。目标可以再闪，火杀不重复消耗酒和实体牌', () => {
    const t = table('shen_xiaoqiao');
    const gift = card('sha', 'heart');
    t.p(0).hand = [gift];
    t.skill('chaoyang', 1);
    expect(t.p(1).myth.wingOwner).toBe('p_0');
    t.end();
    const dodge = card('shan', 'heart');
    t.p(2).hand = [dodge];
    t.p(1).jiuActive = true;
    t.act({ type: 'USE_CARD', playerId: 'p_1', cardId: gift.id, targetIds: ['p_2'] });
    t.respond();
    expect(t.p(2).hp).toBe(2);
    expect(t.state.stack.at(-1)).toMatchObject({ type: 'RESOLVE_SHA', element: 'fire', damageAmount: 1 });
    t.respond(dodge);
    expect(t.p(2).hp).toBe(2);
    expect(t.p(1).shaUsedCount).toBe(1);
    expect(t.p(1).myth.wingOwner).toBeUndefined();
    expect(t.state.discardPile.filter(c => c.id === gift.id)).toHaveLength(1);
  });

  it('涅槃清除负面状态，获得凤羽。击杀蔡文姬并断肠后清场', () => {
    const t = table('shen_xiaoqiao');
    const p = t.p(0);
    p.hp = 1;
    p.judges.push(card('lebusishu'));
    p.faceDown = p.chained = true;
    p.myth = { sleepOwner: 'p_2', emberOwner: 'p_3', abyssOwner: 'p_4' };
    queueDamage(t, 0, 1);
    expect(t.p(0)).toMatchObject({ hp: 2, limitedUsed: true, judges: [], faceDown: false, chained: false });
    expect(t.p(0).myth).toEqual({ wingOwner: 'p_0' });
    t.p(2).myth.wingOwner = 'p_0';
    t.p(1).heroId = 'caiwenji';
    t.p(1).hp = 1;
    t.use(card('sha'), 1);
    t.respond();
    expect(t.p(0).skillsLost).toBe(true);
    expect(t.p(2).myth.wingOwner).toBeUndefined();
    expect(t.state.prompt?.type).toBe('PLAY_PHASE');
  });

  it('蝶狱黑牌加三，先夺牌再窃夜。可出杀，无弃牌或结束阶段，不会递归窃取', () => {
    const t = table('mo_xiaoqiao');
    const black = card('shan', 'club', 9);
    const victim = card('sha', 'heart', 11);
    t.p(0).hand = [black];
    t.p(0).shaUsedCount = 1;
    t.p(1).hand = [victim];
    t.p(2).hand = [card('sha')];
    t.skill('dieyu', 1);
    t.choose(victim);
    expect(t.p(0).hand).toEqual([victim]);
    expect(t.state.discardPile).toEqual([black]);
    t.end();
    expect(t.p(1).myth.rested).toBe(true);
    expect(t.state.dreamSeat).toBe(1);
    expect(canUse(t, 'dieyu')).toBe(false);
    expect(t.p(0).shaUsedCount).toBe(0);
    t.act({ type: 'USE_CARD', playerId: 'p_0', cardId: victim.id, targetIds: ['p_1'] });
    t.respond();
    t.p(0).hand.push(...Array.from({ length: 4 }, () => card('sha')));
    t.end();
    expect(t.p(0).hand).toHaveLength(6);
    expect(t.state).toMatchObject({ turnIndex: 2, round: 1, phase: 'play' });
  });

  it('提前唤醒可免窃夜。普通翻面只触发食梦', () => {
    const t = table('zoushi');
    t.p(0).hand = [card('guohe'), card('sha')];
    t.p(1).faceDown = true;
    t.p(1).myth.sleepOwner = 'p_3';
    t.p(3).heroId = 'mo_xiaoqiao';
    t.skill('qingcheng', 1);
    expect(t.p(1).myth.sleepOwner).toBeUndefined();
    t.end();
    expect(t.state.turnIndex).toBe(1);
    expect(t.p(3).hand).toHaveLength(0);
    t.p(2).faceDown = true;
    t.end();
    expect(t.state.turnIndex).toBe(3);
    expect(t.state.dreamSeat).toBeUndefined();
    expect(t.p(3).hand).toHaveLength(4);
  });

  it('魔小乔是梦醒者的下一席，额外出牌后仍能完整开启正常回合', () => {
    const t = table();
    t.p(1).faceDown = true;
    t.p(1).myth.sleepOwner = 'p_2';
    t.p(2).heroId = 'mo_xiaoqiao';
    t.p(1).hand = [card('sha')];
    t.end();
    expect(t.state).toMatchObject({ turnIndex: 2, dreamSeat: 1 });
    t.end();
    expect(t.state.turnIndex).toBe(2);
    expect(t.state.dreamSeat).toBeUndefined();
    expect(t.p(2).hand).toHaveLength(4);
    expect(techniques(t.state, t.p(2)).some(s => s.id === 'dieyu')).toBe(false);
  });
});
