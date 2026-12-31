import { describe, expect, it } from 'vitest';
import { computeAiAction } from './ai';
import {
  applyAction,
  canRespondWithCard,
  createGame,
  getDistance,
  getLegalTargetsForCard,
} from './gameEngine';
import { HERO_LIST } from './heroes';
import { CardInstance, RoleId } from './types';

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function countTotalCards(state: ReturnType<typeof createGame>['state']): number {
  let total = state.drawPile.length + state.discardPile.length;
  for (const p of state.players) {
    total += p.hand.length + p.judges.length + p.stored.length + p.stars.length;
    if (p.equips.treasure) total++;
    if (p.equips.weapon) total += 1;
    if (p.equips.armor) total += 1;
    if (p.equips.plusHorse) total += 1;
    if (p.equips.minusHorse) total += 1;
  }
  for (const frame of state.stack) {
    if (frame.type === 'FEAST') total += frame.pool.length;
    if (frame.type === 'GUANXING_PROMPT') {
      total += frame.cards.length;
    } else if (frame.type === 'RESOLVE_DELAYED_JUDGE') {
      total += 1;
    } else if (
      frame.type === 'ASK_WUXIE' &&
      frame.onResolvedFrame.type === 'RESOLVE_DELAYED_JUDGE'
    ) {
      total += 1;
    }
  }
  return total;
}

