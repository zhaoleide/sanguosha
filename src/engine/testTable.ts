import { applyAction, createGame } from './gameEngine';
import { techniques, techniqueAction } from './techniques';
import type { CardInstance, CardName, GameAction, GameState, HeroId, Suit, TechniqueId } from './types';

export function seeded(seed: number) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
}

let seq = 0;
export function card(name: CardName, suit: Suit = 'spade', rank = 7): CardInstance {
  return { id: 'test' + seq++, name, suit, rank };
}

export function table(heroId: HeroId = 'zhaoyun') {
  let { state } = createGame({ humanHeroId: heroId, preferredRole: 'monarch', seatCount: 8, rng: seeded(123) });
  state.players.forEach((p, i) => {
    p.heroId = i ? 'zhaoyun' : heroId;
    p.hp = p.maxHp = 4;
    p.hand = [];
    p.stars = [];
    p.turnUses = {};
    p.role = i === 0 ? 'monarch' : i <= 4 ? 'rebel' : i === 7 ? 'renegade' : 'loyalist';
  });
  state.stack = [{ type: 'TURN_FLOW', playerId: 'p_0', phase: 'play' }];
  state.phase = 'play';
  state.prompt = { type: 'PLAY_PHASE', playerId: 'p_0' };
  state.drawPile = Array.from({ length: 30 }, () => card('sha'));
  state.discardPile = [];
  const p = (i: number) => state.players[i];
  const act = (action: GameAction) => { state = applyAction(state, action, seeded(20)).state; };
  const use = (c: CardInstance, ...targets: number[]) => {
    p(0).hand.push(c);
    act({ type: 'USE_CARD', playerId: p(0).id, cardId: c.id, targetIds: targets.map(i => p(i).id) });
  };
  const useAs = (c: CardInstance, asCardName: CardName, ...targets: number[]) => {
    p(0).hand.push(c);
    act({ type: 'USE_CARD', playerId: p(0).id, cardId: c.id, asCardName, targetIds: targets.map(i => p(i).id) });
  };
  const pick = (zone: 'equip' | 'hand' | 'judge', c: CardInstance) =>
    act({ type: 'SUBMIT_TARGET_CARD', playerId: state.prompt!.playerId, zone, cardId: c.id });
  const respond = (c?: CardInstance) => act({ type: 'RESPOND_CARD', playerId: state.prompt!.playerId, cardId: c?.id ?? null });
  const choose = (...cards: CardInstance[]) => act({ type: 'CHOOSE', playerId: state.prompt!.playerId, ids: cards.map(c => c.id) });
  const end = () => act({ type: 'END_PLAY_PHASE', playerId: state.prompt!.playerId });
  const skill = (id: TechniqueId, ...targets: number[]) => {
    const move = techniques(state, p(0)).find(t => t.id === id)!;
    const option = move.choices.find(c => c.targets.length === targets.length && c.targets.every((t, i) => t.seat === targets[i]))!;
    act(techniqueAction(p(0), id, option));
  };
  return { p, act, use, useAs, pick, respond, choose, skill, end, get state(): GameState { return state; } };
}

export function checkZones(s: GameState, key: string) {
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
