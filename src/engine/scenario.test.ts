import { describe, expect, it } from 'vitest';
import { computeAiAction } from './ai';
import { applyAction, createGame } from './gameEngine';
import { bossIds } from './bosses';
import { HERO_LIST } from './heroes';
import { beginJourney, claim, conclude, depart, loadJourney, retry, spoils } from './journey';
import { resumeGate } from './journal';
import { checkZones, seeded } from './testTable';
import type { GameState } from './types';

const levels = ['casual', 'standard', 'expert'] as const;

// Check completed games in addition to the isolated rule scenarios. Each seed
// exercises public and hidden choices with a real deck and a fixed RNG.
function finish(state: GameState, rng: () => number, key: string) {
  checkZones(state, key);
  for (let i = 0; !state.winner && i < 3000; i++) {
    const action = computeAiAction(state);
    const next = applyAction(state, action, rng).state;
    if (state.eventSeq === next.eventSeq && JSON.stringify(next) === JSON.stringify(state))
      throw Error(key + ' 对局未推进 ' + JSON.stringify(action));
    checkZones(next, key);
    state = next;
  }
  const leader = state.players.find(p => p.role === 'monarch')!;
  const winners = state.players.filter(p => (p === leader) === leader.alive);
  expect(state.winner?.winnerIds, key).toEqual(winners.map(p => p.id));
  expect(state.players.every(p => p.roleRevealed), key).toBe(true);
  return state;
}

describe('明置阵营实战', () => {
  it.each(levels)('%s · 十二位首领、两方视角和两种牌组均可打至终局', difficulty => {
    for (const [index, boss] of bossIds.entries()) {
      for (const side of ['leader', 'team'] as const) {
        const rng = seeded(999 + index);
        const { state } = createGame({
          humanHeroId: side === 'team' ? 'machao' : boss, difficulty, rng,
          edition: (index + Number(side === 'team')) % 2 ? 'classic' : 'expanded',
          scenario: { kind: 'siege', boss, side },
        });
        finish(state, rng, boss + '/' + side);
      }
    }
  }, 30000);

  it('所有武将参与斗地主，检查实体牌和阵营胜负', () => {
    for (const [i, hero] of HERO_LIST.entries()) {
      const rng = seeded(1428 + i);
      const { state } = createGame({
        humanHeroId: hero.id, rng, difficulty: levels[i % 3],
        scenario: { kind: 'landlord', side: i % 2 ? 'leader' : 'team' },
      });
      finish(state, rng, hero.id);
    }
  }, 30000);

  it('远征逐关出战，包含重整与过关选宝，检查关间存档与终局', () => {
    const pages = new Set<string>();
    for (const [i, hero] of HERO_LIST.entries()) {
      const rng = seeded(103474 + i);
      let j = beginJourney(hero.id, levels[i % 3], Math.imul(2654435761, 65067 + i));
      for (let tries = 0; tries < 7; tries++) {
        if (j.page === 'road') j = depart(j, rng() < .5 ? 0 : 1);
        const live = resumeGate(j);
        const end = finish(live.step.state, live.rng, j.hero + '/' + j.path.length);
        j = conclude(j, end.players[0].alive, end.players[0].hp, end.round);
        expect(loadJourney(JSON.stringify(j))).toEqual(j);
        pages.add(j.page);
        if (j.page === 'cleared' || (j.page === 'lost' && j.retrySpent)) break;
        j = j.page === 'lost' ? retry(j) : claim(j, spoils(j)[Math.floor(rng() * 3)]);
      }
      expect(['lost', 'cleared']).toContain(j.page);
    }
    expect(pages).toEqual(new Set(['reward', 'lost', 'cleared']));
  }, 30000);
});