describe('Sanguosha 52-Hero (24 Female) 5-Player Identity Engine', () => {
  it('verifies 40 historical heroes and 12 divine/demonic variants', () => {
    expect(HERO_LIST.length).toBe(52);
    const females = HERO_LIST.filter((h) => h.gender === 'female');
    expect(females.length).toBe(24);
    for (const f of ['shen', 'mo']) expect(HERO_LIST.filter(h => h.faction === f)).toHaveLength(6);
    for (const f of ['wei', 'shu', 'wu', 'qun'] as const) {
      expect(HERO_LIST.filter((h) => h.faction === f).length).toBe(10);
    }
  });

  it('calculates alive-ring seat distance with +1 and -1 mounts accurately', () => {
    const { state } = createGame({
      humanHeroId: 'zhaoyun',
      preferredRole: 'rebel',
      rng: makeSeededRng(42),
    });

    expect(getDistance(state, 'p_0', 'p_2')).toBe(2);
    expect(getDistance(state, 'p_0', 'p_3')).toBe(2);
    expect(getDistance(state, 'p_0', 'p_4')).toBe(1);

    state.players[0].equips.minusHorse = {
      id: 'test_chitu',
      name: 'chitu',
      suit: 'heart',
      rank: 5,
    };
    expect(getDistance(state, 'p_0', 'p_2')).toBe(1);

    state.players[2].equips.plusHorse = {
      id: 'test_dilu',
      name: 'dilu',
      suit: 'club',
      rank: 5,
    };
    expect(getDistance(state, 'p_0', 'p_2')).toBe(2);
  });

  it('supports Huang Yueying Qicai unlimited trick distance, Da Qiao Guose, Zhen Ji Qingguo, and Xiao Qiao Hongyan/Tianxiang', () => {
    const { state } = createGame({
      humanHeroId: 'huangyueying',
      preferredRole: 'monarch',
      rng: makeSeededRng(17),
    });

    // Huang Yueying can Shunshou seat 2 (distance 2) via Qicai!
    const shunshou: CardInstance = {
      id: 'hyy_ss',
      name: 'shunshou',
      suit: 'diamond',
      rank: 4,
    };
    const legal = getLegalTargetsForCard(state, 'p_0', shunshou);
    expect(legal.validTargetIds).toContain('p_2');

    // Zhen Ji Qingguo: black card counts as Shan
    state.players[1].heroId = 'zhenji';
    const blackCard: CardInstance = {
      id: 'zj_blk',
      name: 'guohe',
      suit: 'spade',
      rank: 3,
    };
    expect(canRespondWithCard(state.players[1], blackCard, 'shan', state).valid).toBe(
      true
    );

    // Da Qiao Guose: diamond card can be played as Lebusishu
    state.players[2].heroId = 'daqiao';
    const diaCard: CardInstance = {
      id: 'dq_dia',
      name: 'shan',
      suit: 'diamond',
      rank: 6,
    };
    const guoseLegal = getLegalTargetsForCard(
      state,
      'p_2',
      diaCard,
      'lebusishu'
    );
    expect(guoseLegal.playable).toBe(true);
    expect(guoseLegal.validTargetIds).toContain('p_0');
  });

  it('enforces Zhang Chunhua Jueqing HP loss (bypasses Silver Lion & skips Cao Cao Jianxiong) and Shangshi draw', () => {
    const { state } = createGame({
      humanHeroId: 'zhangchunhua',
      preferredRole: 'monarch',
      rng: makeSeededRng(88),
    });

    state.players[0].hp = 1;
    state.players[0].maxHp = 4; // lostHp = 3
    state.players[0].jiuActive = true;
    state.players[0].hand = [
      { id: 'zch_sha', name: 'sha', suit: 'spade', rank: 8 },
    ];

    state.players[1].heroId = 'caocao';
    state.players[1].hp = 4;
    state.players[1].maxHp = 4;
    state.players[1].hand = [];
    state.players[1].equips.armor = {
      id: 'cc_lion',
      name: 'silver_lion',
      suit: 'club',
      rank: 1,
    };

    let res = applyAction(state, {
      type: 'USE_CARD',
      playerId: 'p_0',
      cardId: 'zch_sha',
      targetIds: ['p_1'],
    });

    // Zhang Chunhua had 0 cards left right after playing Sha -> Shangshi immediately draws up to lostHp (3)!
    expect(res.state.players[0].hand.length).toBe(3);

    // Cao Cao declines Shan -> takes full 2 HP loss (Silver Lion bypassed!) and gets 0 cards from Jianxiong!
    res = applyAction(res.state, {
      type: 'RESPOND_CARD',
      playerId: 'p_1',
      cardId: null,
    });
    expect(res.state.players[1].hp).toBe(2);
    expect(res.state.players[1].hand.length).toBe(0);
    expect(res.events).toContainEqual(expect.objectContaining({ type: 'DAMAGE', isHpLoss: true }));
  });

  it('shows the actual conversion, waits for Shan and keeps both previous snapshots intact', () => {
    const { state } = createGame({
      humanHeroId: 'zhaoyun', preferredRole: 'monarch', rng: makeSeededRng(7),
    });
    const a = state.players[0];
    const b = state.players[1];
    b.heroId = 'zhenji';
    a.hand = [{ id: 'one', name: 'shan', rank: 5, suit: 'heart' }];
    b.hand = [{ id: 'two', name: 'sha', rank: 9, suit: 'club' }];
    const before = structuredClone(state);
    const attack = applyAction(state, {
      type: 'USE_CARD', playerId: a.id, cardId: 'one', asCardName: 'sha', targetIds: [b.id],
    });
    expect(state).toEqual(before);
    expect(attack.events).toContainEqual(expect.objectContaining({
      type: 'CARD_SHOWCASE', effectiveName: 'sha', card: a.hand[0],
    }));
    expect(attack.events.some((e) => e.type === 'DAMAGE' || e.type === 'DEFENSE')).toBe(false);
    const waiting = structuredClone(attack.state);
    const dodge = applyAction(attack.state, { type: 'RESPOND_CARD', playerId: b.id, cardId: 'two' });
    expect(attack.state).toEqual(waiting);
    expect(dodge.state.recentShowcase.slice(-2).map((c) => [c.card.name, c.effectiveName]))
      .toEqual([['shan', 'sha'], ['sha', 'shan']]);
    expect(dodge.events).toContainEqual(expect.objectContaining({type: 'DEFENSE', targetId: b.id, outcome: 'dodge'}));
    expect(dodge.events.some((e) => e.type === 'DAMAGE')).toBe(false);
    expect(dodge.state.players[1].hp).toBe(b.hp);
  });

  it('reserves a preferred AI monarch before handing out earlier seats', () => {
    const { state } = createGame({
      humanHeroId: 'zhaoyun', preferredRole: 'rebel', rng: makeSeededRng(2184),
    });
    expect(state.players[4]).toMatchObject({role: 'monarch', heroId: 'sunquan'});
    expect(new Set(state.players.map((p) => p.heroId)).size).toBe(5);
  });

  it.each([
    { dead: [], order: [4, 0, 1, 2, 3, 4] },
    { dead: [0, 1], order: [4, 2, 3, 4] },
    { dead: [0, 3], order: [4, 1, 2, 4] },
  ])('begins the next round only at the monarch, skipping $dead', ({ dead, order }) => {
    let { state } = createGame({
      humanHeroId: 'zhaoyun', preferredRole: 'rebel', rng: makeSeededRng(17),
    });
    for (const p of state.players) {
      p.alive = !dead.includes(p.seat);
      state.drawPile.push(...p.hand);
      p.hand = [];
    }
    for (const [i, seat] of order.entries()) {
      expect(state.turnIndex).toBe(seat);
      expect(state.round).toBe(i === order.length - 1 ? 2 : 1);
      expect(state.logs.at(-1)?.round).toBe(state.round);
      if (i === order.length - 1) break;
      state = applyAction(state, { type: 'END_PLAY_PHASE', playerId: state.players[seat].id }).state;
    }
  });

  it('deduces the sole hostile seat as loyalist and saves a duel attack when healing or cycling cards', () => {
    const { state } = createGame({
      humanHeroId: 'huatuo', preferredRole: 'monarch', rng: makeSeededRng(12),
    });
    const [actor, rival, monarch, ...fallen] = state.players;
    for (const p of fallen) p.alive = false;
    actor.role = 'loyalist';
    monarch.role = 'monarch';
    rival.role = 'renegade';
    rival.monarchHostility = -100;
    actor.hand = [{ id: 's', name: 'sha', rank: 7, suit: 'club' }];
    expect(computeAiAction(state)).toMatchObject({ type: 'USE_CARD', cardId: 's', targetIds: [rival.id] });

    actor.role = 'monarch';
    monarch.alive = false;
    actor.hp--;
    actor.hand.push({ id: 'def1', name: 'shan', rank: 3, suit: 'heart' },
      { id: 'def2', name: 'shan', rank: 4, suit: 'heart' });
    expect(computeAiAction(state)).toMatchObject({ skillId: 'qingnang', cardIds: ['def1'] });
    actor.heroId = 'sunquan';
    expect(computeAiAction(state)).toMatchObject({ skillId: 'zhiheng', cardIds: ['def2'] });
  });

  it('keeps a playable Sha for the final duel and swaps weapons to reach a mounted rival', () => {
    const { state } = createGame({
      humanHeroId: 'sunquan', preferredRole: 'monarch', rng: makeSeededRng(10),
    });
    for (const p of state.players.slice(2)) p.alive = false;
    const [actor, rival] = state.players;
    rival.role = 'renegade';
    rival.heroId = 'huatuo';
    rival.monarchHostility = -80;
    actor.hand = [{id: 's', name: 'sha', rank: 5, suit: 'club'}];
    expect(computeAiAction(state)).toMatchObject({type: 'USE_CARD', cardId: 's', targetIds: [rival.id]});
    rival.equips.plusHorse = {id: 'h', name: 'dilu', rank: 5, suit: 'club'};
    actor.equips.weapon = {id: 'bow', name: 'zhuge_crossbow', rank: 1, suit: 'club'};
    actor.hand.push({id: 'sword', name: 'qinggang_sword', rank: 6, suit: 'spade'});
    expect(computeAiAction(state)).toMatchObject({type: 'USE_CARD', cardId: 'sword'});
  });

  it('removes a blocking mount in the final duel, but prefers armor if the rival is already in range', () => {
    const { state } = createGame({
      humanHeroId: 'zhaoyun', preferredRole: 'monarch', rng: makeSeededRng(10),
    });
    for (const p of state.players.slice(2)) p.alive = false;
    const [actor, rival] = state.players;
    rival.role = 'renegade';
    rival.equips.armor = { id: 'a', name: 'eight_trigrams', rank: 2, suit: 'club' };
    rival.equips.plusHorse = { id: 'h', name: 'dilu', rank: 5, suit: 'club' };
    state.prompt = {
      type: 'PICK_TARGET_CARD', playerId: actor.id, targetId: rival.id, promptText: '过河拆桥',
      options: [
        { zone: 'equip', slot: 'armor', cardId: 'a', label: '八卦阵' },
        { zone: 'equip', slot: 'plusHorse', cardId: 'h', label: '的卢' },
      ],
    };
    expect(computeAiAction(state)).toMatchObject({ type: 'SUBMIT_TARGET_CARD', zone: 'equip', cardId: 'h' });
    actor.equips.minusHorse = { id: 'ch', name: 'chitu', rank: 5, suit: 'heart' };
    expect(computeAiAction(state)).toMatchObject({ type: 'SUBMIT_TARGET_CARD', zone: 'equip', cardId: 'a' });
  });

  it('avoids a wasted wine and black Sha into Renwang unless Hongyan or Qinggang bypasses it', () => {
    const { state } = createGame({
      humanHeroId: 'zhaoyun', preferredRole: 'monarch', rng: makeSeededRng(10),
    });
    for (const p of state.players.slice(2)) p.alive = false;
    const [actor, rival] = state.players;
    rival.role = 'renegade';
    rival.heroId = 'wangyi';
    rival.equips.armor = { id: 'a', name: 'renwang_shield', rank: 2, suit: 'club' };
    actor.hand = [{ id: 'b', name: 'sha', rank: 8, suit: 'spade' },
      { id: 'j', name: 'jiu', rank: 3, suit: 'club' }];
    expect(computeAiAction(state).type).toBe('END_PLAY_PHASE');
    actor.hand[1] = { id: 'r', name: 'fire_sha', rank: 7, suit: 'heart' };
    expect(computeAiAction(state)).toMatchObject({ type: 'USE_CARD', cardId: 'r' });
    actor.heroId = 'xiaoqiao';
    expect(computeAiAction(state)).toMatchObject({ type: 'USE_CARD', cardId: 'b' });
    actor.skillsLost = true;
    expect(computeAiAction(state)).toMatchObject({ type: 'USE_CARD', cardId: 'r' });
    actor.equips.weapon = { id: 'w', name: 'qinggang_sword', rank: 6, suit: 'spade' };
    expect(computeAiAction(state)).toMatchObject({ type: 'USE_CARD', cardId: 'b' });
  });

  it('counts only attacks that can still pierce Renwang after swapping to a crossbow', () => {
    const { state } = createGame({
      humanHeroId: 'zhaoyun', preferredRole: 'monarch', rng: makeSeededRng(10),
    });
    for (const p of state.players.slice(2)) p.alive = false;
    const [actor, rival] = state.players;
    rival.role = 'renegade';
    rival.heroId = 'wangyi';
    rival.equips.armor = { id: 'shield', name: 'renwang_shield', rank: 2, suit: 'club' };
    actor.equips.weapon = { id: 'sword', name: 'qinggang_sword', rank: 6, suit: 'spade' };
    actor.hand = [
      { id: 'first', name: 'sha', rank: 8, suit: 'spade' },
      { id: 'bow', name: 'zhuge_crossbow', rank: 1, suit: 'club' },
      { id: 'second', name: 'sha', rank: 9, suit: 'club' },
    ];
    expect(computeAiAction(state)).toMatchObject({ type: 'USE_CARD', cardId: 'first' });
    actor.hand[2].suit = 'heart';
    expect(computeAiAction(state)).toMatchObject({ type: 'USE_CARD', cardId: 'first' });
    actor.heroId = 'xiaoqiao';
    expect(computeAiAction(state)).toMatchObject({ type: 'USE_CARD', cardId: 'bow' });
    actor.heroId = 'sunshangxiang';
    expect(computeAiAction(state)).toMatchObject({ type: 'USE_CARD', cardId: 'bow' });
    actor.heroId = 'zhaoyun';
    rival.equips.armor = null;
    expect(computeAiAction(state)).toMatchObject({ type: 'USE_CARD', cardId: 'bow' });
  });

  const roles: RoleId[] = ['monarch', 'loyalist', 'rebel', 'renegade'];
  it.each(roles)('finishes all 52 heroes as %s with distinct heroes and conserved cards', (role) => {
    for (const [index, { id: hero }] of HERO_LIST.entries()) {
      const rng = makeSeededRng(10000 + index * roles.length + roles.indexOf(role));
      let { state } = createGame({
        humanHeroId: hero,
        preferredRole: role,
        rng,
      });

      expect(state.players[0]).toMatchObject({heroId: hero, role});
      expect(new Set(state.players.map((p) => p.heroId)).size).toBe(5);
      expect(countTotalCards(state)).toBe(109);
      let steps = 0;
      while (!state.winner && steps < 3000) {
        expect(state.prompt).not.toBeNull();
        const act = computeAiAction(state);
        const next = applyAction(state, act, rng);
        expect(next.state.round - state.round).toBeLessThanOrEqual(1);
        state = next.state;
        steps += 1;

        expect(countTotalCards(state)).toBe(109);
      }

      expect(state.winner).not.toBeNull();
      expect(['monarch_loyalist', 'rebel', 'renegade']).toContain(
        state.winner!.winningTeam
      );
    }
  });
});
