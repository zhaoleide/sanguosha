import { describe, expect, it } from 'vitest';
import { computeAiAction } from './ai';
import { applyAction, createGame } from './gameEngine';
import { HERO_LIST } from './heroes';
import type { CardInstance, GameState, RoleId } from './types';

function checkZones(s: GameState, key: string) {
  const owned: CardInstance[] = [...s.drawPile, ...s.discardPile];
  for (const p of s.players) {
    owned.push(...p.hand, ...p.stars, ...p.stored, ...p.judges);
    for (const c of Object.values(p.equips)) if (c) owned.push(c);
    if (!p.alive && (p.hand.length || p.judges.length || p.stars.length || p.stored.length || Object.values(p.equips).some(Boolean))) {
      throw new Error('阵亡角色仍持有牌 ' + p.heroId + ' ' + key);
    }
    if (p.stored.length && !p.equips.treasure) throw new Error('储牌丢失宝物 ' + key);
  }
  for (const f of s.stack) {
    if (f.type === 'FEAST') owned.push(...f.pool);
    if (f.type === 'GUANXING_PROMPT') owned.push(...f.cards);
    if (f.type === 'RESOLVE_DELAYED_JUDGE') owned.push(f.trickCard);
    if (f.type === 'ASK_WUXIE' && f.onResolvedFrame.type === 'RESOLVE_DELAYED_JUDGE') owned.push(f.trickCard);
  }
  const count = s.edition === 'classic' ? 109 : 161;
  if (owned.length !== count || new Set(owned.map(c => c.id)).size !== count)
    throw new Error(key + ' 牌数异常 ' + owned.length + '/' + count);
}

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
