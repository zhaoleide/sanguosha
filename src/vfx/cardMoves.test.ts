import { describe, expect, it } from 'vitest';
import { createGame, applyAction } from '../engine/gameEngine';
import type { CardInstance, HeroId } from '../engine/types';
import { cardMoves } from './cardMoves';

function opening(seed: number, humanHeroId: HeroId = 'caocao') {
  const rng = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 0x100000000);
  return createGame({ humanHeroId, preferredRole: 'monarch', rng });
}

describe('牌桌演出', () => {
  it('无中生有只飞入两张新牌，亮过的锦囊不再重复飞出', () => {
    const { state } = opening(10);
    const [human] = state.players;
    // Keep the two-card draw isolated from possible counterspells and passives.
    for (const player of state.players) {
      player.hand = [];
      if (!player.isHuman) player.heroId = 'guanyu';
    }
    const cardId = 'draw-two';
    human.hand = [{ id: cardId, suit: 'heart', rank: 7, name: 'wuzhong' }];
    const next = applyAction(state, { type: 'USE_CARD', playerId: human.id, cardId });
    expect(cardMoves(state.players, next.state.players, next.events)).toEqual(
      next.state.players[0].hand.slice(-2).map(c => ({ from: 'deck', to: human.id, handId: c.id })));
  });

  it('龙胆按转化后的牌展示，冲阵只摸一张', () => {
    const { state } = opening(21, 'zhaoyun');
    const [human, target] = state.players;
    const cardId = 'dodge';
    human.hand = [{ id: cardId, suit: 'diamond', rank: 2, name: 'shan' }];
    target.heroId = 'liubei';
    target.hand = [{ id: 'reply', suit: 'heart', rank: 4, name: 'shan' }];
    const next = applyAction(state, {
      type: 'USE_CARD', playerId: human.id, cardId, targetIds: [target.id], asCardName: 'sha',
    });
    expect(next.state.recentShowcase.at(-1)).toMatchObject({ card: { id: cardId, name: 'shan' }, effectiveName: 'sha' });
    expect(cardMoves(state.players, next.state.players, next.events)).toEqual([
      { from: 'deck', to: human.id, handId: next.state.players[0].hand.at(-1)!.id },
    ]);
  });

  it('洛神亮出的装备、群体锦囊和基本牌都只展示，不触发对应牌效', () => {
    const { state: before } = opening(3);
    const [lord, next] = before.players;
    lord.hand = [];
    next.heroId = 'zhenji';
    const sequence: CardInstance[] = [
      { id: 'armor', suit: 'club', rank: 2, name: 'renwang_shield' },
      { id: 'aoe', suit: 'spade', rank: 7, name: 'nanman' },
      { id: 'strike', suit: 'spade', rank: 9, name: 'sha' },
      { id: 'red', suit: 'heart', rank: 8, name: 'wuzhong' },
    ];
    before.drawPile.unshift(...sequence);
    const { events, state } = applyAction(before, { type: 'END_PLAY_PHASE', playerId: lord.id });
    const cards = events.filter(e => e.type === 'CARD_SHOWCASE');
    expect(cards.map(e => e.card.name)).toEqual(['renwang_shield', 'nanman', 'sha', 'wuzhong']);
    expect(cards.every(e => e.reveal === 'deck')).toBe(true);
    expect(state.recentShowcase.map(c => c.reveal)).toEqual(cards.map(c => c.reveal));
    expect(events.some(e => e.type === 'VFX_SHOT')).toBe(false);
  });

  it('其他玩家互相转移暗牌时不把牌名、牌号和位置送给动画', () => {
    const { state: { players } } = opening(10);
    const next = structuredClone(players);
    next[2].hand.push(next[1].hand.shift()!);
    expect(cardMoves(players, next, [])).toEqual([{ from: players[1].id, to: players[2].id }]);
  });

  it('星盘换牌和宝物移交不会产生虚假的摸牌或弃牌动画', () => {
    const { state: { players } } = opening(19, 'shen_zhugeliang');
    const next = structuredClone(players);
    const owner = next[0];
    [owner.hand[0], owner.stars[0]] = [owner.stars[0], owner.hand[0]];
    expect(cardMoves(players, next, [])).toEqual([]);
    next[1].equips.treasure = { id: 'ox', name: 'wooden_ox', suit: 'diamond', rank: 5 };
    next[1].stored = [next[1].hand.shift()!];
    const moved = structuredClone(next);
    moved[2].equips.treasure = moved[1].equips.treasure;
    moved[1].equips.treasure = null;
    moved[2].stored = moved[1].stored.splice(0);
    expect(cardMoves(next, moved, [])).toEqual([]);
    const lost = structuredClone(moved);
    lost[2].stored = [];
    lost[2].equips.treasure = null;
    expect(cardMoves(moved, lost, [])).toEqual([
      { from: moved[2].id, to: 'discard' }, { from: moved[2].id, to: 'discard' },
    ]);
  });

  it('装备离开手牌进入装备栏时不当作弃牌，替换时只弃原装备', () => {
    const { state: { players } } = opening(21, 'zhaoyun');
    const next = structuredClone(players);
    next[0].equips.weapon = next[0].hand.shift()!;
    expect(cardMoves(players, next, [])).toEqual([]);
    const swapped = structuredClone(next);
    swapped[0].equips.weapon = swapped[0].hand.shift()!;
    expect(cardMoves(next, swapped, [])).toEqual([
      { from: players[0].id, to: 'discard', spentId: next[0].equips.weapon.id },
    ]);
  });

  it.each([
    { actor: 1, target: 2, zone: 'hand', hidden: true },
    { actor: 0, target: 2, zone: 'hand', hidden: false },
    { actor: 2, target: 0, zone: 'hand', hidden: false },
    { actor: 1, target: 2, zone: 'equip', hidden: false },
  ] as const)('战报按参与者和区域展示取牌信息 $actor → $target / $zone', ({actor, target, zone, hidden}) => {
    const { state } = opening(10);
    const from = state.players[target], to = state.players[actor];
    const card = { id: 'test-shield', name: 'renwang_shield', suit: 'club', rank: 2 } as const;
    if (zone === 'hand') from.hand = [card];
    else from.equips.armor = card;
    state.stack.push({ type: 'ZONE_PICK', actorId: to.id, targetId: from.id, mode: 'steal', reasonTitle: '顺手牵羊' });
    state.prompt = {
      type: 'PICK_TARGET_CARD', playerId: to.id, targetId: from.id, promptText: '',
      options: [{ zone, cardId: card.id, label: '取牌' }],
    };
    const next = applyAction(state, { type: 'SUBMIT_TARGET_CARD', playerId: to.id, zone, cardId: card.id });
    const result = next.events.find(e => e.type === 'LOG')!;
    expect(result.text).toContain(hidden ? '一张手牌' : '仁王盾');
    expect(result.text.includes('♣')).toBe(!hidden);
    expect(next.state.players[actor].hand).toContainEqual(card);
  });
});
