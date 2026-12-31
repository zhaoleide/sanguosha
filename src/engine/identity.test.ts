import { describe, expect, it } from 'vitest';
import { computeAiAction } from './ai';
import { applyAction, createGame } from './gameEngine';
import { HERO_LIST } from './heroes';
import { card, checkZones, seeded, table } from './testTable';
import type { RoleId } from './types';

const roles: RoleId[] = ['monarch', 'loyalist', 'rebel', 'renegade'];
describe('扩展身份局完整对战', () => {
  it.each(roles)('八人局 52 将逐个担任 %s，检查每步实体牌、状态推进和终局', role => {
    for (const [i, { id }] of HERO_LIST.entries()) {
      let seed = 42100 + i * 4 + roles.indexOf(role);
      const rng = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
      let { state } = createGame({ humanHeroId: id, preferredRole: role, seatCount: 8, rng });
      const key = id + ' / ' + role;
      checkZones(state, key);
      for (let step = 0; !state.winner && step < 3000; step++) {
        if (!state.prompt) throw new Error(key + ' 缺少响应者');
        const action = computeAiAction(state);
        const next = applyAction(state, action, rng).state;
        if (state.eventSeq === next.eventSeq && JSON.stringify(next) === JSON.stringify(state))
          throw new Error(key + ' 未推进 ' + JSON.stringify(action) + ' ' + JSON.stringify(state.prompt));
        checkZones(next, key);
        state = next;
      }
      expect(state.winner, key + ' 对局未结束，轮数 ' + state.round).toBeTruthy();
      expect(state.players.every(p => p.roleRevealed)).toBe(true);
    }
  }, 30000);
});

it('张辽与护盾对手单挑时留住可用的酒杀，不用它们发动突袭', () => {
  const t = table('zhangliao');
  for (const p of t.state.players.slice(2)) p.alive = false;
  const wine = card('jiu');
  const sha = card('sha');
  t.p(0).hand = [wine, sha];
  t.p(1).shield = 1;
  t.p(1).hand = [card('guohe')];
  const move = computeAiAction(t.state);
  expect(move).toMatchObject({ type: 'USE_CARD', cardId: wine.id });
  t.act(move);
  expect(computeAiAction(t.state)).toMatchObject({ type: 'USE_CARD', cardId: sha.id });
});

it('单挑时受伤的星彩不牺牲进攻牌来获得回合末已有的护盾', () => {
  const t = table('xingcai');
  for (const p of t.state.players.slice(2)) p.alive = false;
  const sha = card('sha');
  t.p(0).hp = 2;
  t.p(0).hand = [sha];
  expect(computeAiAction(t.state)).toMatchObject({ type: 'USE_CARD', cardId: sha.id });
});

it('魔貂蝉八人经典局不会在张辽和星彩的残局长期僵持', () => {
  const rng = seeded(2814623352);
  let { state } = createGame({ humanHeroId: 'mo_diaochan', preferredRole: 'rebel', seatCount: 8, edition: 'classic', rng });
  for (let i = 0; i < 3000 && !state.winner; i++) {
    state = applyAction(state, computeAiAction(state), rng).state;
    checkZones(state, '张辽与星彩残局');
  }
  expect(state.winner).toBeTruthy();
});
