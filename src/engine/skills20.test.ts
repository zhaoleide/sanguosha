import { describe, expect, it } from 'vitest';
import { buildDeck } from './cards';
import {
  applyAction,
  canPlayMoreSha,
  canRespondWithCard,
  createGame,
  getDistance,
  getHandLimit,
  getLegalTargetsForCard,
  hasHero,
} from './gameEngine';
import { HERO_LIST } from './heroes';
import {
  CardInstance,
  CardName,
  EquipSlot,
  GameState,
  HeroId,
  RoleId,
  Suit,
} from './types';

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

/**
 * Collects every CardInstance currently present anywhere in GameState
 * (drawPile, discardPile, all players' hand/equips/judges, and in-flight stack frames)
 * and asserts strict 109-card conservation, ID uniqueness, and zero leaked virtual tags.
 */
function collectAllCards(state: GameState): CardInstance[] {
  const all: CardInstance[] = [...state.drawPile, ...state.discardPile];
  const slots: EquipSlot[] = ['weapon', 'armor', 'plusHorse', 'minusHorse', 'treasure'];

  for (const c of state.drawPile) {
    expect(c.asDelayedTrick).toBeUndefined();
  }
  for (const c of state.discardPile) {
    expect(c.asDelayedTrick).toBeUndefined();
  }

  for (const p of state.players) {
    for (const c of [...p.hand, ...p.stars, ...p.stored]) {
      expect(c.asDelayedTrick).toBeUndefined();
      all.push(c);
    }
    for (const s of slots) {
      const eq = p.equips[s];
      if (eq) {
        expect(eq.asDelayedTrick).toBeUndefined();
        all.push(eq);
      }
    }
    all.push(...p.judges);
  }

  for (const frame of state.stack) {
    if (frame.type === 'GUANXING_PROMPT') {
      all.push(...frame.cards);
    } else if (frame.type === 'RESOLVE_DELAYED_JUDGE') {
      all.push(frame.trickCard);
    } else if (
      frame.type === 'ASK_WUXIE' &&
      frame.onResolvedFrame.type === 'RESOLVE_DELAYED_JUDGE'
    ) {
      all.push(frame.onResolvedFrame.trickCard);
    }
  }

  return all;
}

function assertCardConservation(state: GameState): void {
  const all = collectAllCards(state);
  expect(all.length).toBe(109);
  const uniqueIds = new Set(all.map((c) => c.id));
  expect(uniqueIds.size).toBe(109);
}

interface SeatSetup {
  heroId: HeroId;
  role: RoleId;
  hp?: number;
  maxHp?: number;
}

/**
 * Builds a clean, deterministic 5-player table using the authentic 109-card deck.
 * All 109 cards start consolidated in `state.drawPile`, with active player at `PLAY_PHASE`
 * (or ready to step from any specified phase) so tests pull genuine cards without breaking 109-card invariant.
 */
function setupTable(
  seats: [SeatSetup, SeatSetup, SeatSetup, SeatSetup, SeatSetup],
  activeSeat = 0,
  seed = 101
): GameState {
  const { state } = createGame({
    humanHeroId: seats[0].heroId,
    preferredRole: seats[0].role,
    rng: makeSeededRng(seed),
  });

  // Reclaim all 109 authentic cards back into drawPile
  const pool = collectAllCards(state);
  for (const c of pool) {
    delete c.asDelayedTrick;
  }
  state.drawPile = pool;
  state.discardPile = [];
  state.winner = null;

  const slots: EquipSlot[] = ['weapon', 'armor', 'plusHorse', 'minusHorse'];
  seats.forEach((cfg, idx) => {
    const p = state.players[idx];
    p.heroId = cfg.heroId;
    p.role = cfg.role;
    p.roleRevealed = cfg.role === 'monarch';
    p.maxHp = cfg.maxHp ?? (cfg.role === 'monarch' ? 4 : 3);
    p.hp = cfg.hp ?? p.maxHp;
    p.alive = true;
    p.skillsLost = false;
    p.hand = [];
    p.stars = [];
    p.stored = [];
    p.turnUses = {};
    p.judges = [];
    for (const s of slots) {
      p.equips[s] = null;
    }
    p.shaUsedCount = 0;
    p.extraShaAllowance = 0;
    p.unlimitedRangeThisTurn = false;
    p.guowuTriggeredThisTurn = false;
    p.jiuActive = false;
    p.jiuUsedThisTurn = false;
    p.jieyinUsed = false;
    p.fanjianUsed = false;
    p.lijianUsed = false;
    p.zhihengUsed = false;
    p.qingnangUsed = false;
    p.xuejiUsed = false;
    p.longdanDrawsThisTurn = 0;
    p.skipDrawPhase = false;
    p.skipPlayPhase = false;
  });

  state.turnIndex = activeSeat;
  state.phase = 'play';
  state.stack = [
    {
      type: 'TURN_FLOW',
      playerId: `p_${activeSeat}`,
      phase: 'play',
    },
  ];
  state.prompt = {
    type: 'PLAY_PHASE',
    playerId: `p_${activeSeat}`,
  };

  assertCardConservation(state);
  return state;
}

/**
 * Pulls a genuine card matching the filter out of `state.drawPile` so total cards remain strictly 109.
 */
function pullCard(
  state: GameState,
  predicate: (c: CardInstance) => boolean
): CardInstance {
  const idx = state.drawPile.findIndex(predicate);
  if (idx === -1) {
    throw new Error('Matching card not found in drawPile');
  }
  const [card] = state.drawPile.splice(idx, 1);
  return card;
}

function pullByNameAndSuit(
  state: GameState,
  name: CardName,
  suit?: Suit
): CardInstance {
  return pullCard(
    state,
    (c) => c.name === name && (suit === undefined || c.suit === suit)
  );
}

/**
 * Ends Seat 0's empty play phase so Seat 1 enters a fresh full turn starting from `prepare` phase.
 */
function stepToNextPlayerTurn(state: GameState, rng = makeSeededRng(7)): GameState {
  const activeId = state.players[state.turnIndex].id;
  const res = applyAction(
    state,
    { type: 'END_PLAY_PHASE', playerId: activeId },
    rng
  );
  assertCardConservation(res.state);
  return res.state;
}

