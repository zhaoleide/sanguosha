import type { Difficulty, GameState, HeroId, PlayerState as Player } from './types';

export const levels: Record<Difficulty, { name: string; hint: string }> = {
  casual: { name: '入门', hint: '看准眼前目标就出牌，少用连招，适合熟悉武将。' },
  standard: { name: '标准', hint: '记得谁出手相助或相攻，会协防、追击和判断身份。' },
  expert: { name: '军师', hint: '先拆防再集火，估算连环伤害、留牌救援，随战况改变策略。' },
};

const styles = {
  fierce: { name: '骁勇', hint: '偏爱追击残血，有仇必报。', kind: 'fierce' },
  kind: { name: '仁厚', hint: '重视恩情，优先救助危在旦夕的同伴。', kind: 'kind' },
  wary: { name: '沉稳', hint: '量力出击，珍惜手里的防御和回复牌。', kind: 'wary' },
  cunning: { name: '善谋', hint: '优先压制手牌多、装备强的对手。', kind: 'cunning' },
} as const;

export function temperament(hero: HeroId) {
  switch (hero) {
    case 'lubu':
    case 'lvlingqi':
    case 'mo_lubu':
    case 'shen_lubu':
    case 'mo_zhaoyun':
    case 'zhangfei':
    case 'zhurong':
    case 'machao':
    case 'ganning':
    case 'xiahoudun':
    case 'guanyinping':
    case 'sunce':
    case 'dongzhuo':
    case 'zhaoyun':
    case 'shen_zhaoyun':
      return styles.fierce;
    case 'liubei':
    case 'huatuo':
    case 'xingcai':
    case 'guanyu':
    case 'shen_diaochan':
    case 'shen_xiaoqiao':
    case 'shen_zhenji':
    case 'bulianshi':
    case 'caojie':
    case 'caiwenji':
    case 'sunshangxiang':
      return styles.kind;
    case 'diaochan':
    case 'mo_diaochan':
    case 'mo_xiaoqiao':
    case 'mo_zhenji':
    case 'hetaihou':
    case 'zhugeliang':
    case 'mo_zhugeliang':
    case 'shen_zhugeliang':
    case 'simayi':
    case 'guojia':
    case 'caocao':
    case 'zhangliao':
    case 'sunluban':
    case 'zhouyu':
    case 'xunyu':
    case 'zhangjiao':
      return styles.cunning;
    default:
      return styles.wary;
  }
}

// Remember public acts only. Decay by elapsed rounds instead of re-writing
// every pair each turn. The map is copy-on-write, including each entry.
export function recollection(state: GameState, observer: Player, actor: Player) {
  const entry = state.deeds?.[observer.id + '/' + actor.id];
  if (!entry) return 0;
  const amount = Math.abs(entry.value) - 9 * Math.max(0, state.round - entry.round);
  return amount > 0 ? Math.sign(entry.value) * amount : 0;
}
export function remember(state: GameState, observer: Player, actor: Player, kind: 'attack' | 'help') {
  const next = recollection(state, observer, actor) + (kind === 'attack' ? -22 : 27);
  state.deeds = {
    ...state.deeds,
    [observer.id + '/' + actor.id]: { round: state.round, value: Math.min(58, Math.max(-58, next)) },
  };
}

export function affinity(state: GameState, observer: Player, actor: Player) {
  if (state.difficulty === 'casual') return 0;
  const value = recollection(state, observer, actor);
  const style = temperament(observer.heroId).kind;
  const strong = (style === 'fierce' && value < 0) || (style === 'kind' && value > 0);
  return Math.round(value * (strong ? 0.92 : style === 'cunning' ? 0.38 : 0.66));
}

export function publicStrength(p: Player) {
  const gear = Object.values(p.equips).filter(Boolean).length;
  return (
    Math.max(0, p.hp) * 3 +
    Math.min(6, p.hand.length) +
    p.shield * 2 +
    gear * 2 -
    p.judges.length * 2 -
    (p.faceDown ? 3 : 0)
  );
}

export function rebelsGone(state: GameState) {
  const out = state.players.filter((p) => !p.alive && p.roleRevealed && p.role === 'rebel').length;
  return out >= (state.players.length === 8 ? 4 : 2);
}

export function courtSuspect(state: GameState, actor: Player) {
  let highest = -Infinity;
  let suspect: Player | undefined;
  for (const p of state.players) {
    if (!p.alive || p.role === 'monarch' || p === actor) continue;
    // After all rebels have fallen, prefer the least trusted courtier with
    // recent public attacks. Even apparently loyal players could be bluffing.
    const attacks = state.players.reduce(
      (sum, t) => sum + (t.alive ? Math.max(0, -recollection(state, t, p)) : 0),
      0
    );
    const score = p.monarchHostility + 2 * attacks + publicStrength(p) / 20;
    if (score > highest) {
      highest = score;
      suspect = p;
    }
  }
  return suspect;
}

export function renegadePlan(state: GameState, spy: Player) {
  const living = state.players.filter((p) => p.alive);
  if (living.length <= 2) return 'duel';
  // Count only the identities announced on death. A court that believes
  // everyone to be loyal still has to contend with us after the last rebel.
  if (rebelsGone(state)) return 'cleanup';
  const monarch = living.find((p) => p.role === 'monarch');
  if (!monarch || monarch.hp <= 2) return 'support';
  if (state.difficulty === 'casual') return 'mask';
  let crown = publicStrength(monarch),
    rebels = 0,
    declared = 0;
  for (const p of living) {
    if (p === monarch || p.id === spy.id) continue;
    if (p.monarchHostility >= 25) rebels += publicStrength(p);
    if (p.monarchHostility <= -25) {
      crown += publicStrength(p);
      declared++;
    }
  }
  if (declared && crown > rebels + 5) return 'balance';
  if (rebels > crown + 4) return 'support';
  return 'mask';
}
