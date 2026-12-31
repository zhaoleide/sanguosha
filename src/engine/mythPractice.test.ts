import { describe, expect, it } from 'vitest';
import { computeAiAction } from './ai';
import { applyAction } from './gameEngine';
import { createPractice, lessonReached, lessons, type MythId } from './mythPractice';
import { techniqueAction, techniques } from './techniques';
import { seeded } from './testTable';
import type { CardName, GameAction, TechniqueId } from './types';

describe('实战试招 · 从预设局面按界面指引操作', () => {
  it.each(Object.keys(lessons) as MythId[])('%s 可触发完整主招并继续至终局', id => {
    const rng = seeded(87);
    let { state } = createPractice(id);
    const seen = new Set<string>();
    let completed = lessonReached(state, []);
    expect(completed).toBe(false);
    const human = () => state.players[0];
    function act(a: GameAction) {
      const result = applyAction(state, a, rng);
      for (const e of result.events) if (e.type === 'SKILL_CUTIN') seen.add(e.skillId);
      state = result.state;
      completed ||= lessonReached(state, result.events);
    }
    function settle() {
      for (let i = 0; i < 150 && !state.winner && state.prompt?.playerId !== 'p_0'; i++) act(computeAiAction(state));
    }
    function skill(name: TechniqueId, ...seats: number[]) {
      const action = techniques(state, human()).find(t => t.id === name);
      const selection = action?.choices.find(c => c.targets.length === seats.length &&
        c.targets.every((t, i) => t.seat === seats[i]));
      expect(selection, name + ' ' + JSON.stringify(state.prompt)).toBeTruthy();
      act(techniqueAction(human(), name, selection!));
      settle();
    }
    function use(name: CardName) {
      act({ type: 'USE_CARD', playerId: 'p_0', cardId: human().hand.find(c => c.name === name)!.id, targetIds: ['p_1'] });
      settle();
    }
    function pass() {
      if (state.prompt?.type === 'ASK_RESPONSE_CARD') {
        act({ type: 'RESPOND_CARD', playerId: 'p_0', cardId: null });
        settle();
      }
    }
    function end() {
      act({ type: 'END_PLAY_PHASE', playerId: 'p_0' });
      settle();
    }
    const deck = [...state.drawPile, ...state.players.flatMap(p =>
      [...p.hand, ...p.stars, ...p.judges, ...Object.values(p.equips)].filter(c => !!c))];
    expect(deck.length).toBe(161);
    expect(new Set(deck.map(c => c!.id)).size).toBe(161);
    switch (id) {
      case 'shen_diaochan':
        skill('fenhui', 0);
        end();
        pass();
        expect(human().limitedUsed).toBe(true);
        break;
      case 'mo_diaochan':
        skill('duopo', 1, 2);
        use('sha');
        expect(state.players[2].hp).toBe(state.players[2].maxHp - 1);
        break;
      case 'shen_zhaoyun':
        use('sha');
        for (let i = 2; i <= 7; i++) {
          expect(completed).toBe(false);
          skill('qijin', i);
        }
        break;
      case 'mo_zhaoyun':
        use('juedou');
        pass();
        skill('suoming', 1);
        expect(human().awakened).toBe(true);
        expect(human().myth.preyId).toBeUndefined();
        break;
      case 'shen_lubu':
        skill('tianzheng', 1);
        expect(state.players[1].hp).toBe(1);
        break;
      case 'mo_lubu':
        skill('bengshan');
        end();
        break;
      case 'shen_zhugeliang':
        skill('gaitian');
        expect(completed).toBe(false);
        use('sha');
        expect(state.players[2].hp).toBe(state.players[2].maxHp - 3);
        break;
      case 'mo_zhugeliang':
        skill('kuilei', 1, 0);
        pass();
        expect(state.players[1].hp).toBe(state.players[1].maxHp - 1);
        break;
      case 'shen_zhenji':
        skill('lingxi', 4);
        skill('yichao', 1, 4);
        expect(state.players[4].hp).toBe(3);
        break;
      case 'mo_zhenji':
        skill('xuanchao', 1, 2);
        end();
        expect(human().myth.devoured).toBe(2);
        break;
      case 'shen_xiaoqiao':
        use('juedou');
        pass();
        use('sha');
        expect(state.players[1].hp).toBe(2);
        break;
      case 'mo_xiaoqiao':
        skill('dieyu', 1);
        end();
        expect(state.dreamSeat).toBe(1);
        use('sha');
        break;
    }
    expect(completed).toBe(true);
    expect(seen.has(lessons[id].goal), [...seen].join(',')).toBe(true);
    for (let i = 0; !state.winner && i < 3000; i++) act(computeAiAction(state));
    expect(state.winner).toBeTruthy();
  });
});