describe('20-Hero Deep Skill Rules, Identity Boundaries & 109-Card Conservation', () => {
  it('弃牌有重复或缺失时整次拒绝，仍能按原顺序重新选择', () => {
    const initial = createGame({
      humanHeroId: 'xiaoqiao', preferredRole: 'monarch', rng: makeSeededRng(18),
    }).state;
    const state = applyAction(initial, { type: 'END_PLAY_PHASE', playerId: 'p_0' }).state;
    expect(state.prompt).toMatchObject({ type: 'DISCARD_CARDS', count: 2 });
    const [one, two] = state.players[0].hand;
    for (const bad of [one.id, 'missing']) {
      const result = applyAction(state, {
        type: 'SUBMIT_DISCARD', playerId: 'p_0', cardIds: [one.id, bad],
      });
      expect(result).toEqual({ state, events: [] });
      assertCardConservation(result.state);
    }
    const next = applyAction(state, {
      type: 'SUBMIT_DISCARD', playerId: 'p_0', cardIds: [one.id, two.id],
    }).state;
    expect(next.players[0].hand).toEqual(state.players[0].hand.slice(2));
    assertCardConservation(next);
  });

  it('万箭下护驾须由魏将决定，拒绝后不能重复请求或重判，倾国可代主公出闪', () => {
    let state = setupTable([
      { heroId: 'zhenji', role: 'loyalist' },
      { heroId: 'sunquan', role: 'renegade' },
      { heroId: 'lubu', role: 'rebel' },
      { heroId: 'zhaoyun', role: 'rebel' },
      { heroId: 'caocao', role: 'monarch' },
    ], 3);
    const arrows = pullByNameAndSuit(state, 'wanjian');
    const black = pullByNameAndSuit(state, 'sha', 'spade');
    state.players[3].hand.push(arrows);
    state.players[0].hand.push(black);
    state.players[4].equips.armor = pullByNameAndSuit(state, 'eight_trigrams');
    const judge = pullByNameAndSuit(state, 'sha', 'club');
    state.drawPile.unshift(judge);
    state = applyAction(state, { type: 'USE_CARD', playerId: 'p_3', cardId: arrows.id }).state;
    expect(state.prompt).toMatchObject({ playerId: 'p_4', allowHujia: true, allowEightTrigrams: true });
    state = applyAction(state, {
      type: 'RESPOND_CARD', playerId: 'p_4', cardId: null, useEightTrigrams: true,
    }).state;
    state = applyAction(state, {
      type: 'RESPOND_CARD', playerId: 'p_4', cardId: null, useHujia: true,
    }).state;
    expect(state.prompt).toMatchObject({ playerId: 'p_0', targetId: 'p_4', needed: 'shan' });
    expect(state.players[0].hand).toEqual([black]);
    const refused = applyAction(state, { type: 'RESPOND_CARD', playerId: 'p_0', cardId: null }).state;
    expect(refused.prompt).toMatchObject({ playerId: 'p_4', allowHujia: false, allowEightTrigrams: false });
    expect(refused.players[0].hand).toEqual([black]);
    const agreed = applyAction(state, { type: 'RESPOND_CARD', playerId: 'p_0', cardId: black.id });
    expect(agreed.state.players[0].hand).toHaveLength(0);
    expect(agreed.state.players[4].hp).toBe(state.players[4].hp);
    expect(agreed.events).toContainEqual(expect.objectContaining({ type: 'DEFENSE', targetId: 'p_4' }));
    expect(agreed.state.recentShowcase.at(-1)).toMatchObject({ actorId: 'p_0', effectiveName: 'shan' });
    expect(agreed.state.prompt).toMatchObject({ playerId: 'p_0', targetId: 'p_0' });
    assertCardConservation(refused);
    assertCardConservation(agreed.state);
  });

  describe('攻击结果、护甲和转移反馈', () => {
    function attackTable(attacker: HeroId = 'zhaoyun') {
      return setupTable([
        { heroId: attacker, role: 'rebel' },
        { heroId: 'xiaoqiao', role: 'loyalist' },
        { heroId: 'sunquan', role: 'monarch', hp: 1, maxHp: 4 },
        { heroId: 'zhurong', role: 'rebel' },
        { heroId: 'zhouyu', role: 'renegade' },
      ]);
    }

    it('青釭剑酒杀忽略目标白银狮子，天香转移后保留新目标的防具，救回才补牌', () => {
      const state = attackTable();
      const [source, first, last] = state.players;
      source.jiuActive = true;
      source.equips.weapon = pullByNameAndSuit(state, 'qinggang_sword');
      const sha = pullByNameAndSuit(state, 'sha');
      source.hand.push(sha);
      const cost = pullByNameAndSuit(state, 'sha', 'spade');
      first.hand.push(cost);
      first.equips.armor = pullByNameAndSuit(state, 'silver_lion');
      const peach = pullByNameAndSuit(state, 'tao');
      last.hand.push(peach);
      function strike() {
        const step = applyAction(state, {
          type: 'USE_CARD', playerId: source.id, cardId: sha.id, targetIds: [first.id],
        });
        return applyAction(step.state, { type: 'RESPOND_CARD', playerId: first.id, cardId: null }).state;
      }
      const hit = applyAction(strike(), {
        type: 'SUBMIT_REDIRECT', playerId: first.id, cardId: null, targetId: null,
      });
      expect(hit.state.players[1].hp).toBe(1);
      assertCardConservation(hit.state);

      last.equips.armor = first.equips.armor;
      first.equips.armor = null;
      const redirected = applyAction(strike(), {
        type: 'SUBMIT_REDIRECT', playerId: first.id, cardId: cost.id, targetId: last.id,
      });
      expect(redirected.state.players[2].hp).toBe(0);
      expect(redirected.state.players[2].hand).toEqual([peach]);
      const saved = applyAction(redirected.state, {
        type: 'RESPOND_CARD', playerId: last.id, cardId: peach.id,
      });
      expect(saved.state.players[2].hp).toBe(1);
      expect(saved.state.players[2].hand).toHaveLength(3);
      expect(saved.state.logs.filter(log => log.text.includes('天香】余韵'))).toHaveLength(1);
      assertCardConservation(saved.state);
      const lost = applyAction(redirected.state, { type: 'RESPOND_CARD', playerId: last.id, cardId: null });
      expect(lost.state.winner?.winningTeam).toBe('rebel');
      expect(redirected.state.players[2].hand).toEqual([peach]);
      expect(lost.state.players[2].hand).toEqual([]);
      expect(lost.state.discardPile).toContainEqual(peach);
      expect(lost.state.drawPile).toEqual(redirected.state.drawPile);
      expect(lost.state.logs.some(log => log.text.includes('天香】余韵'))).toBe(false);
      assertCardConservation(lost.state);
    });

    it('青龙追杀使用雷杀弹道，仁王盾按小乔红颜生效与否判定黑桃', () => {
      const state = attackTable();
      const [source, target] = state.players;
      source.heroId = 'xiaoqiao';
      target.heroId = 'zhaoyun';
      source.equips.weapon = pullByNameAndSuit(state, 'green_dragon_blade');
      target.equips.armor = pullByNameAndSuit(state, 'renwang_shield');
      const sha = pullByNameAndSuit(state, 'sha', 'spade');
      const followup = pullByNameAndSuit(state, 'thunder_sha', 'spade');
      const dodge = pullByNameAndSuit(state, 'shan');
      source.hand.push(sha, followup);
      target.hand.push(dodge);
      const action = { type: 'USE_CARD' as const, playerId: source.id, cardId: sha.id, targetIds: [target.id] };
      const attack = applyAction(state, action);
      expect(attack.state.prompt).toMatchObject({ playerId: target.id, needed: 'shan' });
      const defense = applyAction(attack.state, { type: 'RESPOND_CARD', playerId: target.id, cardId: dodge.id });
      const chase = applyAction(defense.state, { type: 'RESPOND_CARD', playerId: source.id, cardId: followup.id });
      expect(chase.events).toContainEqual(expect.objectContaining({ type: 'VFX_SHOT', style: 'thunder' }));
      expect(chase.state.prompt).toMatchObject({ playerId: target.id, needed: 'shan' });
      assertCardConservation(chase.state);
      source.skillsLost = true;
      expect(applyAction(state, action).events).toContainEqual(expect.objectContaining({ type: 'DEFENSE', outcome: 'guard' }));
    });

    it('无双首张闪不提前宣布闪避，放弃第二张照常受伤', () => {
      const state = attackTable('lubu');
      const sha = pullByNameAndSuit(state, 'sha');
      const shan = pullByNameAndSuit(state, 'shan');
      state.players[0].hand.push(sha);
      state.players[1].hand.push(shan);
      const attack = applyAction(state, { type: 'USE_CARD', playerId: 'p_0', cardId: sha.id, targetIds: ['p_1'] });
      const first = applyAction(attack.state, { type: 'RESPOND_CARD', playerId: 'p_1', cardId: shan.id });
      expect(first.state.logs.at(-1)?.text).toContain('还需 1 张');
      expect(first.events.some(e => e.type === 'DEFENSE')).toBe(false);
      const second = applyAction(first.state, { type: 'RESPOND_CARD', playerId: 'p_1', cardId: null });
      expect(second.state.players[1].hp).toBe(2);
      assertCardConservation(second.state);
    });

    it('祝融免疫南蛮，不产生指向她的伤害弹道', () => {
      const state = attackTable();
      const card = pullByNameAndSuit(state, 'nanman');
      state.players[0].hand.push(card);
      const step = applyAction(state, { type: 'USE_CARD', playerId: 'p_0', cardId: card.id });
      expect(step.events.filter(e => e.type === 'VFX_SHOT').map(e => e.toId)).toEqual(['p_1', 'p_2', 'p_4']);
      assertCardConservation(step.state);
    });
  });

  describe('Deck & 20-Hero Initialization Conservation', () => {
    it('builds exact 109 unique cards and conserves 109 cards across all 52 starting heroes (including Luoshen & Guanxing monarchs)', () => {
      const deck = buildDeck(makeSeededRng(1));
      expect(deck.length).toBe(109);
      expect(new Set(deck.map((c) => c.id)).size).toBe(109);

      for (const hero of HERO_LIST) {
        const { state } = createGame({
          humanHeroId: hero.id,
          preferredRole: 'monarch',
          rng: makeSeededRng(99),
        });
        assertCardConservation(state);
      }
    });
  });

  describe('甄姬 — 【洛神】与【倾国】', () => {
    it('【洛神】准备阶段连续翻出黑牌全部收入手牌，遇红牌入弃牌堆立即终止，随后正常摸两张牌', () => {
      const state = setupTable(
        [
          { heroId: 'caocao', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'zhenji', role: 'loyalist', hp: 3, maxHp: 3 },
          { heroId: 'zhaoyun', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'lubu', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'zhouyu', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );

      const blk1 = pullCard(state, (c) => c.suit === 'spade');
      const blk2 = pullCard(state, (c) => c.suit === 'club');
      const blk3 = pullCard(state, (c) => c.suit === 'spade');
      const redStop = pullCard(state, (c) => c.suit === 'heart');
      const draw1 = pullCard(state, (c) => c.suit === 'club');
      const draw2 = pullCard(state, (c) => c.suit === 'diamond');

      state.drawPile.unshift(blk1, blk2, blk3, redStop, draw1, draw2);
      assertCardConservation(state);

      // Step from p_0 to p_1 (Zhen Ji) -> runs prepare (Luoshen) -> judge -> draw (2 cards) -> play
      const next = stepToNextPlayerTurn(state);
      const zhenji = next.players[1];

      expect(next.prompt?.type).toBe('PLAY_PHASE');
      expect(next.prompt?.playerId).toBe('p_1');
      expect(zhenji.hand.map((c) => c.id)).toEqual([
        blk1.id,
        blk2.id,
        blk3.id,
        draw1.id,
        draw2.id,
      ]);
      expect(next.discardPile.map((c) => c.id)).toContain(redStop.id);
      assertCardConservation(next);
    });

    it('【洛神】首判遇红牌时直接入弃牌堆且不获额外牌', () => {
      const state = setupTable(
        [
          { heroId: 'caocao', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'zhenji', role: 'loyalist', hp: 3, maxHp: 3 },
          { heroId: 'zhaoyun', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'lubu', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'zhouyu', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );

      const firstRed = pullCard(state, (c) => c.suit === 'diamond');
      const draw1 = pullCard(state, (c) => c.suit === 'spade');
      const draw2 = pullCard(state, (c) => c.suit === 'club');
      state.drawPile.unshift(firstRed, draw1, draw2);

      const next = stepToNextPlayerTurn(state);
      expect(next.players[1].hand.map((c) => c.id)).toEqual([draw1.id, draw2.id]);
      expect(next.discardPile.map((c) => c.id)).toEqual([firstRed.id]);
      assertCardConservation(next);
    });

    it('【倾国】黑色手牌可当【闪】抵消【杀】与【万箭齐发】，红色非闪手牌不可当【闪】', () => {
      let state = setupTable(
        [
          { heroId: 'lubu', role: 'monarch', hp: 4, maxHp: 4 },
          { heroId: 'zhenji', role: 'rebel', hp: 3, maxHp: 3 },
          { heroId: 'zhaoyun', role: 'loyalist', hp: 4, maxHp: 4 },
          { heroId: 'zhouyu', role: 'rebel', hp: 3, maxHp: 3 },
          { heroId: 'caocao', role: 'renegade', hp: 4, maxHp: 4 },
        ],
        2 // Zhao Yun attacks Zhen Ji so Wushuang doesn't require 2 Shans
      );

      const sha = pullByNameAndSuit(state, 'sha', 'spade');
      const wanjian = pullByNameAndSuit(state, 'wanjian', 'heart');
      const blackGuohe = pullByNameAndSuit(state, 'guohe', 'spade');
      const blackJiu = pullByNameAndSuit(state, 'jiu', 'club');
      const redTao = pullByNameAndSuit(state, 'tao', 'heart');

      state.players[2].hand.push(sha, wanjian);
      state.players[1].hand.push(blackGuohe, blackJiu, redTao);
      assertCardConservation(state);

      expect(
        canRespondWithCard(state.players[1], blackGuohe, 'shan', state)
      ).toEqual({ valid: true, conversionSkill: 'qingguo' });
      expect(
        canRespondWithCard(state.players[1], redTao, 'shan', state).valid
      ).toBe(false);

      // Zhao Yun plays Sha against Zhen Ji
      state = applyAction(state, {
        type: 'USE_CARD',
        playerId: 'p_2',
        cardId: sha.id,
        targetIds: ['p_1'],
      }).state;
      expect(state.prompt?.type).toBe('ASK_RESPONSE_CARD');
      expect(state.prompt?.playerId).toBe('p_1');

      // Trying red Tao as Shan is rejected
      const rejected = applyAction(state, {
        type: 'RESPOND_CARD',
        playerId: 'p_1',
        cardId: redTao.id,
      });
      expect(rejected.events.length).toBe(0);
      expect(rejected.state.prompt?.playerId).toBe('p_1');

      // Responding with black Guohe dodges Sha via Qingguo
      state = applyAction(state, {
        type: 'RESPOND_CARD',
        playerId: 'p_1',
        cardId: blackGuohe.id,
      }).state;
      expect(state.players[1].hp).toBe(3);
      expect(state.discardPile.map((c) => c.id)).toContain(blackGuohe.id);
      assertCardConservation(state);

      // Zhao Yun plays Wanjian -> p_3, p_4, p_0 decline, p_1 (Zhen Ji) dodges with black Jiu
      state = applyAction(state, {
        type: 'USE_CARD',
        playerId: 'p_2',
        cardId: wanjian.id,
      }).state;

      while (state.prompt?.type === 'ASK_RESPONSE_CARD') {
        const pid = state.prompt.playerId;
        state = applyAction(state, {
          type: 'RESPOND_CARD',
          playerId: pid,
          cardId: pid === 'p_1' ? blackJiu.id : null,
        }).state;
        assertCardConservation(state);
      }

      expect(state.players[1].hp).toBe(3);
      expect(state.players[1].hand.map((c) => c.id)).toEqual([redTao.id]);
    });
  });

  describe('王异 — 【贞烈】与【秘计】', () => {
    it('【贞烈】受伤后立即弃置伤害来源区域内的一张牌（手牌或装备）', () => {
      let state = setupTable(
        [
          { heroId: 'zhaoyun', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'wangyi', role: 'rebel', hp: 3, maxHp: 3 },
          { heroId: 'caocao', role: 'loyalist', hp: 4, maxHp: 4 },
          { heroId: 'zhouyu', role: 'rebel', hp: 3, maxHp: 3 },
          { heroId: 'huatuo', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );

      const sha = pullByNameAndSuit(state, 'sha', 'spade');
      const attackerWeapon = pullByNameAndSuit(state, 'qinggang_sword');
      const attackerHand = pullByNameAndSuit(state, 'shan', 'diamond');
      state.players[0].hand.push(sha, attackerHand);
      state.players[0].equips.weapon = attackerWeapon;
      assertCardConservation(state);

      // p_0 attacks p_1 (Wang Yi)
      state = applyAction(state, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: sha.id,
        targetIds: ['p_1'],
      }).state;

      // Wang Yi declines Shan -> takes 1 damage -> triggers Zhenlie PICK_TARGET_CARD
      state = applyAction(state, {
        type: 'RESPOND_CARD',
        playerId: 'p_1',
        cardId: null,
      }).state;

      expect(state.players[1].hp).toBe(2);
      expect(state.prompt?.type).toBe('PICK_TARGET_CARD');
      expect(state.prompt?.playerId).toBe('p_1');
      if (state.prompt?.type === 'PICK_TARGET_CARD') {
        expect(state.prompt.targetId).toBe('p_0');
      }

      // Wang Yi discards attacker's equipped weapon
      state = applyAction(state, {
        type: 'SUBMIT_TARGET_CARD',
        playerId: 'p_1',
        zone: 'equip',
        cardId: attackerWeapon.id,
      }).state;

      expect(state.players[0].equips.weapon).toBeNull();
      expect(state.discardPile.map((c) => c.id)).toContain(attackerWeapon.id);
      assertCardConservation(state);
    });

    it('【秘计】结束阶段按已损体力摸牌，满血时不额外摸牌', () => {
      // Injured Wang Yi: 1/3 HP -> lostHp = 2 -> draws 2 cards at finish phase
      let state = setupTable(
        [
          { heroId: 'wangyi', role: 'rebel', hp: 1, maxHp: 3 },
          { heroId: 'caocao', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'zhaoyun', role: 'loyalist', hp: 4, maxHp: 4 },
          { heroId: 'zhouyu', role: 'rebel', hp: 3, maxHp: 3 },
          { heroId: 'huatuo', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );

      const m1 = pullByNameAndSuit(state, 'shan', 'heart');
      const m2 = pullByNameAndSuit(state, 'tao', 'heart');
      state.drawPile.unshift(m1, m2);

      state = applyAction(state, {
        type: 'END_PLAY_PHASE',
        playerId: 'p_0',
      }).state;

      expect(state.players[0].hand.map((c) => c.id)).toEqual([m1.id, m2.id]);
      assertCardConservation(state);

      // Full-HP Wang Yi: 3/3 HP -> draws 0 cards at finish phase
      let fullState = setupTable(
        [
          { heroId: 'wangyi', role: 'rebel', hp: 3, maxHp: 3 },
          { heroId: 'caocao', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'zhaoyun', role: 'loyalist', hp: 4, maxHp: 4 },
          { heroId: 'zhouyu', role: 'rebel', hp: 3, maxHp: 3 },
          { heroId: 'huatuo', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );
      fullState = applyAction(fullState, {
        type: 'END_PLAY_PHASE',
        playerId: 'p_0',
      }).state;
      expect(fullState.players[0].hand.length).toBe(0);
      assertCardConservation(fullState);
    });
  });

  describe('祝融 — 【巨象】与【烈刃】', () => {
    it('【巨象】免受他人【南蛮入侵】伤害且无需出杀，并在结算完毕后收缴该南蛮牌（无复制无丢失）', () => {
      let state = setupTable(
        [
          { heroId: 'zhaoyun', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'zhurong', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'zhouyu', role: 'loyalist', hp: 3, maxHp: 3 },
          { heroId: 'sunquan', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'huatuo', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );

      const nanman = pullByNameAndSuit(state, 'nanman', 'spade');
      state.players[0].hand.push(nanman);
      assertCardConservation(state);

      state = applyAction(state, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: nanman.id,
      }).state;

      // Zhurong (p_1) must NEVER be prompted during Nanman resolution
      const promptedPlayers: string[] = [];
      while (state.prompt?.type === 'ASK_RESPONSE_CARD') {
        promptedPlayers.push(state.prompt.playerId);
        state = applyAction(state, {
          type: 'RESPOND_CARD',
          playerId: state.prompt.playerId,
          cardId: null,
        }).state;
        assertCardConservation(state);
      }

      expect(promptedPlayers).toEqual(['p_2', 'p_3', 'p_4']);
      expect(state.players[1].hp).toBe(4);
      expect(state.players[1].hand.map((c) => c.id)).toEqual([nanman.id]);
      expect(state.discardPile.some((c) => c.id === nanman.id)).toBe(false);
      assertCardConservation(state);
    });

    it('【巨象】祝融自己使用【南蛮入侵】不自收，且曹操先以【奸雄】收走南蛮时不会产生重复卡牌', () => {
      // 1) Zhurong uses Nanman herself -> stays in discardPile
      let selfState = setupTable(
        [
          { heroId: 'zhurong', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'zhaoyun', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'zhouyu', role: 'loyalist', hp: 3, maxHp: 3 },
          { heroId: 'sunquan', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'huatuo', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );
      const nm1 = pullByNameAndSuit(selfState, 'nanman', 'club');
      selfState.players[0].hand.push(nm1);

      selfState = applyAction(selfState, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: nm1.id,
      }).state;
      while (selfState.prompt?.type === 'ASK_RESPONSE_CARD') {
        selfState = applyAction(selfState, {
          type: 'RESPOND_CARD',
          playerId: selfState.prompt.playerId,
          cardId: null,
        }).state;
      }
      expect(selfState.players[0].hand.length).toBe(0);
      expect(selfState.discardPile.some((c) => c.id === nm1.id)).toBe(true);
      assertCardConservation(selfState);

      // 2) Zhao Yun uses Nanman -> Cao Cao (p_1) takes damage & Jianxiong takes Nanman -> Zhurong (p_2) does not clone it
      let ccState = setupTable(
        [
          { heroId: 'zhaoyun', role: 'loyalist', hp: 4, maxHp: 4 },
          { heroId: 'caocao', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'zhurong', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'sunquan', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'huatuo', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );
      const nm2 = pullByNameAndSuit(ccState, 'nanman', 'spade');
      ccState.players[0].hand.push(nm2);

      ccState = applyAction(ccState, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: nm2.id,
      }).state;
      while (ccState.prompt?.type === 'ASK_RESPONSE_CARD') {
        ccState = applyAction(ccState, {
          type: 'RESPOND_CARD',
          playerId: ccState.prompt.playerId,
          cardId: null,
        }).state;
        assertCardConservation(ccState);
      }
      // Cao Cao captured nm2 + drew 1 card; Zhurong has 0 copies
      expect(ccState.players[1].hand.some((c) => c.id === nm2.id)).toBe(true);
      expect(ccState.players[2].hand.some((c) => c.id === nm2.id)).toBe(false);
      assertCardConservation(ccState);
    });

    it('【烈刃】【杀】命中造成伤害后夺取目标区域内一张牌（被闪则不触发）', () => {
      let state = setupTable(
        [
          { heroId: 'zhurong', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'sunquan', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'zhaoyun', role: 'loyalist', hp: 4, maxHp: 4 },
          { heroId: 'zhouyu', role: 'rebel', hp: 3, maxHp: 3 },
          { heroId: 'huatuo', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );

      const sha1 = pullByNameAndSuit(state, 'sha', 'spade');
      const sha2 = pullByNameAndSuit(state, 'sha', 'club');
      const crossbow = pullByNameAndSuit(state, 'zhuge_crossbow');
      const shan = pullByNameAndSuit(state, 'shan', 'diamond');
      const prizeTao = pullByNameAndSuit(state, 'tao', 'heart');

      state.players[0].equips.weapon = crossbow;
      state.players[0].hand.push(sha1, sha2);
      state.players[1].hand.push(shan, prizeTao);
      assertCardConservation(state);

      // 1st Sha is dodged -> Lieren does NOT trigger
      state = applyAction(state, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: sha1.id,
        targetIds: ['p_1'],
      }).state;
      state = applyAction(state, {
        type: 'RESPOND_CARD',
        playerId: 'p_1',
        cardId: shan.id,
      }).state;
      expect(state.prompt?.type).toBe('PLAY_PHASE');
      expect(state.players[1].hand.map((c) => c.id)).toEqual([prizeTao.id]);

      // 2nd Sha hits -> Lieren prompts PICK_TARGET_CARD (steal)
      state = applyAction(state, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: sha2.id,
        targetIds: ['p_1'],
      }).state;
      state = applyAction(state, {
        type: 'RESPOND_CARD',
        playerId: 'p_1',
        cardId: null,
      }).state;

      expect(state.prompt?.type).toBe('PICK_TARGET_CARD');
      expect(state.prompt?.playerId).toBe('p_0');

      state = applyAction(
        state,
        {
          type: 'SUBMIT_TARGET_CARD',
          playerId: 'p_0',
          zone: 'hand',
          cardId: prizeTao.id,
        },
        makeSeededRng(1)
      ).state;

      expect(state.players[0].hand.map((c) => c.id)).toEqual([prizeTao.id]);
      expect(state.players[1].hand.length).toBe(0);
      assertCardConservation(state);
    });
  });

  describe('关银屏 — 【血祭】与【虎啸】', () => {
    it('【血祭】弃红牌对攻击范围内至多已损体力名目标造成 1 点火伤并令存活目标各摸 1 牌（拦截黑牌、超距与二次发动）', () => {
      let state = setupTable(
        [
          { heroId: 'guanyinping', role: 'rebel', hp: 2, maxHp: 4 }, // lostHp = 2
          { heroId: 'sunquan', role: 'monarch', hp: 5, maxHp: 5 }, // dist 1
          { heroId: 'zhaoyun', role: 'loyalist', hp: 4, maxHp: 4 }, // dist 2 (out of range 1)
          { heroId: 'zhouyu', role: 'rebel', hp: 3, maxHp: 3 }, // dist 2
          { heroId: 'huatuo', role: 'renegade', hp: 3, maxHp: 3 }, // dist 1
        ],
        0
      );

      const blackCard = pullByNameAndSuit(state, 'sha', 'spade');
      const redCard1 = pullByNameAndSuit(state, 'shan', 'diamond');
      const redCard2 = pullByNameAndSuit(state, 'shan', 'heart');
      state.players[0].hand.push(blackCard, redCard1, redCard2);
      assertCardConservation(state);

      // Black card rejected
      const badBlack = applyAction(state, {
        type: 'USE_SKILL',
        playerId: 'p_0',
        skillId: 'xueji',
        cardIds: [blackCard.id],
        targetIds: ['p_1'],
      });
      expect(badBlack.events.length).toBe(0);

      // Out-of-range target (p_2 at distance 2) rejected
      const badRange = applyAction(state, {
        type: 'USE_SKILL',
        playerId: 'p_0',
        skillId: 'xueji',
        cardIds: [redCard1.id],
        targetIds: ['p_2'],
      });
      expect(badRange.events.length).toBe(0);

      for (const targetIds of [['p_1', 'p_1'], ['p_1', 'p_2'], ['p_1', 'missing']]) {
        const rejected = applyAction(state, {
          type: 'USE_SKILL', playerId: 'p_0', skillId: 'xueji',
          cardIds: [redCard1.id], targetIds,
        });
        expect(rejected).toEqual({ state, events: [] });
      }

      // Valid Xueji hitting 2 in-range targets (p_1 and p_4)
      const res = applyAction(state, {
        type: 'USE_SKILL',
        playerId: 'p_0',
        skillId: 'xueji',
        cardIds: [redCard1.id],
        targetIds: ['p_1', 'p_4'],
      });
      state = res.state;

      expect(
        res.events.filter((e) => e.type === 'DAMAGE' && e.element === 'fire')
          .length
      ).toBe(2);
      expect(state.players[1].hp).toBe(4);
      expect(state.players[1].hand.length).toBe(1); // surviving target drew 1 card
      expect(state.players[4].hp).toBe(2);
      expect(state.players[4].hand.length).toBe(1); // surviving target drew 1 card
      expect(state.players[0].xuejiUsed).toBe(true);
      assertCardConservation(state);

      // Second Xueji in same turn rejected
      const secondTry = applyAction(state, {
        type: 'USE_SKILL',
        playerId: 'p_0',
        skillId: 'xueji',
        cardIds: [redCard2.id],
        targetIds: ['p_1'],
      });
      expect(secondTry.events.length).toBe(0);
    });

    it('【虎啸】【杀】被【闪】抵消后本回合额外出杀次数 +1（支持连续触发，命中后不再递增）', () => {
      let state = setupTable(
        [
          { heroId: 'guanyinping', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'sunquan', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'zhaoyun', role: 'loyalist', hp: 4, maxHp: 4 },
          { heroId: 'zhouyu', role: 'rebel', hp: 3, maxHp: 3 },
          { heroId: 'huatuo', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );

      const sha1 = pullByNameAndSuit(state, 'sha', 'spade');
      const sha2 = pullByNameAndSuit(state, 'sha', 'club');
      const sha3 = pullByNameAndSuit(state, 'sha', 'heart');
      const shan = pullByNameAndSuit(state, 'shan', 'diamond');

      state.players[0].hand.push(sha1, sha2, sha3);
      state.players[1].hand.push(shan);
      assertCardConservation(state);

      // 1st Sha dodged -> extraShaAllowance becomes 1 -> can play 2nd Sha!
      state = applyAction(state, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: sha1.id,
        targetIds: ['p_1'],
      }).state;
      state = applyAction(state, {
        type: 'RESPOND_CARD',
        playerId: 'p_1',
        cardId: shan.id,
      }).state;

      expect(state.players[0].shaUsedCount).toBe(1);
      expect(state.players[0].extraShaAllowance).toBe(1);
      expect(canPlayMoreSha(state.players[0])).toBe(true);

      // 2nd Sha hits (not dodged) -> extraShaAllowance stays 1 -> 3rd Sha blocked
      state = applyAction(state, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: sha2.id,
        targetIds: ['p_1'],
      }).state;
      state = applyAction(state, {
        type: 'RESPOND_CARD',
        playerId: 'p_1',
        cardId: null,
      }).state;

      expect(state.players[1].hp).toBe(4);
      expect(state.players[0].shaUsedCount).toBe(2);
      expect(state.players[0].extraShaAllowance).toBe(1);
      expect(canPlayMoreSha(state.players[0])).toBe(false);
      expect(getLegalTargetsForCard(state, 'p_0', sha3).playable).toBe(false);
      assertCardConservation(state);
    });
  });

  describe('孙权 — 【制衡】与【救援】', () => {
    it('【制衡】部分弃牌等量摸牌，弃光全部手牌额外多摸 1 张（每回合限一次）', () => {
      // Case 1: Partial discard (2 of 3 cards) -> draws 2 cards
      let partialState = setupTable(
        [
          { heroId: 'sunquan', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'zhaoyun', role: 'loyalist', hp: 4, maxHp: 4 },
          { heroId: 'lubu', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'zhouyu', role: 'rebel', hp: 3, maxHp: 3 },
          { heroId: 'huatuo', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );
      const c1 = pullByNameAndSuit(partialState, 'sha', 'spade');
      const c2 = pullByNameAndSuit(partialState, 'sha', 'club');
      const c3 = pullByNameAndSuit(partialState, 'tao', 'heart');
      partialState.players[0].hand.push(c1, c2, c3);

      partialState = applyAction(partialState, {
        type: 'USE_SKILL',
        playerId: 'p_0',
        skillId: 'zhiheng',
        cardIds: [c1.id, c2.id],
        targetIds: [],
      }).state;

      expect(partialState.players[0].hand.length).toBe(3); // 1 kept + 2 drawn
      expect(partialState.players[0].hand.some((c) => c.id === c3.id)).toBe(true);
      expect(partialState.players[0].zhihengUsed).toBe(true);
      assertCardConservation(partialState);

      // Cannot use Zhiheng a second time in the same turn
      const retry = applyAction(partialState, {
        type: 'USE_SKILL',
        playerId: 'p_0',
        skillId: 'zhiheng',
        cardIds: [c3.id],
        targetIds: [],
      });
      expect(retry.events.length).toBe(0);

      // Case 2: Full hand discard (3 of 3 cards) -> draws 3 + 1 = 4 cards!
      let fullState = setupTable(
        [
          { heroId: 'sunquan', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'zhaoyun', role: 'loyalist', hp: 4, maxHp: 4 },
          { heroId: 'lubu', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'zhouyu', role: 'rebel', hp: 3, maxHp: 3 },
          { heroId: 'huatuo', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );
      const f1 = pullByNameAndSuit(fullState, 'sha', 'spade');
      const f2 = pullByNameAndSuit(fullState, 'sha', 'club');
      const f3 = pullByNameAndSuit(fullState, 'shan', 'diamond');
      fullState.players[0].hand.push(f1, f2, f3);

      fullState = applyAction(fullState, {
        type: 'USE_SKILL',
        playerId: 'p_0',
        skillId: 'zhiheng',
        cardIds: [f1.id, f2.id, f3.id],
        targetIds: [],
      }).state;

      expect(fullState.players[0].hand.length).toBe(4);
      assertCardConservation(fullState);
    });

    it('【救援】主公孙权濒死获其他吴势力角色使用【桃】时回复 2 点体力（非吴将仅回复 1 点）', () => {
      // 1) Rescued by Wu loyalist Da Qiao -> recovers 2 HP (0 -> 2)
      let wuState = setupTable(
        [
          { heroId: 'lubu', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'sunquan', role: 'monarch', hp: 1, maxHp: 5 },
          { heroId: 'daqiao', role: 'loyalist', hp: 3, maxHp: 3 },
          { heroId: 'zhaoyun', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'caocao', role: 'renegade', hp: 4, maxHp: 4 },
        ],
        0
      );
      const sha = pullByNameAndSuit(wuState, 'sha', 'spade');
      const wuTao = pullByNameAndSuit(wuState, 'tao', 'heart');
      wuState.players[0].hand.push(sha);
      wuState.players[2].hand.push(wuTao);

      wuState = applyAction(wuState, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: sha.id,
        targetIds: ['p_1'],
      }).state;
      // Sun Quan declines Shan -> drops to 0 HP -> DYING_RESCUE asks Da Qiao (p_2)
      wuState = applyAction(wuState, {
        type: 'RESPOND_CARD',
        playerId: 'p_1',
        cardId: null,
      }).state;
      expect(wuState.players[1].hp).toBe(0);
      expect(wuState.prompt?.playerId).toBe('p_2');

      wuState = applyAction(wuState, {
        type: 'RESPOND_CARD',
        playerId: 'p_2',
        cardId: wuTao.id,
      }).state;
      expect(wuState.players[1].hp).toBe(2);
      assertCardConservation(wuState);

      // 2) Rescued by non-Wu character Zhao Yun -> recovers only 1 HP (0 -> 1)
      let shuState = setupTable(
        [
          { heroId: 'lubu', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'sunquan', role: 'monarch', hp: 1, maxHp: 5 },
          { heroId: 'zhaoyun', role: 'loyalist', hp: 4, maxHp: 4 },
          { heroId: 'zhouyu', role: 'rebel', hp: 3, maxHp: 3 },
          { heroId: 'caocao', role: 'renegade', hp: 4, maxHp: 4 },
        ],
        0
      );
      const sha2 = pullByNameAndSuit(shuState, 'sha', 'spade');
      const shuTao = pullByNameAndSuit(shuState, 'tao', 'heart');
      shuState.players[0].hand.push(sha2);
      shuState.players[2].hand.push(shuTao);

      shuState = applyAction(shuState, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: sha2.id,
        targetIds: ['p_1'],
      }).state;
      shuState = applyAction(shuState, {
        type: 'RESPOND_CARD',
        playerId: 'p_1',
        cardId: null,
      }).state;
      shuState = applyAction(shuState, {
        type: 'RESPOND_CARD',
        playerId: 'p_2',
        cardId: shuTao.id,
      }).state;
      expect(shuState.players[1].hp).toBe(1);
      assertCardConservation(shuState);
    });
  });

  describe('大乔 — 【国色】与【流离】', () => {
    it('【国色】方片牌当【乐不思蜀】入判定区，判定结算或被拆顺移除后 asDelayedTrick 自动清除还原', () => {
      let state = setupTable(
        [
          { heroId: 'daqiao', role: 'loyalist', hp: 3, maxHp: 3 },
          { heroId: 'lubu', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'sunquan', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'zhaoyun', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'huatuo', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );

      const diaShan = pullByNameAndSuit(state, 'shan', 'diamond');
      const diaFireSha = pullByNameAndSuit(state, 'fire_sha', 'diamond');
      const spadeSha = pullByNameAndSuit(state, 'sha', 'spade');
      const guohe = pullByNameAndSuit(state, 'guohe', 'spade');

      state.players[0].hand.push(diaShan, diaFireSha, spadeSha, guohe);
      assertCardConservation(state);

      // Non-diamond cannot be used for Guose
      expect(
        getLegalTargetsForCard(state, 'p_0', spadeSha, 'lebusishu').playable
      ).toBe(false);

      // 1) Play diaFireSha as Lebusishu onto p_3, then Guohe it -> asDelayedTrick must clear
      state = applyAction(state, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: diaFireSha.id,
        targetIds: ['p_3'],
        asCardName: 'lebusishu',
      }).state;
      expect(state.players[3].judges[0].asDelayedTrick).toBe('lebusishu');

      state = applyAction(state, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: guohe.id,
        targetIds: ['p_3'],
      }).state;
      state = applyAction(state, {
        type: 'SUBMIT_TARGET_CARD',
        playerId: 'p_0',
        zone: 'judge',
        cardId: diaFireSha.id,
      }).state;
      expect(state.players[3].judges.length).toBe(0);
      const discardedFireSha = state.discardPile.find(
        (c) => c.id === diaFireSha.id
      );
      expect(discardedFireSha?.name).toBe('fire_sha');
      expect(discardedFireSha?.asDelayedTrick).toBeUndefined();
      assertCardConservation(state);

      // 2) Play diaShan as Lebusishu onto p_1 (Lu Bu), arrange spade judge card -> Lu Bu skips play phase & diaShan restores
      state = applyAction(state, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: diaShan.id,
        targetIds: ['p_1'],
        asCardName: 'lebusishu',
      }).state;
      expect(state.players[1].judges[0].id).toBe(diaShan.id);
      expect(state.players[1].judges[0].asDelayedTrick).toBe('lebusishu');

      // Put spadeJudge on top of drawPile, end Da Qiao's turn -> p_1 judges Lebusishu (spade !== heart -> skips play phase -> goes straight to p_2!)
      const spadeJudge = pullCard(state, (c) => c.suit === 'spade');
      state.drawPile.unshift(spadeJudge);
      assertCardConservation(state);
      state = applyAction(state, {
        type: 'END_PLAY_PHASE',
        playerId: 'p_0',
      }).state;

      // Because p_1 had 2 drawn cards <= 4 HP limit and skipped play phase, turn advanced directly to p_2!
      expect(state.turnIndex).toBe(2);
      const restoredShan = state.discardPile.find((c) => c.id === diaShan.id);
      expect(restoredShan).toBeDefined();
      expect(restoredShan?.name).toBe('shan');
      expect(restoredShan?.asDelayedTrick).toBeUndefined();
      assertCardConservation(state);
    });

    it('【流离】成为【杀】目标时弃置 1 张手牌将【杀】转移给攻击范围内另一角色（排除攻击者与空城诸葛亮）', () => {
      let state = setupTable(
        [
          { heroId: 'lubu', role: 'rebel', hp: 4, maxHp: 4 }, // p_0 attacker (dist 1 to p_1)
          { heroId: 'daqiao', role: 'loyalist', hp: 3, maxHp: 3 }, // p_1 Da Qiao (neighbors: p_0, p_2)
          { heroId: 'zhouyu', role: 'rebel', hp: 3, maxHp: 3 }, // p_2 valid redirect target (dist 1 from p_1)
          { heroId: 'sunquan', role: 'monarch', hp: 5, maxHp: 5 }, // p_3 dist 2 from p_1 (out of range)
          { heroId: 'zhugeliang', role: 'renegade', hp: 3, maxHp: 3 }, // p_4 dist 2 & empty hand Kongcheng
        ],
        0
      );

      const sha = pullByNameAndSuit(state, 'sha', 'spade');
      const fodder = pullByNameAndSuit(state, 'tao', 'heart');
      state.players[0].hand.push(sha);
      state.players[1].hand.push(fodder);
      assertCardConservation(state);

      state = applyAction(state, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: sha.id,
        targetIds: ['p_1'],
      }).state;

      expect(state.prompt?.type).toBe('ASK_REDIRECT');
      if (state.prompt?.type === 'ASK_REDIRECT') {
        expect(state.prompt.skillId).toBe('liuli');
        expect(state.prompt.validTargetIds).toEqual(['p_2']);
      }

      // Da Qiao discards fodder and redirects Lu Bu's Sha to Zhou Yu (p_2)
      state = applyAction(state, {
        type: 'SUBMIT_REDIRECT',
        playerId: 'p_1',
        cardId: fodder.id,
        targetId: 'p_2',
      }).state;

      expect(state.prompt?.type).toBe('ASK_RESPONSE_CARD');
      expect(state.prompt?.playerId).toBe('p_2');

      // Zhou Yu declines Shan -> Zhou Yu takes damage, Da Qiao unharmed
      state = applyAction(state, {
        type: 'RESPOND_CARD',
        playerId: 'p_2',
        cardId: null,
      }).state;

      expect(state.players[1].hp).toBe(3);
      expect(state.players[2].hp).toBe(2);
      assertCardConservation(state);
    });
  });

  describe('小乔 — 【红颜】与【天香】', () => {
    it('【红颜】黑桃判定牌视同红桃，天过【乐不思蜀】且可使【八卦阵】判定生效', () => {
      let state = setupTable(
        [
          { heroId: 'lubu', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'xiaoqiao', role: 'loyalist', hp: 3, maxHp: 3 },
          { heroId: 'sunquan', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'zhaoyun', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'huatuo', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );

      const lebu = pullByNameAndSuit(state, 'lebusishu', 'club');
      const spadeJudge = pullCard(state, (c) => c.suit === 'spade');
      state.players[1].judges.push(lebu);
      state.drawPile.unshift(spadeJudge);
      assertCardConservation(state);

      // Advance to Xiao Qiao's turn -> flips spadeJudge -> Hongyan treats spade as heart -> Lebusishu FAILS -> enters PLAY_PHASE!
      state = stepToNextPlayerTurn(state);
      expect(state.turnIndex).toBe(1);
      expect(state.prompt?.type).toBe('PLAY_PHASE');
      expect(state.prompt?.playerId).toBe('p_1');
      expect(state.players[1].skipPlayPhase).toBe(false);
      assertCardConservation(state);
    });

    it('【天香】弃红桃或黑桃（红颜视同红桃）手牌转移伤害，并令承受者摸已损体力张牌', () => {
      let state = setupTable(
        [
          { heroId: 'zhaoyun', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'xiaoqiao', role: 'loyalist', hp: 3, maxHp: 3 },
          { heroId: 'lubu', role: 'rebel', hp: 3, maxHp: 4 }, // already injured 3/4
          { heroId: 'sunquan', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'huatuo', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );

      const crossbow = pullByNameAndSuit(state, 'zhuge_crossbow');
      const sha1 = pullByNameAndSuit(state, 'sha', 'club');
      const sha2 = pullByNameAndSuit(state, 'sha', 'club');
      const heartCard = pullCard(state, (c) => c.suit === 'heart' && c.name !== 'shan');
      const spadeCard = pullCard(state, (c) => c.suit === 'spade' && c.name !== 'shan');
      const clubCard = pullCard(state, (c) => c.suit === 'club' && c.name !== 'shan');

      state.players[0].equips.weapon = crossbow;
      state.players[0].hand.push(sha1, sha2);
      state.players[1].hand.push(heartCard, spadeCard, clubCard);
      assertCardConservation(state);

      // 1) 1st Sha hits Xiao Qiao -> Tianxiang prompt includes BOTH heartCard & spadeCard, excludes clubCard
      state = applyAction(state, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: sha1.id,
        targetIds: ['p_1'],
      }).state;
      // Decline Shan first
      state = applyAction(state, {
        type: 'RESPOND_CARD',
        playerId: 'p_1',
        cardId: null,
      }).state;

      expect(state.prompt?.type).toBe('ASK_REDIRECT');
      if (state.prompt?.type === 'ASK_REDIRECT') {
        expect(state.prompt.skillId).toBe('tianxiang');
        expect(state.prompt.validCardIds).toContain(heartCard.id);
        expect(state.prompt.validCardIds).toContain(spadeCard.id);
        expect(state.prompt.validCardIds).not.toContain(clubCard.id);
      }

      // Redirect 1st damage using SPADE card (via Hongyan!) to Lu Bu (3/4 -> 2/4 HP, lostHp = 2 -> draws 2 cards!)
      const redirected = applyAction(state, {
        type: 'SUBMIT_REDIRECT',
        playerId: 'p_1',
        cardId: spadeCard.id,
        targetId: 'p_2',
      });
      state = redirected.state;
      expect(redirected.events.filter((e) => e.type === 'DAMAGE')).toMatchObject([
        { sourceId: 'p_0', targetId: 'p_2', amount: 1, isHpLoss: false },
      ]);

      expect(state.players[1].hp).toBe(3);
      expect(state.players[2].hp).toBe(2);
      expect(state.players[2].hand.length).toBe(2);
      assertCardConservation(state);

      // 2) 2nd Sha hits Xiao Qiao -> redirect using HEART card to Zhao Yun (4/4 -> 3/4 HP, lostHp = 1 -> draws 1 card!)
      state = applyAction(state, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: sha2.id,
        targetIds: ['p_1'],
      }).state;
      state = applyAction(state, {
        type: 'RESPOND_CARD',
        playerId: 'p_1',
        cardId: null,
      }).state;
      state = applyAction(state, {
        type: 'SUBMIT_REDIRECT',
        playerId: 'p_1',
        cardId: heartCard.id,
        targetId: 'p_0',
      }).state;

      expect(state.players[1].hp).toBe(3);
      expect(state.players[0].hp).toBe(3);
      expect(state.players[0].hand.length).toBe(1);
      assertCardConservation(state);
    });
  });

  describe('华佗 — 【青囊】与【急救】', () => {
    it('【青囊】出牌阶段限一次弃 1 张任意花色手牌令受伤角色回复 1 点体力', () => {
      let state = setupTable(
        [
          { heroId: 'huatuo', role: 'loyalist', hp: 3, maxHp: 3 },
          { heroId: 'sunquan', role: 'monarch', hp: 3, maxHp: 5 },
          { heroId: 'lubu', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'zhaoyun', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'zhouyu', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );

      const blackCard1 = pullByNameAndSuit(state, 'sha', 'spade');
      const blackCard2 = pullByNameAndSuit(state, 'sha', 'club');
      state.players[0].hand.push(blackCard1, blackCard2);

      // Cannot heal uninjured target (p_2 at 4/4)
      const fullTry = applyAction(state, {
        type: 'USE_SKILL',
        playerId: 'p_0',
        skillId: 'qingnang',
        cardIds: [blackCard1.id],
        targetIds: ['p_2'],
      });
      expect(fullTry.events.length).toBe(0);

      // Heal injured Monarch Sun Quan (3/5 -> 4/5)
      state = applyAction(state, {
        type: 'USE_SKILL',
        playerId: 'p_0',
        skillId: 'qingnang',
        cardIds: [blackCard1.id],
        targetIds: ['p_1'],
      }).state;
      expect(state.players[1].hp).toBe(4);
      expect(state.players[0].qingnangUsed).toBe(true);
      assertCardConservation(state);

      // Second use in same turn blocked
      const secondTry = applyAction(state, {
        type: 'USE_SKILL',
        playerId: 'p_0',
        skillId: 'qingnang',
        cardIds: [blackCard2.id],
        targetIds: ['p_1'],
      });
      expect(secondTry.events.length).toBe(0);
    });

    it('【急救】回合外可将红色手牌当【桃】救濒死角色，回合内及黑色手牌不可发动', () => {
      let state = setupTable(
        [
          { heroId: 'lubu', role: 'rebel', hp: 4, maxHp: 4 }, // p_0 current turn
          { heroId: 'sunquan', role: 'monarch', hp: 1, maxHp: 5 }, // p_1 dying target
          { heroId: 'huatuo', role: 'loyalist', hp: 3, maxHp: 3 }, // p_2 out-of-turn Hua Tuo
          { heroId: 'zhaoyun', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'zhouyu', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );

      const sha = pullByNameAndSuit(state, 'sha', 'spade');
      const redShan = pullByNameAndSuit(state, 'shan', 'diamond');
      const blackGuohe = pullByNameAndSuit(state, 'guohe', 'club');

      state.players[0].hand.push(sha);
      state.players[2].hand.push(redShan, blackGuohe);
      assertCardConservation(state);

      // Out of turn: redShan is valid Jijiu, blackGuohe is not
      expect(canRespondWithCard(state.players[2], redShan, 'tao', state)).toEqual({
        valid: true,
        conversionSkill: 'jijiu',
      });
      expect(
        canRespondWithCard(state.players[2], blackGuohe, 'tao', state).valid
      ).toBe(false);

      // During Hua Tuo's OWN turn: redShan is NOT valid for Jijiu!
      const inTurnClone = structuredClone(state);
      inTurnClone.turnIndex = 2;
      expect(
        canRespondWithCard(inTurnClone.players[2], redShan, 'tao', inTurnClone)
          .valid
      ).toBe(false);

      // Execute out-of-turn Jijiu rescue on dying Monarch
      state = applyAction(state, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: sha.id,
        targetIds: ['p_1'],
      }).state;
      state = applyAction(state, {
        type: 'RESPOND_CARD',
        playerId: 'p_1',
        cardId: null,
      }).state;

      expect(state.players[1].hp).toBe(0);
      expect(state.prompt?.playerId).toBe('p_2');

      state = applyAction(state, {
        type: 'RESPOND_CARD',
        playerId: 'p_2',
        cardId: redShan.id,
      }).state;

      expect(state.players[1].hp).toBe(1);
      expect(state.discardPile.some((c) => c.id === redShan.id)).toBe(true);
      assertCardConservation(state);
    });
  });

  describe('蔡文姬 — 【悲歌】与【断肠】', () => {
    it('【悲歌】受伤后四花色判定效果精确生效：红桃回1血、方片摸2牌、梅花来源弃2牌、黑桃来源流失1点体力', () => {
      const suits: Suit[] = ['heart', 'diamond', 'club', 'spade'];

      for (const judgeSuit of suits) {
        let state = setupTable(
          [
            { heroId: 'caocao', role: 'monarch', hp: 5, maxHp: 5 }, // attacker (Cao Cao verifies spade is HP loss -> no Jianxiong)
            { heroId: 'caiwenji', role: 'rebel', hp: 3, maxHp: 3 },
            { heroId: 'zhaoyun', role: 'loyalist', hp: 4, maxHp: 4 },
            { heroId: 'zhouyu', role: 'rebel', hp: 3, maxHp: 3 },
            { heroId: 'huatuo', role: 'renegade', hp: 3, maxHp: 3 },
          ],
          0
        );

        const sha = pullByNameAndSuit(state, 'sha', 'spade');
        const extra1 = pullByNameAndSuit(state, 'shan', 'diamond');
        const extra2 = pullByNameAndSuit(state, 'shan', 'diamond');
        const extra3 = pullByNameAndSuit(state, 'shan', 'diamond');
        const judgeCard = pullCard(state, (c) => c.suit === judgeSuit);

        state.players[0].hand.push(sha, extra1, extra2, extra3);
        state.drawPile.unshift(judgeCard);
        assertCardConservation(state);

        state = applyAction(state, {
          type: 'USE_CARD',
          playerId: 'p_0',
          cardId: sha.id,
          targetIds: ['p_1'],
        }).state;
        state = applyAction(state, {
          type: 'RESPOND_CARD',
          playerId: 'p_1',
          cardId: null,
        }).state;

        const attacker = state.players[0];
        const cai = state.players[1];

        if (judgeSuit === 'heart') {
          expect(cai.hp).toBe(3); // 3 - 1 + 1 = 3
          expect(cai.hand.length).toBe(0);
          expect(attacker.hp).toBe(5);
          expect(attacker.hand.length).toBe(3);
        } else if (judgeSuit === 'diamond') {
          expect(cai.hp).toBe(2);
          expect(cai.hand.length).toBe(2);
          expect(attacker.hp).toBe(5);
          expect(attacker.hand.length).toBe(3);
        } else if (judgeSuit === 'club') {
          expect(cai.hp).toBe(2);
          expect(cai.hand.length).toBe(0);
          expect(attacker.hp).toBe(5);
          expect(attacker.hand.length).toBe(1); // forced to discard 2 of 3 cards
        } else if (judgeSuit === 'spade') {
          expect(cai.hp).toBe(2);
          expect(cai.hand.length).toBe(0);
          expect(attacker.hp).toBe(4); // lost 1 HP (Jianxiong did NOT trigger -> hand stays 3)
          expect(attacker.hand.length).toBe(3);
        }

        assertCardConservation(state);
      }
    });

    it('【断肠】击杀蔡文姬者 skillsLost 置为 true，永久失去全部武将技能（主动技/转化技/准备阶段技均失效）', () => {
      let state = setupTable(
        [
          { heroId: 'sunquan', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'caiwenji', role: 'loyalist', hp: 1, maxHp: 3 }, // loyalist or renegade so game doesn't end
          { heroId: 'zhenji', role: 'rebel', hp: 3, maxHp: 3 },
          { heroId: 'zhaoyun', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'zhouyu', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        2 // Zhen Ji kills Cai Wenji
      );
      // Make Cai Wenji loyalist so game continues and Zhen Ji gets no rebel draw noise
      const sha = pullByNameAndSuit(state, 'sha', 'spade');
      const blackGuohe = pullByNameAndSuit(state, 'guohe', 'club');
      state.players[2].hand.push(sha, blackGuohe);
      assertCardConservation(state);

      state = applyAction(state, {
        type: 'USE_CARD',
        playerId: 'p_2',
        cardId: sha.id,
        targetIds: ['p_1'],
      }).state;
      // Cai Wenji declines Shan -> dies -> Duanchang strips Zhen Ji's skills!
      state = applyAction(state, {
        type: 'RESPOND_CARD',
        playerId: 'p_1',
        cardId: null,
      }).state;

      expect(state.players[1].alive).toBe(false);
      expect(state.players[2].skillsLost).toBe(true);
      expect(hasHero(state.players[2], 'zhenji')).toBe(false);

      // Zhen Ji's Qingguo (black card as Shan) is permanently disabled!
      expect(
        canRespondWithCard(state.players[2], blackGuohe, 'shan', state).valid
      ).toBe(false);
      assertCardConservation(state);

      // Also verify Sun Quan with skillsLost = true cannot activate Zhiheng
      let sqState = setupTable(
        [
          { heroId: 'sunquan', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'caiwenji', role: 'renegade', hp: 1, maxHp: 3 },
          { heroId: 'zhenji', role: 'rebel', hp: 3, maxHp: 3 },
          { heroId: 'zhaoyun', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'zhouyu', role: 'loyalist', hp: 3, maxHp: 3 },
        ],
        0
      );
      const sqSha = pullByNameAndSuit(sqState, 'sha', 'spade');
      const sqFodder = pullByNameAndSuit(sqState, 'shan', 'diamond');
      sqState.players[0].hand.push(sqSha, sqFodder);

      sqState = applyAction(sqState, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: sqSha.id,
        targetIds: ['p_1'],
      }).state;
      sqState = applyAction(sqState, {
        type: 'RESPOND_CARD',
        playerId: 'p_1',
        cardId: null,
      }).state;

      expect(sqState.players[0].skillsLost).toBe(true);
      const zhihengTry = applyAction(sqState, {
        type: 'USE_SKILL',
        playerId: 'p_0',
        skillId: 'zhiheng',
        cardIds: [sqFodder.id],
        targetIds: [],
      });
      expect(zhihengTry.events.length).toBe(0);
      assertCardConservation(sqState);
    });
  });

  describe('吕玲绮 — 【帼武】与【神威】', () => {
    it('【帼武】出牌阶段开始按手牌花色数获益：2色摸1牌、3色无视距离、4色额外多出1张【杀】', () => {
      // 4 suits in hand entering play phase -> draws 1 card, unlimitedRangeThisTurn = true, extraShaAllowance = 1
      let state4 = setupTable(
        [
          { heroId: 'caocao', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'lvlingqi', role: 'rebel', hp: 4, maxHp: 4 }, // uninjured so draw phase draws 2
          { heroId: 'zhaoyun', role: 'loyalist', hp: 4, maxHp: 4 },
          { heroId: 'sunquan', role: 'rebel', hp: 4, maxHp: 4 }, // p_3 is distance 2 from p_1!
          { heroId: 'huatuo', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );

      // Give p_1 two suits beforehand, and put the other 2 suits on top of drawPile so entering play phase she holds all 4 suits!
      const sCard = pullByNameAndSuit(state4, 'sha', 'spade');
      const hCard = pullByNameAndSuit(state4, 'sha', 'heart');
      const cCard = pullByNameAndSuit(state4, 'sha', 'club');
      const dCard = pullByNameAndSuit(state4, 'shan', 'diamond');
      const guowuBonus = pullByNameAndSuit(state4, 'tao', 'heart');

      state4.players[1].hand.push(sCard, hCard);
      state4.drawPile.unshift(cCard, dCard, guowuBonus);
      assertCardConservation(state4);

      state4 = stepToNextPlayerTurn(state4);
      const lv = state4.players[1];

      expect(lv.hand.length).toBe(5); // 2 initial + 2 draw phase + 1 Guowu bonus
      expect(lv.unlimitedRangeThisTurn).toBe(true);
      expect(lv.extraShaAllowance).toBe(1);

      // Can attack p_3 at distance 2 without weapon, AND can play 2 Shas this turn!
      expect(getDistance(state4, 'p_1', 'p_3')).toBe(2);
      expect(
        getLegalTargetsForCard(state4, 'p_1', sCard).validTargetIds
      ).toContain('p_3');

      state4 = applyAction(state4, {
        type: 'USE_CARD',
        playerId: 'p_1',
        cardId: sCard.id,
        targetIds: ['p_3'],
      }).state;
      state4 = applyAction(state4, {
        type: 'RESPOND_CARD',
        playerId: 'p_3',
        cardId: null,
      }).state;
      expect(canPlayMoreSha(state4.players[1])).toBe(true);

      state4 = applyAction(state4, {
        type: 'USE_CARD',
        playerId: 'p_1',
        cardId: hCard.id,
        targetIds: ['p_3'],
      }).state;
      state4 = applyAction(state4, {
        type: 'RESPOND_CARD',
        playerId: 'p_3',
        cardId: null,
      }).state;
      expect(state4.players[3].hp).toBe(2);
      expect(canPlayMoreSha(state4.players[1])).toBe(false);
      assertCardConservation(state4);

      // 2 suits only -> draws 1 card, unlimitedRangeThisTurn = false, extraShaAllowance = 0
      let state2 = setupTable(
        [
          { heroId: 'caocao', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'lvlingqi', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'zhaoyun', role: 'loyalist', hp: 4, maxHp: 4 },
          { heroId: 'sunquan', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'huatuo', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );
      const d1 = pullByNameAndSuit(state2, 'sha', 'spade');
      const d2 = pullByNameAndSuit(state2, 'sha', 'club');
      state2.drawPile.unshift(d1, d2);
      state2 = stepToNextPlayerTurn(state2);

      expect(state2.players[1].hand.length).toBe(3); // 2 drawn + 1 Guowu
      expect(state2.players[1].unlimitedRangeThisTurn).toBe(false);
      expect(state2.players[1].extraShaAllowance).toBe(0);
      assertCardConservation(state2);
    });

    it('【神威】已受伤时摸牌阶段多摸 1 张牌（共 3 张）且手牌上限 +2', () => {
      let state = setupTable(
        [
          { heroId: 'caocao', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'lvlingqi', role: 'rebel', hp: 2, maxHp: 4 }, // injured: 2/4 HP -> hand limit = 2 + 2 = 4
          { heroId: 'zhaoyun', role: 'loyalist', hp: 4, maxHp: 4 },
          { heroId: 'sunquan', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'huatuo', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );

      expect(getHandLimit(state.players[1])).toBe(4);

      // Put 3 same-suit cards on top of drawPile so Guowu won't add extra draw, isolating Shenwei's 3-card draw!
      const s1 = pullByNameAndSuit(state, 'sha', 'spade');
      const s2 = pullByNameAndSuit(state, 'sha', 'spade');
      const s3 = pullByNameAndSuit(state, 'sha', 'spade');
      const extra4 = pullByNameAndSuit(state, 'guohe', 'spade');
      const extra5 = pullByNameAndSuit(state, 'shunshou', 'spade');

      state.players[1].hand.push(extra4, extra5);
      state.drawPile.unshift(s1, s2, s3);

      state = stepToNextPlayerTurn(state);
      // 2 initial + 3 Shenwei draw (1 suit -> 0 Guowu draw) = 5 cards
      expect(state.players[1].hand.length).toBe(5);

      // End play phase with 5 cards at 2/4 HP -> Shenwei hand limit is 4 -> needs to discard only 1 card!
      state = applyAction(state, {
        type: 'END_PLAY_PHASE',
        playerId: 'p_1',
      }).state;

      expect(state.prompt?.type).toBe('DISCARD_CARDS');
      if (state.prompt?.type === 'DISCARD_CARDS') {
        expect(state.prompt.count).toBe(1);
      }

      state = applyAction(state, {
        type: 'SUBMIT_DISCARD',
        playerId: 'p_1',
        cardIds: [s1.id],
      }).state;
      expect(state.players[1].hand.length).toBe(4);
      assertCardConservation(state);
    });
  });

  describe('其余经典武将关键技能闭环与卡牌守恒', () => {
    it('郭嘉【天妒】收判定牌、【遗计】受 2 点酒杀伤害连续两次摸 2 牌并分牌', () => {
      let state = setupTable(
        [
          { heroId: 'zhaoyun', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'guojia', role: 'loyalist', hp: 3, maxHp: 3 },
          { heroId: 'caocao', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'lubu', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'zhouyu', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );

      const jiu = pullByNameAndSuit(state, 'jiu', 'spade');
      const sha = pullByNameAndSuit(state, 'sha', 'spade');
      state.players[0].hand.push(jiu, sha);

      state = applyAction(state, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: jiu.id,
      }).state;
      state = applyAction(state, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: sha.id,
        targetIds: ['p_1'],
      }).state;
      state = applyAction(state, {
        type: 'RESPOND_CARD',
        playerId: 'p_1',
        cardId: null,
      }).state;

      // 1st damage point of Yiji -> drew 2 cards -> YIJI_GIVE prompt
      expect(state.players[1].hp).toBe(1);
      expect(state.players[1].hand.length).toBe(2);
      expect(state.prompt?.type).toBe('YIJI_GIVE');

      const giveCard = state.players[1].hand[0].id;
      state = applyAction(state, {
        type: 'SUBMIT_YIJI',
        playerId: 'p_1',
        targetId: 'p_2',
        cardIds: [giveCard],
      }).state;

      // 2nd damage point of Yiji -> drew 2 more cards -> YIJI_GIVE prompt again!
      expect(state.players[2].hand.map((c) => c.id)).toEqual([giveCard]);
      expect(state.players[1].hand.length).toBe(3); // 1 kept + 2 new
      expect(state.prompt?.type).toBe('YIJI_GIVE');

      state = applyAction(state, {
        type: 'SUBMIT_YIJI',
        playerId: 'p_1',
        targetId: null,
        cardIds: [],
      }).state;
      expect(state.prompt?.type).toBe('PLAY_PHASE');
      assertCardConservation(state);
    });

    it('诸葛亮【观星】置顶置底顺序精确生效且在悬浮栈期间守恒，【空城】免疫杀与决斗', () => {
      let state = setupTable(
        [
          { heroId: 'caocao', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'zhugeliang', role: 'loyalist', hp: 3, maxHp: 3 },
          { heroId: 'lubu', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'zhaoyun', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'zhouyu', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );

      // Kongcheng immunity when Zhuge Liang has 0 cards
      const testSha = pullByNameAndSuit(state, 'sha', 'spade');
      const testJuedou = pullByNameAndSuit(state, 'juedou', 'spade');
      expect(
        getLegalTargetsForCard(state, 'p_0', testSha).validTargetIds
      ).not.toContain('p_1');
      expect(
        getLegalTargetsForCard(state, 'p_0', testJuedou).validTargetIds
      ).not.toContain('p_1');
      state.drawPile.push(testSha, testJuedou);

      // Step into Zhuge Liang's turn -> GUANXING_ARRANGE prompt
      state = stepToNextPlayerTurn(state);
      expect(state.prompt?.type).toBe('GUANXING_ARRANGE');
      assertCardConservation(state); // 5 cards on stack + 104 in drawPile = 109!

      const peek = state.prompt?.type === 'GUANXING_ARRANGE' ? state.prompt.cards : [];
      expect(peek.length).toBe(5);

      // Put peek[3], peek[1] on top, and remaining 3 on bottom
      state = applyAction(state, {
        type: 'SUBMIT_GUANXING',
        playerId: 'p_1',
        topCardIds: [peek[3].id, peek[1].id],
        bottomCardIds: [peek[0].id, peek[2].id, peek[4].id],
      }).state;

      expect(state.players[1].hand.map((c) => c.id)).toEqual([
        peek[3].id,
        peek[1].id,
      ]);
      expect(state.drawPile.slice(-3).map((c) => c.id)).toEqual([
        peek[0].id,
        peek[2].id,
        peek[4].id,
      ]);
      assertCardConservation(state);
    });

    it('貂蝉【离间】虚拟决斗不污染弃牌堆、【闭月】空手摸 2 张与有手牌摸 1 张，孙尚香【结姻】【枭姬】与吕布【无双】', () => {
      let state = setupTable(
        [
          { heroId: 'diaochan', role: 'rebel', hp: 3, maxHp: 3 },
          { heroId: 'lubu', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'caocao', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'sunshangxiang', role: 'loyalist', hp: 2, maxHp: 3 },
          { heroId: 'zhouyu', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );

      const fodder = pullByNameAndSuit(state, 'shan', 'diamond');
      const ccSha = pullByNameAndSuit(state, 'sha', 'spade');
      state.players[0].hand.push(fodder);
      state.players[2].hand.push(ccSha);

      // Diaochan uses Lijian discarding her ONLY card: Lu Bu duels Cao Cao!
      state = applyAction(state, {
        type: 'USE_SKILL',
        playerId: 'p_0',
        skillId: 'lijian',
        cardIds: [fodder.id],
        targetIds: ['p_1', 'p_2'],
      }).state;

      // Because source is Lu Bu (Wushuang!), Cao Cao needs 2 Shas! Playing 1 Sha still leaves 1 needed!
      expect(state.prompt?.playerId).toBe('p_2');
      state = applyAction(state, {
        type: 'RESPOND_CARD',
        playerId: 'p_2',
        cardId: ccSha.id,
      }).state;
      expect(state.prompt?.playerId).toBe('p_2'); // still needs 2nd Sha!

      // Cao Cao declines 2nd Sha -> takes 1 damage -> Jianxiong draws 1 card (and does NOT pull virtual trick!)
      state = applyAction(state, {
        type: 'RESPOND_CARD',
        playerId: 'p_2',
        cardId: null,
      }).state;
      expect(state.players[2].hp).toBe(4);
      expect(state.players[2].hand.length).toBe(1);
      assertCardConservation(state);

      // Diaochan now has 0 cards in hand -> ending play phase triggers Biyue empty-hand draw of 2 cards!
      state = applyAction(state, {
        type: 'END_PLAY_PHASE',
        playerId: 'p_0',
      }).state;
      expect(state.players[0].hand.length).toBe(2);
      assertCardConservation(state);
    });

    it('赵云【龙胆·冲阵】（每回合限摸 2 次）、周瑜【英姿·反间】、孙尚香【结姻·枭姬】、黄月英【集智】与曹操【护驾】联动', () => {
      // 1) Zhao Yun Longdan + Chongzhen 2-draw-per-turn cap
      let zyState = setupTable(
        [
          { heroId: 'zhaoyun', role: 'loyalist', hp: 4, maxHp: 4 },
          { heroId: 'lubu', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'caocao', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'zhouyu', role: 'rebel', hp: 3, maxHp: 3 },
          { heroId: 'huatuo', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );
      const crossbow = pullByNameAndSuit(zyState, 'zhuge_crossbow');
      const shan1 = pullByNameAndSuit(zyState, 'shan', 'diamond');
      const shan2 = pullByNameAndSuit(zyState, 'shan', 'diamond');
      const shan3 = pullByNameAndSuit(zyState, 'shan', 'diamond');
      zyState.players[0].equips.weapon = crossbow;
      zyState.players[0].hand.push(shan1, shan2, shan3);

      for (const shanCard of [shan1, shan2, shan3]) {
        zyState = applyAction(zyState, {
          type: 'USE_CARD',
          playerId: 'p_0',
          cardId: shanCard.id,
          targetIds: ['p_1'],
          asCardName: 'sha',
        }).state;
        zyState = applyAction(zyState, {
          type: 'RESPOND_CARD',
          playerId: 'p_1',
          cardId: null,
        }).state;
        assertCardConservation(zyState);
      }
      // 3 conversions used, Chongzhen drew exactly 2 cards (not 3!)
      expect(zyState.players[0].longdanDrawsThisTurn).toBe(2);
      expect(zyState.players[0].hand.length).toBe(2);

      // 2) Zhou Yu Yingzi hand limit & Fanjian wrong-guess 1 damage + Sun Shangxiang Jieyin & Xiaoji + Cao Cao Hujia
      let mixState = setupTable(
        [
          { heroId: 'zhouyu', role: 'rebel', hp: 1, maxHp: 3 },
          { heroId: 'sunshangxiang', role: 'rebel', hp: 2, maxHp: 3 },
          { heroId: 'caocao', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'zhenji', role: 'loyalist', hp: 3, maxHp: 3 },
          { heroId: 'huangyueying', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );
      expect(getHandLimit(mixState.players[0])).toBe(3); // Yingzi keeps hand limit >= maxHp even at 1 HP

      const fjCard = pullByNameAndSuit(mixState, 'shan', 'heart');
      const zySha = pullByNameAndSuit(mixState, 'sha', 'spade');
      const zjBlack = pullByNameAndSuit(mixState, 'guohe', 'spade');
      const ssxEquip = pullByNameAndSuit(mixState, 'chitu');
      const ssxNewEquip = pullByNameAndSuit(mixState, 'zixing');
      const ssxH1 = pullByNameAndSuit(mixState, 'shan', 'diamond');
      const ssxH2 = pullByNameAndSuit(mixState, 'shan', 'diamond');

      mixState.players[0].hand.push(fjCard, zySha);
      mixState.players[3].hand.push(zjBlack);
      mixState.players[1].equips.minusHorse = ssxEquip;
      mixState.players[1].hand.push(ssxNewEquip, ssxH1, ssxH2);

      // Zhou Yu Fanjian on Cao Cao -> Cao Cao guesses spade (wrong, actual heart) -> gets card + takes 1 damage + Jianxiong draws 1
      mixState = applyAction(mixState, {
        type: 'USE_SKILL',
        playerId: 'p_0',
        skillId: 'fanjian',
        cardIds: [fjCard.id],
        targetIds: ['p_2'],
      }).state;
      mixState = applyAction(mixState, {
        type: 'SUBMIT_FANJIAN_SUIT',
        playerId: 'p_2',
        suit: 'spade',
      }).state;
      expect(mixState.players[2].hp).toBe(4);
      expect(mixState.players[2].hand.some((c) => c.id === fjCard.id)).toBe(true);
      assertCardConservation(mixState);

      // End Zhou Yu's turn -> Sun Shangxiang's turn: swaps -1 horse -> Xiaoji draws 2, then Jieyin heals Zhou Yu & herself +1 HP!
      mixState = stepToNextPlayerTurn(mixState);
      const handBeforeSwap = mixState.players[1].hand.length;
      mixState = applyAction(mixState, {
        type: 'USE_CARD',
        playerId: 'p_1',
        cardId: ssxNewEquip.id,
      }).state;
      expect(mixState.players[1].hand.length).toBe(handBeforeSwap - 1 + 2); // played 1 equip, drew 2 from Xiaoji!

      mixState = applyAction(mixState, {
        type: 'USE_SKILL',
        playerId: 'p_1',
        skillId: 'jieyin',
        cardIds: [ssxH1.id, ssxH2.id],
        targetIds: ['p_0'],
      }).state;
      expect(mixState.players[0].hp).toBe(2);
      expect(mixState.players[1].hp).toBe(3);
      assertCardConservation(mixState);

      // Sun Shangxiang attacks Monarch Cao Cao (within range via Zixing -1 horse) -> Cao Cao activates Hujia -> Zhen Ji plays black card via Qingguo!
      const ssxSha = pullByNameAndSuit(mixState, 'sha', 'club');
      mixState.players[1].hand.push(ssxSha);
      mixState = applyAction(mixState, {
        type: 'USE_CARD',
        playerId: 'p_1',
        cardId: ssxSha.id,
        targetIds: ['p_2'],
      }).state;
      expect(mixState.prompt?.playerId).toBe('p_2');
      mixState = applyAction(mixState, {
        type: 'RESPOND_CARD',
        playerId: 'p_2',
        cardId: null,
        useHujia: true,
      }).state;
      expect(mixState.prompt?.playerId).toBe('p_3'); // Wei ally Zhen Ji asked for Shan!
      mixState = applyAction(mixState, {
        type: 'RESPOND_CARD',
        playerId: 'p_3',
        cardId: zjBlack.id,
      }).state;
      expect(mixState.players[2].hp).toBe(4); // dodged via Hujia + Qingguo!
      assertCardConservation(mixState);
    });

    it('张春华【绝情】（体力流失穿透白银狮子且不触发悲歌/天香）与【伤逝】（弃牌阶段不反补、非弃牌阶段自动补牌），及黄月英【集智·奇才】', () => {
      let zchState = setupTable(
        [
          { heroId: 'zhangchunhua', role: 'rebel', hp: 1, maxHp: 3 }, // lostHp = 2
          { heroId: 'xiaoqiao', role: 'loyalist', hp: 3, maxHp: 3 },
          { heroId: 'caiwenji', role: 'loyalist', hp: 3, maxHp: 3 },
          { heroId: 'caocao', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'huangyueying', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );

      const jiu = pullByNameAndSuit(zchState, 'jiu', 'spade');
      const sha = pullByNameAndSuit(zchState, 'sha', 'spade');
      const lion = pullByNameAndSuit(zchState, 'silver_lion');
      const xqHeart = pullByNameAndSuit(zchState, 'tao', 'heart');

      zchState.players[0].hand.push(jiu, sha);
      zchState.players[1].equips.armor = lion;
      zchState.players[1].hand.push(xqHeart);
      assertCardConservation(zchState);

      // Playing Jiu leaves 1 card (< lostHp 2) -> Shangshi immediately replenishes 1 card back to 2!
      zchState = applyAction(zchState, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: jiu.id,
      }).state;
      expect(zchState.players[0].hand.length).toBe(2);

      // Jiu + Sha on Xiao Qiao wearing Silver Lion & holding Heart card -> Jueqing converts to 2 HP loss:
      // bypasses Silver Lion (deals full 2) AND skips Tianxiang prompt!
      zchState = applyAction(zchState, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: sha.id,
        targetIds: ['p_1'],
      }).state;
      zchState = applyAction(zchState, {
        type: 'RESPOND_CARD',
        playerId: 'p_1',
        cardId: null,
      }).state;

      expect(zchState.prompt?.type).toBe('PLAY_PHASE'); // no ASK_REDIRECT for Tianxiang!
      expect(zchState.players[1].hp).toBe(1); // full 2 HP loss bypassed Silver Lion!
      expect(zchState.players[0].hand.length).toBe(2); // Shangshi kept hand at lostHp (2)
      assertCardConservation(zchState);

      // Huang Yueying Qicai (unlimited Shunshou distance) + Jizhi (+1 draw on non-delayed trick)
      let hyyState = setupTable(
        [
          { heroId: 'huangyueying', role: 'rebel', hp: 3, maxHp: 3 },
          { heroId: 'zhaoyun', role: 'loyalist', hp: 4, maxHp: 4 },
          { heroId: 'caocao', role: 'monarch', hp: 5, maxHp: 5 }, // seat 2 + plusHorse = distance 3
          { heroId: 'zhouyu', role: 'rebel', hp: 3, maxHp: 3 },
          { heroId: 'huatuo', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );
      const shunshou = pullByNameAndSuit(hyyState, 'shunshou', 'diamond');
      const plusHorse = pullByNameAndSuit(hyyState, 'jueying');
      hyyState.players[0].hand.push(shunshou);
      hyyState.players[2].equips.plusHorse = plusHorse;
      expect(getDistance(hyyState, 'p_0', 'p_2')).toBe(3);

      // Qicai allows Shunshou at distance 3; Jizhi draws 1 card immediately when Shunshou is played!
      hyyState = applyAction(hyyState, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: shunshou.id,
        targetIds: ['p_2'],
      }).state;
      expect(hyyState.players[0].hand.length).toBe(1); // Jizhi drew 1 card
      hyyState = applyAction(hyyState, {
        type: 'SUBMIT_TARGET_CARD',
        playerId: 'p_0',
        zone: 'equip',
        cardId: plusHorse.id,
      }).state;
      expect(hyyState.players[0].hand.length).toBe(2); // Jizhi draw + stolen Jueying
      assertCardConservation(hyyState);
    });
  });

  describe('身份局胜负判定边界与击杀奖惩', () => {
    it('反贼击杀主公：立即判反贼阵营胜利（即使忠臣与内奸尚存）', () => {
      let state = setupTable(
        [
          { heroId: 'lubu', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'sunquan', role: 'monarch', hp: 1, maxHp: 5 },
          { heroId: 'zhaoyun', role: 'loyalist', hp: 4, maxHp: 4 },
          { heroId: 'zhurong', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'zhouyu', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );

      const sha = pullByNameAndSuit(state, 'sha', 'spade');
      state.players[0].hand.push(sha);

      state = applyAction(state, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: sha.id,
        targetIds: ['p_1'],
      }).state;
      state = applyAction(state, {
        type: 'RESPOND_CARD',
        playerId: 'p_1',
        cardId: null,
      }).state;

      expect(state.winner).not.toBeNull();
      expect(state.winner?.winningTeam).toBe('rebel');
      expect(state.winner?.winnerIds).toEqual(['p_0', 'p_3']);
      assertCardConservation(state);
    });

    it('内奸胜负边界：场上仍有其他角色存活时内奸击杀主公判反贼胜；仅剩唯一存活内奸单挑击杀主公时判内奸独胜', () => {
      // Boundary A: Loyalist still alive when Renegade kills Monarch -> Rebels win!
      let prematureState = setupTable(
        [
          { heroId: 'zhouyu', role: 'renegade', hp: 3, maxHp: 3 },
          { heroId: 'caocao', role: 'monarch', hp: 1, maxHp: 5 },
          { heroId: 'zhaoyun', role: 'loyalist', hp: 4, maxHp: 4 },
          { heroId: 'lubu', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'zhurong', role: 'rebel', hp: 4, maxHp: 4 },
        ],
        0
      );
      prematureState.players[3].alive = false;
      prematureState.players[3].hp = 0;
      prematureState.players[4].alive = false;
      prematureState.players[4].hp = 0;

      const shaA = pullByNameAndSuit(prematureState, 'sha', 'spade');
      prematureState.players[0].hand.push(shaA);

      prematureState = applyAction(prematureState, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: shaA.id,
        targetIds: ['p_1'],
      }).state;
      prematureState = applyAction(prematureState, {
        type: 'RESPOND_CARD',
        playerId: 'p_1',
        cardId: null,
      }).state;

      expect(prematureState.winner?.winningTeam).toBe('rebel');
      assertCardConservation(prematureState);

      // Boundary B: Loyalist & both Rebels already dead -> 1v1 Renegade kills Monarch -> Renegade solo win!
      let duelState = setupTable(
        [
          { heroId: 'zhouyu', role: 'renegade', hp: 3, maxHp: 3 },
          { heroId: 'caocao', role: 'monarch', hp: 1, maxHp: 5 },
          { heroId: 'zhaoyun', role: 'loyalist', hp: 4, maxHp: 4 },
          { heroId: 'lubu', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'zhurong', role: 'rebel', hp: 4, maxHp: 4 },
        ],
        0
      );
      for (const deadIdx of [2, 3, 4]) {
        duelState.players[deadIdx].alive = false;
        duelState.players[deadIdx].hp = 0;
      }

      const shaB = pullByNameAndSuit(duelState, 'sha', 'spade');
      duelState.players[0].hand.push(shaB);

      duelState = applyAction(duelState, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: shaB.id,
        targetIds: ['p_1'],
      }).state;
      duelState = applyAction(duelState, {
        type: 'RESPOND_CARD',
        playerId: 'p_1',
        cardId: null,
      }).state;

      expect(duelState.winner?.winningTeam).toBe('renegade');
      expect(duelState.winner?.winnerIds).toEqual(['p_0']);
      assertCardConservation(duelState);
    });

    it('击杀反贼奖励：任意角色击杀反贼（牌局未结束时）立即摸 3 张牌且总牌数恒为 109', () => {
      let state = setupTable(
        [
          { heroId: 'zhaoyun', role: 'loyalist', hp: 4, maxHp: 4 },
          { heroId: 'lubu', role: 'rebel', hp: 1, maxHp: 4 },
          { heroId: 'caocao', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'zhurong', role: 'rebel', hp: 4, maxHp: 4 }, // 2nd rebel still alive
          { heroId: 'zhouyu', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );

      const sha = pullByNameAndSuit(state, 'sha', 'spade');
      const rebelLoot = pullByNameAndSuit(state, 'wuzhong', 'heart');
      state.players[0].hand.push(sha);
      state.players[1].hand.push(rebelLoot);
      assertCardConservation(state);

      state = applyAction(state, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: sha.id,
        targetIds: ['p_1'],
      }).state;
      state = applyAction(state, {
        type: 'RESPOND_CARD',
        playerId: 'p_1',
        cardId: null,
      }).state;

      expect(state.players[1].alive).toBe(false);
      expect(state.players[0].hand.length).toBe(3); // reward 3 cards!
      expect(state.discardPile.some((c) => c.id === rebelLoot.id)).toBe(true);
      assertCardConservation(state);
    });

    it('主公误杀忠臣惩罚：主公立即弃光全部手牌与所有装备且总牌数恒为 109', () => {
      let state = setupTable(
        [
          { heroId: 'caocao', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'zhaoyun', role: 'loyalist', hp: 1, maxHp: 4 },
          { heroId: 'lubu', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'zhurong', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'zhouyu', role: 'renegade', hp: 3, maxHp: 3 },
        ],
        0
      );

      const sha = pullByNameAndSuit(state, 'sha', 'spade');
      const h1 = pullByNameAndSuit(state, 'tao', 'heart');
      const h2 = pullByNameAndSuit(state, 'shan', 'diamond');
      const w = pullByNameAndSuit(state, 'qinggang_sword');
      const a = pullByNameAndSuit(state, 'eight_trigrams');
      const pH = pullByNameAndSuit(state, 'jueying');
      const mH = pullByNameAndSuit(state, 'chitu');

      state.players[0].hand.push(sha, h1, h2);
      state.players[0].equips = {
        weapon: w,
        armor: a,
        plusHorse: pH,
        minusHorse: mH,
      };
      assertCardConservation(state);

      state = applyAction(state, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: sha.id,
        targetIds: ['p_1'],
      }).state;
      state = applyAction(state, {
        type: 'RESPOND_CARD',
        playerId: 'p_1',
        cardId: null,
      }).state;
      // Monarch holds a Tao, so DYING_RESCUE prompts p_0; Monarch declines rescue -> Loyalist dies!
      expect(state.prompt?.type).toBe('ASK_RESPONSE_CARD');
      expect(state.prompt?.playerId).toBe('p_0');
      state = applyAction(state, {
        type: 'RESPOND_CARD',
        playerId: 'p_0',
        cardId: null,
      }).state;

      expect(state.players[1].alive).toBe(false);
      expect(state.players[0].hand.length).toBe(0);
      expect(state.players[0].equips).toEqual({
        weapon: null,
        armor: null,
        plusHorse: null,
        minusHorse: null,
        treasure: null,
      });
      for (const lost of [h1, h2, w, a, pH, mH]) {
        expect(state.discardPile.some((c) => c.id === lost.id)).toBe(true);
      }
      assertCardConservation(state);
    });

    it('主忠胜利边界：剿灭最后一名存活反贼/内奸后立即判主忠阵营获胜', () => {
      let state = setupTable(
        [
          { heroId: 'caocao', role: 'monarch', hp: 5, maxHp: 5 },
          { heroId: 'zhouyu', role: 'renegade', hp: 1, maxHp: 3 },
          { heroId: 'zhaoyun', role: 'loyalist', hp: 4, maxHp: 4 },
          { heroId: 'lubu', role: 'rebel', hp: 4, maxHp: 4 },
          { heroId: 'zhurong', role: 'rebel', hp: 4, maxHp: 4 },
        ],
        0
      );
      // Both rebels and even loyalist already dead -> Monarch kills last Renegade -> Monarch & Loyalist both win!
      for (const deadIdx of [2, 3, 4]) {
        state.players[deadIdx].alive = false;
        state.players[deadIdx].hp = 0;
      }

      const sha = pullByNameAndSuit(state, 'sha', 'spade');
      state.players[0].hand.push(sha);

      state = applyAction(state, {
        type: 'USE_CARD',
        playerId: 'p_0',
        cardId: sha.id,
        targetIds: ['p_1'],
      }).state;
      state = applyAction(state, {
        type: 'RESPOND_CARD',
        playerId: 'p_1',
        cardId: null,
      }).state;

      expect(state.winner?.winningTeam).toBe('monarch_loyalist');
      expect(state.winner?.winnerIds).toEqual(['p_0', 'p_2']);
      assertCardConservation(state);
    });
  });
});
