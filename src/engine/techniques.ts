import { isRedSuit } from './cards';
import { HEROES } from './heroes';
import { transferAmount } from './mythState';
import {
  canPlayMoreSha, effectiveSuit, forcedTargets, getDistance, getOtherAlivePlayersInOrder,
  hasHero, hasKongchengImmunity, type EngineStepContext,
} from './rules';
import type { CardInstance, GameState, PlayerState, TechniqueAction, TechniqueId } from './types';

type Player = PlayerState;
type Selection = { cards: CardInstance[]; targets: Player[] };
export type Technique = { id: TechniqueId; title: string; choices: Selection[] };

function groups<T>(items: T[], min: number, max = min) {
  const sets: T[][] = [];
  function add(from: number, picked: T[]) {
    if (picked.length >= min) sets.push(picked);
    if (picked.length < max) {
      for (let i = from; i < items.length; i++) add(i + 1, [...picked, items[i]]);
    }
  }
  add(0, []);
  return sets;
}

// All three consumers (human picker, bot and action validator) share one list
// of complete legal selections. Ordered pairs preserve giver and victim roles.
export function techniques(state: GameState, p: Player): Technique[] {
  if (!p.alive || state.prompt?.type !== 'PLAY_PHASE' || state.prompt.playerId !== p.id) return [];
  const result: Technique[] = [];
  const others = getOtherAlivePlayersInOrder(state, p.id);
  const all = [p, ...others];
  const attackers = (a: Player) => forcedTargets(state, a.id);
  const red = (card: CardInstance) => isRedSuit(effectiveSuit(p, card));
  const hand = p.hand;
  const any = groups(hand, 1);
  const dark = groups(hand.filter(c => !red(c)), 1);
  const light = groups(hand.filter(red), 1);
  const loaded = others.filter(t => t.hand.length > 0);
  function add(id: TechniqueId, costs: CardInstance[][], targets: Player[][] = [[]], label?: string) {
    if (p.turnUses[id]) return;
    const choices = costs.flatMap(cards => targets.map(targets => ({ cards, targets })));
    if (choices.length) result.push({ id, title: label ?? HEROES[p.heroId].skills.find(s => s.id === id)!.name, choices });
  }
  if (p.equips.treasure?.name === 'wooden_ox') {
    add('wooden_ox', any, groups(others.filter(t => !t.equips.treasure), 0, 1), '木牛流马');
  }
  if (p.equips.weapon?.name === 'serpent_spear' && canPlayMoreSha(p)) {
    add('serpent_spear', groups(hand, 2), groups(others.filter(t => attackers(p).includes(t.id)), 1), '丈八蛇矛');
  }
  if (!hasHero(p, p.heroId)) return result;
  switch (p.heroId) {
    case 'liubei': add('rende', groups(hand, 1, 3), groups(others, 1)); break;
    case 'xingcai': add('hucheng', any, groups(all.filter(t => !t.shield), 1)); break;
    case 'simayi': add('guimou', any); break;
    case 'zhangliao': add('tuxi', any, groups(loaded, 1, 2)); break;
    case 'xunyu': add('quhu', any, groups(loaded.filter(t => t.hp >= p.hp), 1)); break;
    case 'caojie': add('huimin', any, groups(others.filter(t => t.hp < t.maxHp), 1)); break;
    case 'bulianshi':
      add('anxu', [[]], loaded.flatMap(a => all.filter(b => b.hand.length < a.hand.length).map(b => [a, b])));
      break;
    case 'sunluban': add('zenyan', dark, groups(others.filter(t => !t.silenced && !t.skillsLost), 1)); break;
    case 'yuanshao':
      add('luanji', groups(hand, 2).filter(([a, b]) => a.suit === b.suit));
      break;
    case 'zhangjiao': add('fulei', dark, groups(all, 1)); break;
    case 'hetaihou': add('zhendu', groups(hand, 2), groups(others, 1)); break;
    case 'zoushi': add('qingcheng', groups(hand, 2).filter(([a, b]) => red(a) === red(b)), groups(others, 1)); break;
    case 'shen_diaochan':
      add('fenhui', any, groups(p.limitedUsed || p.myth.moon === 2 ? others : all, 1));
      break;
    case 'mo_diaochan':
      if (p.hp > 1 && others.length) add('duopo', [[]], groups(others, Math.min(2, others.length)));
      break;
    case 'shen_zhaoyun':
      if (p.shaUsedCount > 0) {
        const fresh = attackers(p).filter(id => !p.turnUses['spear:' + id]);
        add('qijin', dark, groups(others.filter(t => fresh.includes(t.id)), 1));
      }
      break;
    case 'mo_zhaoyun':
      if (p.hp > 1) add('nilin', [[]]);
      if (p.myth.preyId) add('suoming', any, groups(others.filter(t => t.id === p.myth.preyId &&
        !hasKongchengImmunity(t)), 1));
      break;
    case 'shen_lubu':
      if (p.rage >= 3 && !p.turnUses.tianzheng) add('liubi', [[]], groups(others, 1, 3));
      if (p.rage === 6 && !p.turnUses.liubi) add('tianzheng', [[]], groups(others, 1, 3));
      break;
    case 'mo_lubu':
      if (others.some(t => getDistance(state, p.id, t.id) === 1)) add('bengshan', any);
      break;
    case 'shen_zhugeliang': {
      add('gaitian', groups(p.stars, 2));
      add('xingpan', p.stars.flatMap(star => hand.map(card => [star, card])));
      const choices = p.stars.flatMap(star => (red(star) ? all.filter(t => t.hp < t.maxHp) : others)
        .map(t => ({ cards: [star], targets: [t] })));
      if (choices.length && !p.turnUses.xingluo) result.push({ id: 'xingluo', title: '星落', choices });
      break;
    }
    case 'mo_zhugeliang':
      add('kuilei', dark, others.flatMap(a => all.filter(b => attackers(a).includes(b.id)).map(b => [a, b])));
      break;
    case 'shen_zhenji':
      add('lingxi', light, groups(all, 1, 2));
      add('yichao', [[]], all.flatMap(a => all.filter(b => transferAmount(p, a, b) > 0).map(b => [a, b])));
      break;
    case 'mo_zhenji': add('xuanchao', any, groups(others.filter(t => !t.chained), 1, 2)); break;
    case 'shen_xiaoqiao': add('chaoyang', light, groups(others, 1)); break;
    case 'mo_xiaoqiao':
      if (state.dreamSeat === undefined) add('dieyu', any, groups(loaded.filter(t => !t.faceDown && !t.myth.rested), 1));
      break;
  }
  return result;
}

export function techniqueAction(p: Player, skillId: TechniqueId, choice: Selection): TechniqueAction {
  return { type: 'USE_TECHNIQUE', skillId, playerId: p.id,
    cardIds: choice.cards.map(c => c.id), targetIds: choice.targets.map(t => t.id) };
}

export function selectionFor(ctx: EngineStepContext, p: Player, action: TechniqueAction) {
  const { skillId, cardIds, targetIds } = action;
  const ordered = skillId === 'anxu' || skillId === 'kuilei' || skillId === 'yichao';
  return techniques(ctx.state, p).find(skill => skill.id === skillId)?.choices.find(({ cards, targets }) =>
    cards.length === cardIds.length && cards.every(c => cardIds.includes(c.id)) &&
    targets.length === targetIds.length && targets.every((t, i) => ordered ? targetIds[i] === t.id : targetIds.includes(t.id)));
}
