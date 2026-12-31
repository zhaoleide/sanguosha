import { buildDeck } from './cards';
import { createGame } from './gameEngine';
import { HEROES } from './heroes';
import { MYTHS } from './myths';
import { spearCount } from './mythState';
import type { CardInstance, CardName, GameEvent, GameState, HeroId, Suit } from './types';

export type MythId = keyof typeof MYTHS;
export const isMyth = (id: HeroId): id is MythId => Object.hasOwn(MYTHS, id);

export const lessons: Record<MythId, { title: string; steps: string[]; counter: string; goal: string }> = {
  shen_diaochan: {
    title: '月下回生', goal: 'suyue',
    steps: ['你仅余一点体力。发动分辉，弃牌照自己。', '结束出牌。张飞酒杀时不闪，看月盾破碎、满月回溯。'],
    counter: '满月只回溯一次致命伤害。直接流失体力能绕开月镜。',
  },
  mo_diaochan: {
    title: '镜中双生', goal: 'tongming',
    steps: ['对张飞和关羽发动血镜。留意两人各自的选择。', '缔结同命后，对张飞出杀。看另一人身上的血契如何破碎。'],
    counter: '先献牌保住体力。契约期间可用护盾或闪回避伤害，等魔貂蝉下回合自动解契。',
  },
  shen_zhaoyun: {
    title: '七入长坂', goal: 'qijin',
    steps: ['八人演武。用手里的杀攻入第一席。', '连续发动七进，每次选一张黑牌和一名新目标，试着走遍七席。'],
    counter: '七进无法重复突入同一席。仁王盾能挡住黑牌转出的雷杀，转化前削减他的手牌也有效。',
  },
  mo_zhaoyun: {
    title: '白骨索命', goal: 'suoming',
    steps: ['仅余一点体力，向张飞发起决斗。张飞出杀后放弃响应。', '骨龙觉醒时锁定张飞。发动索命，再用一张手牌出杀，击中他来解契。'],
    counter: '被锁定后留好闪。骨龙若到期限还没追猎成功，将流失两点体力。',
  },
  shen_lubu: {
    title: '六臂破军', goal: 'tianzheng',
    steps: ['你已积满六点战意。发动天征，只选张飞，集中三轮攻势。', '观察狮甲、兵刃和手牌依次被破。也可重试，选择三人分摊雷击。'],
    counter: '连环会传雷。趁神吕布施展天征后暂时无法蓄战意时反攻。',
  },
  mo_lubu: {
    title: '烽火连城', goal: 'yuhuo',
    steps: ['发动崩山，弃掉手牌，点燃相邻两席。', '结束出牌。张飞没有红牌可灭火，观察火种传往下一席。'],
    counter: '留一张红色手牌灭火。狱火沿座次传播，也可能烧回魔吕布身上。',
  },
  shen_zhugeliang: {
    title: '火借东风', goal: 'gaitian',
    steps: ['发动改天，选择两颗红星，令东风笼罩全场。', '用普通杀攻击穿藤甲的张飞，观察火势如何沿铁索传导。'],
    counter: '东风也能为对手助战。雷劫时设法造成伤害，大雾时雷电仍有效。',
  },
  mo_zhugeliang: {
    title: '一线替命', goal: 'xuansi',
    steps: ['发动傀儡，选张飞出杀，再选你自己受击。', '不出闪。张飞无红牌割线，只能替你承受自己这一刀。'],
    counter: '先留红牌割线。也可以先用小伤害消耗牵丝，再打出重击。',
  },
  shen_zhenji: {
    title: '洛水倒流', goal: 'yichao',
    steps: ['发动灵汐，替仅余一点体力的刘备解除连环、洗去判定牌。', '发动移潮，先选张飞，再选刘备，让两点体力随潮水回流。'],
    counter: '减少连环与延时锦囊，避免给洛水提供潮汐。护盾无法抵消移潮的体力流失。',
  },
  mo_zhenji: {
    title: '沉月夺命', goal: 'chenyuan',
    steps: ['发动玄潮，选择张飞和关羽。两人手牌都不足两张。', '直接结束出牌，观察两人准备阶段的体力上限变化。'],
    counter: '在准备阶段前解除连环，或保留两张手牌求生。沉渊在摸牌前结算。',
  },
  shen_xiaoqiao: {
    title: '火中生凤', goal: 'fengyu',
    steps: ['向张飞发起决斗，张飞出杀后放弃响应。', '涅槃重生后向张飞出杀，凤羽会再唤来一次火杀追击。'],
    counter: '持羽者第一次出杀会引来火凤。留好第二张闪，或在他动手前拆掉进攻牌。',
  },
  mo_xiaoqiao: {
    title: '偷一夜春秋', goal: 'youmeng',
    steps: ['发动蝶狱，以黑色高点牌和张飞拼点，令他入梦。', '结束出牌。张飞翻回正面时，你接管他的出牌阶段，试试再出一张杀。'],
    counter: '拼点同点守方胜。也可提前翻回正面，阻止魔小乔窃取出牌阶段。',
  },
};

