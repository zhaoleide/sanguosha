import { describe, expect, it } from 'vitest';
import { computeAiAction, evaluateRelation } from './ai';
import { createGame, applyAction } from './gameEngine';
import { HEROES } from './heroes';
import { getLegalTargetsForCard, handlePlayerDeath } from './rules';
import { sideName } from './scenario';
import { card, seeded } from './testTable';
import type { GameAction } from './types';

const game = (side: 'leader' | 'team' | 'random' = 'leader') =>
  createGame({
    humanHeroId: 'zhaoyun',
    rng: seeded(72),
    scenario: { kind: 'landlord', side },
  }).state;

describe('斗地主', () => {
  it('一地主两农民，全场明置，同队协作，地主多一点体力和两张底牌、摸三张、可出两张杀', () => {
    const s = game();
    expect(s.players).toHaveLength(3);
    const [lord, a, b] = s.players;
    expect(s.players.every((p) => p.roleRevealed)).toBe(true);
    expect(s.players.map((p) => sideName(s, p))).toEqual(['地主', '农民', '农民']);
    expect(s.turnIndex).toBe(0);
    expect(lord.hand).toHaveLength(9);
    expect(lord.maxHp).toBe(HEROES[lord.heroId].maxHp + 1);
    expect(a.maxHp).toBe(HEROES[a.heroId].maxHp);
    expect(evaluateRelation(s, a, b)).toBeGreaterThan(60);
    expect(evaluateRelation(s, b, lord)).toBeLessThan(-60);
    lord.shaUsedCount = 1;
    expect(getLegalTargetsForCard(s, lord.id, card('sha')).playable).toBe(true);
    lord.shaUsedCount = 2;
    expect(getLegalTargetsForCard(s, lord.id, card('sha')).playable).toBe(false);
    const team = game('team');
    expect(sideName(team, team.players[0])).toBe('农民');
    expect(sideName(team, team.players[team.turnIndex])).toBe('地主');
  });

  it('飞扬可指定判定牌，取消、重复支付和伪造牌不消耗，弃两张后进入余下判定', () => {
    let s = game();
    const lord = s.players[0];
    const use = (a: GameAction) => {
      s = applyAction(s, a, seeded(93)).state;
    };
    for (const p of s.players) {
      p.heroId = 'zhaoyun';
      p.hand = [];
    }
    const a = card('sha'),
      b = card('shan');
    lord.hand = [a, b];
    const le = card('lebusishu'),
      bing = card('bingliang');
    lord.judges = [le, bing];
    s.turnIndex = 2;
    s.players[2].hand = [];
    s.stack = [{ type: 'TURN_FLOW', playerId: 'p_2', phase: 'play' }];
    s.prompt = { type: 'PLAY_PHASE', playerId: 'p_2' };
    use({ type: 'END_PLAY_PHASE', playerId: 'p_2' });
    const choose = (...ids: string[]) => use({ type: 'CHOOSE', playerId: 'p_0', ids });
    expect(s.prompt).toMatchObject({ reason: 'purge', count: 1 });
    choose(le.id);
    expect(s.prompt).toMatchObject({ reason: 'purgeCost', count: 2 });
    const before = s;
    choose(a.id, a.id);
    choose(a.id, 'missing');
    expect(s).toEqual(before);
    choose(a.id, b.id);
    expect(s.players[0].judges).toHaveLength(0);
    expect(s.discardPile.map((c) => c.id)).toEqual(expect.arrayContaining([a.id, b.id, le.id, bing.id]));
    s = before;
    choose();
    expect(s.players[0].hand.map((c) => c.id)).toEqual(expect.arrayContaining([a.id, b.id]));
    expect(s.players[0].judges).toHaveLength(0);
  });

  it('农民阵亡时地主无三牌奖，幸存者可选回血或摸牌，阵亡队友也能胜利', () => {
    let s = game();
    const [lord, fallen, partner] = s.players;
    for (const p of s.players) {
      p.heroId = 'zhaoyun';
      p.hand = [];
    }
    partner.hp = 2;
    const hit = card('sha');
    lord.hand = [hit];
    fallen.hp = 1;
    s = applyAction(s, { type: 'USE_CARD', playerId: lord.id, cardId: hit.id, targetIds: [fallen.id] }).state;
    if (s.prompt?.type === 'ASK_RESPONSE_CARD')
      s = applyAction(s, { type: 'RESPOND_CARD', playerId: fallen.id, cardId: null }).state;
    expect(s.players[1].alive).toBe(false);
    expect(s.players[0].hand).toHaveLength(0);
    expect(s.prompt).toMatchObject({ type: 'FARMER_RELIEF', playerId: partner.id });
    const choice = computeAiAction(s);
    expect(choice).toMatchObject({ type: 'ACCEPT_RELIEF', benefit: 'heal' });
    const heal = applyAction(s, choice).state;
    expect(heal.players[2].hp).toBe(3);
    const draw = applyAction(s, { type: 'ACCEPT_RELIEF', playerId: partner.id, benefit: 'draw' }).state;
    expect(draw.players[2].hand).toHaveLength(2);
    expect(draw.prompt).toMatchObject({ type: 'PLAY_PHASE', playerId: lord.id });
    handlePlayerDeath({ state: draw, events: [], rng: seeded(7) }, draw.players[0], partner.id);
    expect(draw.winner?.winnerIds).toEqual([fallen.id, partner.id]);
    expect(draw.winner?.summary).toContain('农民');
    expect(draw.logs.map((l) => l.text).join('')).not.toMatch(/反贼|主公|内奸/);
  });
});
