import { describe, it, expect } from 'vitest';
import { createGame, applyAction } from './gameEngine';
import { seeded, card } from './testTable';
import { MYTHS } from './myths';
import { bossBook, intentText, type BossId } from './bosses';
import { sideName } from './scenario';
import { baseHero } from './heroes';
import { evaluateRelation } from './strategy';

const ids = Object.keys(MYTHS) as BossId[];
function duel(boss: BossId = 'shen_zhaoyun', side: 'team' | 'leader' = 'team') {
  const { state } = createGame({
    humanHeroId: side === 'leader' ? boss : 'liubei',
    rng: seeded(48),
    scenario: { kind: 'siege', boss, side },
  });
  if (state.scenario?.kind !== 'siege') throw Error('missing encounter');
  const raid = state.scenario.raid;
  const lord = state.players[raid.seat];
  const party = state.players.filter((p) => p !== lord);
  return { state, lord, party, raid };
}
describe('神魔讨伐 · 三英战首领', () => {
  it.each(ids)('%s 双向开局并公开下一次大招，三名普通将同阵营', (boss) => {
    for (const side of ['leader', 'team'] as const) {
      const { state, lord, party, raid } = duel(boss, side);
      expect(lord.heroId).toBe(boss);
      expect(lord.isHuman).toBe(side === 'leader');
      expect(lord.maxHp).toBe(bossBook[boss].hp);
      expect(state.turnIndex).toBe(lord.seat);
      expect(sideName(state, lord)).toBe('首领');
      expect(party).toHaveLength(3);
      expect(new Set(party.map((p) => p.heroId)).size).toBe(3);
      expect(party.every((p) => p.heroId === baseHero(p.heroId) && sideName(state, p) === '讨伐')).toBe(true);
      expect(evaluateRelation(state, party[0], party[1])).toBe(100);
      expect(evaluateRelation(state, party[1], lord)).toBe(-100);
      expect(raid).toMatchObject({ stage: 1, due: 2, broken: 0, needed: 2 });
      expect(raid.targets.length).toBeGreaterThan(0);
      expect(raid.targets.every((id) => party.some((p) => p.id === id))).toBe(true);
    }
  });

  it('连击累计打断蓄势，过半仅一次转入狂澜，旧局面不会变动', () => {
    const { state, lord, party, raid } = duel('shen_lubu');
    const me = party[0];
    me.heroId = 'zhaoyun';
    lord.hand = [];
    lord.hp = Math.floor(lord.maxHp / 2) + 2;
    me.hand = [card('sha')];
    me.jiuActive = true;
    me.unlimitedRangeThisTurn = true;
    state.turnIndex = me.seat;
    state.phase = 'play';
    state.prompt = { type: 'PLAY_PHASE', playerId: me.id };
    state.stack = [{ type: 'TURN_FLOW', phase: 'play', playerId: me.id }];
    let next = applyAction(state, {
      type: 'USE_CARD',
      playerId: me.id,
      cardId: me.hand[0].id,
      targetIds: [lord.id],
    });
    if (next.state.prompt?.type === 'ASK_RESPONSE_CARD')
      next = applyAction(next.state, { type: 'RESPOND_CARD', playerId: lord.id, cardId: null });
    expect(raid.broken).toBe(0);
    expect(raid.stage).toBe(1);
    expect(next.state.scenario).toMatchObject({ raid: { stage: 2, broken: 2, needed: 2 } });
    expect(next.state.players[lord.seat].shield).toBe(1);
    expect(next.state.players[lord.seat].hand.length).toBeGreaterThanOrEqual(2);
  });

  it.each(ids)('%s 到期施放与打断分开结算，目标和演出一致', (boss) => {
    for (const cancel of [false, true]) {
      const { state, lord, party, raid } = duel(boss);
      for (const p of party) {
        p.heroId = 'zhaoyun';
        p.hand = [];
        p.hp = p.maxHp = 6;
      }
      const prev = state.players[(lord.seat + 3) % 4];
      state.turnIndex = prev.seat;
      state.phase = 'play';
      state.prompt = { type: 'PLAY_PHASE', playerId: prev.id };
      state.stack = [{ type: 'TURN_FLOW', phase: 'play', playerId: prev.id }];
      if (cancel) raid.broken = raid.needed;
      const { state: next, events } = applyAction(state, { type: 'END_PLAY_PHASE', playerId: prev.id }, seeded(9));
      const cast = events.find((e) => e.type === 'SKILL_CUTIN' && e.skillName === bossBook[boss].name);
      if (cancel) expect(cast).toBeUndefined();
      else expect(cast).toMatchObject({ actorId: lord.id, targetIds: raid.targets });
      const longCast = !cancel && (boss === 'mo_diaochan' || boss === 'mo_xiaoqiao');
      expect(next.scenario).toMatchObject({ raid: { due: longCast ? 4 : 3, broken: 0 } });
    }
  });
});

it('第八轮起双方进入决战，杀的伤害随战斗延长递增且显示一致', () => {
  const { state, lord, party } = duel('shen_zhugeliang');
  const p = party[0];
  state.round = 8;
  state.turnIndex = p.seat;
  state.phase = 'play';
  p.heroId = 'zhaoyun';
  p.hand = [card('sha')];
  lord.hand = [];
  state.prompt = { type: 'PLAY_PHASE', playerId: p.id };
  state.stack = [{ type: 'TURN_FLOW', phase: 'play', playerId: p.id }];
  let next = applyAction(state, { type: 'USE_CARD', playerId: p.id, cardId: p.hand[0].id, targetIds: [lord.id] });
  if (next.state.prompt?.type === 'ASK_RESPONSE_CARD')
    next = applyAction(next.state, { type: 'RESPOND_CARD', playerId: lord.id, cardId: null });
  expect(next.state.players[lord.seat].hp).toBe(lord.hp - 2);
});

it('双目标蓄势会根据开战人数或已锁定的目标数调整说明', () => {
  for (const id of ids.filter((id) => bossBook[id].aim === 'pair')) {
    expect(intentText(id, 1)).not.toMatch(/两|各|分别|第一/);
    expect(intentText(id, 2)).toBe(bossBook[id].effect);
    expect(intentText(id, 3)).toBe(bossBook[id].effect);
  }
});
