import { describe, expect, it } from 'vitest';
import { table, card, seeded } from './testTable';
import { baseHero } from './heroes';
import { createGame } from './gameEngine';
import { attackForecast } from './combatGuide';
import { sideName } from './scenario';
import { getHandLimit } from './rules';
import {
  depart,
  routes,
  beginJourney,
  conclude,
  claim,
  retry,
  spoils,
  loadJourney,
  vitality,
  makeStage,
  gateCount,
  boons,
  type Journey,
} from './journey';
import { isBoss } from './bosses';

const start = () => beginJourney('zhaoyun', 'expert', 19);
describe('云阙远征 · 行军与战利品', () => {
  it('同种子可复现，六关各有两个不同去处，两条路线都能一路打到神魔首领', () => {
    expect(gateCount).toBe(6);
    for (let k = 0; k < 50; k++) {
      let j = beginJourney(k % 2 ? 'zhaoyun' : 'mo_diaochan', 'expert', k);
      for (let n = 0; n < gateCount; n++) {
        const ways = routes(j, n);
        expect(ways).toEqual(routes(loadJourney(JSON.stringify(j))!, n));
        expect(new Set(ways.map((w) => w.name)).size).toBe(2);
        expect(ways[0].enemies).not.toEqual(ways[1].enemies);
        expect(ways.every((w) => w.enemies.every((e) => baseHero(e) !== baseHero(j.hero)))).toBe(true);
        if (n === gateCount - 1) expect(ways.every((w) => isBoss(w.enemies[0]))).toBe(true);
        j = depart(j, k % 2 ? 0 : 1);
        expect(j.page).toBe('battle');
        const { state } = createGame({
          humanHeroId: j.hero,
          difficulty: j.difficulty,
          scenario: makeStage(j),
          rng: seeded(93),
        });
        expect(sideName(state, state.players[0])).toBe('远征');
        expect(state.players.slice(1).map((p) => p.heroId)).toEqual(ways[k % 2 ? 0 : 1].enemies);
        expect(state.players[0].hp).toBe(j.hp);
        expect(state.players[0].maxHp).toBe(vitality(j));
        j = conclude(j, true, 2, 6);
        if (n < gateCount - 1) {
          expect(j.page).toBe('reward');
          const draft = spoils(j);
          expect(new Set(draft).size).toBe(3);
          j = claim(j, draft[k % 3]);
          expect(j.page).toBe('road');
          expect(j.hp).toBeGreaterThan(2);
          expect(j.loot).toHaveLength(n + 1);
        }
      }
      expect(j.page).toBe('cleared');
      expect(j.rounds).toBe(6 * gateCount);
      expect(loadJourney(JSON.stringify(j))).toEqual(j);
    }
  });

  it('奖励不能重复领取；失败后只有一次重整，已选路线和装备保留', () => {
    const one = conclude(depart(start(), 0), true, 1, 4);
    const prize = spoils(one)[0];
    const next = claim(one, prize);
    expect(() => claim(next, prize)).toThrow();
    const fail = conclude(depart(next, 1), false, 0, 12);
    expect(loadJourney(JSON.stringify(fail))).toEqual(fail);
    const again = retry(fail);
    expect(again.hp).toBe(vitality(again));
    expect(again.path).toEqual(fail.path);
    expect(again.loot).toEqual([prize]);
    expect(() => retry(conclude(again, false, 0, 2))).toThrow();
  });

  it('拒绝损坏或过时的存档和伪造奖励', () => {
    const j = start();
    for (const data of [
      '{',
      null,
      '[]',
      JSON.stringify({ ...j, hp: 100 }),
      JSON.stringify({ ...j, path: [1], loot: ['forged'] }),
      JSON.stringify({ ...j, version: -1 }),
    ])
      expect(loadJourney(data)).toBeNull();
    const won = conclude(depart(j, 1), true, 2, 5);
    expect(
      loadJourney(
        JSON.stringify({
          ...claim(won, spoils(won)[0]),
          loot: Object.keys(boons)
            .filter((k) => !spoils(won).includes(k as keyof typeof boons))
            .slice(0, 1),
        })
      )
    ).toBeNull();
  });

  it('装备从实体牌堆开局装配，增益改变摸牌、手牌上限与出杀次数', () => {
    const j: Journey = { ...depart(start(), 0), loot: ['crossbow', 'lion', 'supply', 'insight', 'assault'] };
    const { state } = createGame({ humanHeroId: j.hero, scenario: makeStage(j), rng: seeded(398) });
    const p = state.players[0];
    expect(p.equips.weapon?.name).toBe('zhuge_crossbow');
    expect(p.equips.armor?.name).toBe('silver_lion');
    expect(p.hand.length).toBe(8);
    expect(p.extraShaAllowance).toBe(1);
    expect(getHandLimit(p, state)).toBe(p.hp + 1);
    const all = [
      ...state.players.flatMap((p) => [...p.hand, ...p.stars, ...Object.values(p.equips).filter(Boolean)]),
      ...state.drawPile,
      ...state.discardPile,
    ];
    expect(new Set(all.map((c) => c!.id)).size).toBe(161);
    expect(all).toHaveLength(161);
  });
  it('首杀增伤和武将技能强化都只触发一次，向导与真实伤害相同', () => {
    const t = table('zhaoyun');
    const j: Journey = { ...depart(start(), 0), loot: ['edge', 'training'] };
    t.state.scenario = makeStage(j);
    const s = card('shan', 'heart');
    expect(attackForecast(t.state, t.p(0), t.p(1), s, 'sha').amount).toBe(2);
    t.useAs(s, 'sha', 1);
    expect(t.p(0).hand).toHaveLength(2);
    t.respond();
    expect(t.p(1).hp).toBe(2);
    expect(attackForecast(t.state, t.p(0), t.p(2), s, 'sha').amount).toBe(1);
    t.p(0).extraShaAllowance = 1;
    t.useAs(card('shan'), 'sha', 7);
    expect(t.p(0).hand).toHaveLength(3);
    t.respond();
    expect(t.p(7).hp).toBe(3);
  });
});

it('以少战多时有援粮，第三关额外摸一张，过关休整两点，终关首领针对单人调节体力', () => {
  let j = start();
  for (let n = 1; n <= 6; n++) {
    j = depart(j, 0);
    const battle = makeStage(j);
    if (n === 3) {
      const { state } = createGame({
        humanHeroId: j.hero,
        difficulty: j.difficulty,
        scenario: battle,
        rng: seeded(101),
      });
      expect(state.players).toHaveLength(3);
      const extra =
        j.loot.filter((k) => k === 'supply' || k === 'insight').length +
        j.loot.filter((k) => k === 'provision').length * 2;
      expect(state.players[0].hand.length).toBe(7 + extra);
    }
    if (n === 6) {
      const { state } = createGame({ humanHeroId: j.hero, scenario: battle, rng: seeded(22) });
      expect(state.players[1].maxHp).toBeLessThanOrEqual(5);
      break;
    }
    j = conclude(j, true, 1, 4);
    j = claim(j, spoils(j).find((id) => id !== 'heart')!);
    expect(j.hp).toBe(3);
  }
});

it('屯田在周瑜的基础手牌上限之上叠加，受伤后仍保留增益', () => {
  const { state } = table('zhouyu');
  const p = state.players[0];
  p.hp = 1;
  state.scenario = makeStage({ ...depart(start(), 0), loot: ['supply', 'supply'] });
  expect(getHandLimit(p, state)).toBe(p.maxHp + 2);
});
