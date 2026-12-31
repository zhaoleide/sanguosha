import { describe, expect, it } from 'vitest';
import { HERO_LIST } from '../engine/heroes';
import { chargeVerses, skyVerses } from '../engine/mythState';
import { repertoire, duets, voiceBook } from './voiceBook';
import { voicePlan, createCast } from './voicePlan';
import { table } from '../engine/testTable';
import type { GameEvent } from '../engine/types';

describe('云阙配音谱', () => {
  it('每位武将都有独立的登场、受伤、濒死、阵亡、击杀、胜败语音和每技能的两句台词', () => {
    const seen = new Set<string>();
    for (const hero of HERO_LIST) {
      const lines = voiceBook[hero.id];
      for (const kind of ['entry', 'hurt', 'dying', 'death', 'kill', 'win', 'defeat'] as const) {
        expect(lines[kind]).toBeTruthy();
        expect(seen.has(lines[kind]), lines[kind]).toBe(false);
        seen.add(lines[kind]);
      }
      expect(Object.keys(lines.alt).sort()).toEqual(hero.skills.map((s) => s.id).sort());
      for (const { id, quote } of hero.skills) {
        expect(lines.alt[id]).not.toEqual(quote);
        expect(repertoire(hero.id)).toContain(quote);
        expect(repertoire(hero.id)).toContain(lines.alt[id]);
      }
    }
    expect(seen.size).toBe(52 * 7);
    expect(duets.length).toBeGreaterThanOrEqual(10);
    expect(repertoire('shen_zhaoyun')).toEqual(expect.arrayContaining(chargeVerses.slice(2)));
    expect(repertoire('shen_zhugeliang')).toEqual(expect.arrayContaining(Object.values(skyVerses)));
  });
  it('同技能轮换、七进与改天保留指定台词、致命逆转优先，互不串将', () => {
    const t = table('shen_diaochan');
    const cast = createCast();
    const line = voiceBook.shen_diaochan;
    const skill: GameEvent = {
      type: 'SKILL_CUTIN',
      id: 's',
      actorId: 'p_0',
      heroId: 'shen_diaochan',
      skillName: '月盈',
      skillId: 'yueying',
      major: true,
      quote: '人间一劫，天上月圆。',
    };
    const read = (...batch: GameEvent[]) => voicePlan(cast, t.state, batch).lines[0];
    expect(read(skill).text).toBe(skill.quote);
    expect(read(skill).text).toBe(line.alt.yueying);
    const special = { ...skill, skillId: 'gaitian', heroId: 'shen_zhugeliang', quote: skyVerses.storm } as const;
    expect(read(special).text).toBe(skyVerses.storm);
    expect(read(special).text).toBe(skyVerses.storm);
    const reverse = { ...skill, skillId: 'suyue', quote: '今夜的结局，我见过一次就够了。' };
    expect(read(skill, reverse).text).toBe(reverse.quote);
    expect(skill.quote).toBe('人间一劫，天上月圆。');
  });
  it('阵亡遗言先于击杀，即时伤害不会盖掉遗言，收局只结算一次', () => {
    const t = table('lubu');
    const cast = createCast();
    t.p(1).alive = false;
    const damage: GameEvent = {
      type: 'DAMAGE',
      id: 'x',
      sourceId: 'p_0',
      targetId: 'p_1',
      isHpLoss: false,
      element: 'normal',
      amount: 3,
    };
    const death: GameEvent = { type: 'DEATH', id: 'd', playerId: 'p_1', killerId: 'p_0', role: t.p(1).role };
    const read = (...events: GameEvent[]) => voicePlan(cast, t.state, events).lines.map((l) => l.text);
    expect(read(damage, death)).toEqual([voiceBook.zhaoyun.death, voiceBook.lubu.kill]);
    t.state.winner = { winningTeam: 'monarch_loyalist', winnerIds: ['p_0'], summary: '胜利' };
    expect(read()).toEqual([voiceBook.lubu.win]);
    expect(read()).toEqual([]);
  });
});