// Judge outcomes from actual resolution, never just a button press. This
// observer has no authority over combat, card order or the victory condition.
export function lessonReached(state: GameState, events: GameEvent[]) {
  const p = state.players[0];
  const id = p.heroId;
  if (!state.practice || !isMyth(id)) return false;
  const invoked = events.some(e => e.type === 'SKILL_CUTIN' && e.actorId === p.id && e.skillId === lessons[id].goal);
  const damaged = (seat: number, element: 'fire' | 'normal') => events.some(e =>
    e.type === 'DAMAGE' && !e.isHpLoss && e.element === element && e.targetId === state.players[seat].id);
  switch (id) {
    case 'shen_zhaoyun': return spearCount(p) === 7;
    case 'mo_zhaoyun': return invoked && p.awakened && !p.myth.preyId && events.some(e => e.type === 'HEAL' && e.targetId === p.id);
    case 'shen_zhugeliang': return p.myth.sky === 'wind' && damaged(1, 'fire') && damaged(2, 'fire');
    case 'mo_zhugeliang': return invoked && damaged(1, 'normal');
    case 'shen_zhenji': return invoked && state.players[4].hp >= 3;
    case 'mo_zhenji': return p.myth.devoured === 2;
    case 'mo_xiaoqiao': return invoked && state.dreamSeat !== undefined;
    default: return invoked;
  }
}

// Fixed positions, not a separate ruleset. Use only real cards from the
// expanded deck, without changing the player's last ordinary match settings.
export function createPractice(hero: MythId) {
  let seed = 193;
  const rng = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const seatCount = hero === 'shen_zhaoyun' ? 8 : 5;
  const { state } = createGame({ humanHeroId: hero, preferredRole: 'monarch', seatCount, edition: 'expanded', rng });
  const heroes: HeroId[] = [hero, 'zhangfei', 'guanyu', 'machao', 'liubei', 'sunquan', 'zhouyu', 'huangyueying'];
  const roles = ['monarch', 'rebel', 'rebel', 'renegade', 'loyalist', 'rebel', 'rebel', 'loyalist'] as const;
  state.players.forEach((p, i) => {
    p.heroId = heroes[i];
    p.role = roles[i];
    p.hp = p.maxHp = HEROES[p.heroId].maxHp + Number(!i);
    p.hand = [];
    p.stars = [];
    p.rage = 0;
    p.turnUses = {};
    p.myth = {};
  });
  const [p, foe, next, , ally] = state.players;
  const deck = state.drawPile = buildDeck(rng, 'expanded');
  const pull = (name: CardName, suit?: Suit, rank?: number) => {
    const i = deck.findIndex(c => c.name === name && (!suit || c.suit === suit) && (!rank || c.rank === rank));
    if (i < 0) throw new Error('Missing practice card ' + name);
    return deck.splice(i, 1)[0];
  };
  const front = (...cards: CardInstance[]) => deck.unshift(...cards);
  switch (hero) {
    case 'shen_diaochan':
      p.hp = 1;
      p.hand = [pull('guohe')];
      foe.hand = [pull('jiu'), pull('sha')];
      front(pull('shan'), pull('shan'));
      break;
    case 'mo_diaochan':
      p.hand = [pull('sha')];
      next.hand = [pull('guohe')];
      break;
    case 'shen_zhaoyun':
      p.hand = [pull('sha'), pull('guohe'), pull('guohe'), pull('jiu', 'club'), pull('tiesuo'), pull('bingliang'), pull('tiesuo')];
      break;
    case 'mo_zhaoyun':
    case 'shen_xiaoqiao':
      p.hp = 1;
      p.hand = [pull('juedou')];
      foe.hand = [pull('sha')];
      front(pull('sha'), pull('shan'));
      break;
    case 'shen_lubu':
      p.rage = 6;
      foe.equips.armor = pull('silver_lion');
      foe.equips.weapon = pull('guding_blade');
      foe.hand = [pull('sha')];
      break;
    case 'mo_lubu':
      p.hand = [pull('sha')];
      ally.hand = [pull('shan')];
      front(pull('shan'), pull('shan'));
      break;
    case 'shen_zhugeliang':
      p.stars = [pull('tao'), pull('shan'), pull('wuzhong'), pull('guohe'), pull('guohe'), pull('tiesuo'), pull('bingliang')];
      p.hand = [pull('sha')];
      foe.equips.armor = pull('rattan');
      foe.chained = next.chained = true;
      break;
    case 'mo_zhugeliang':
      p.hand = [pull('guohe')];
      foe.hand = [pull('sha')];
      break;
    case 'shen_zhenji':
      p.myth.tide = 1;
      p.hand = [pull('shan')];
      ally.hp = 1;
      ally.chained = true;
      ally.judges = [pull('lebusishu')];
      break;
    case 'mo_zhenji':
      p.hand = [pull('sha')];
      front(pull('shan'), pull('shan'), pull('shan'), pull('shan'));
      break;
    case 'mo_xiaoqiao':
      p.hand = [pull('guohe', 'spade', 12)];
      foe.hand = [pull('sha', 'spade')];
      front(pull('sha'), pull('shan'));
      break;
  }
  state.practice = true;
  state.logs = [{ text: '试招 · ' + lessons[hero].title + '。' + lessons[hero].steps.join(''), round: 1,
    tone: 'highlight', id: 'lesson' }];
  return { state, events: [] };
}
