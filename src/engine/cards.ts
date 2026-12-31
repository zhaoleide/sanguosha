import { CardInstance, CardMetadata, CardName, Suit } from './types';

export const SUIT_SYMBOL: Record<Suit, string> = {
  spade: '♠',
  heart: '♥',
  club: '♣',
  diamond: '♦',
};

export const SUIT_LABEL: Record<Suit, string> = {
  spade: '黑桃',
  heart: '红桃',
  club: '梅花',
  diamond: '方片',
};

export function isRedSuit(suit: Suit): boolean {
  return suit === 'heart' || suit === 'diamond';
}

export function isBlackSuit(suit: Suit): boolean {
  return suit === 'spade' || suit === 'club';
}

export function isShaCard(name: CardName): boolean {
  return name === 'sha' || name === 'fire_sha' || name === 'thunder_sha';
}

export function formatRank(rank: number): string {
  if (rank === 1) return 'A';
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  return String(rank);
}

export const CARD_META: Record<CardName, CardMetadata> = {
  sha: {
    name: 'sha',
    title: '杀',
    category: 'basic',
    element: 'normal',
    description: '对攻击范围内一名角色造成1点伤害（每回合限用一次）。',
    accentColor: '#ef4444',
    glyph: '⚔',
  },
  fire_sha: {
    name: 'fire_sha',
    title: '火杀',
    category: 'basic',
    element: 'fire',
    description: '对攻击范围内一名角色造成1点火焰伤害。',
    accentColor: '#f97316',
    glyph: '🔥',
  },
  thunder_sha: {
    name: 'thunder_sha',
    title: '雷杀',
    category: 'basic',
    element: 'thunder',
    description: '对攻击范围内一名角色造成1点雷电伤害。',
    accentColor: '#a855f7',
    glyph: '⚡',
  },
  shan: {
    name: 'shan',
    title: '闪',
    category: 'basic',
    description: '抵消对你生效的一张【杀】或【万箭齐发】。',
    accentColor: '#38bdf8',
    glyph: '🛡',
  },
  tao: {
    name: 'tao',
    title: '桃',
    category: 'basic',
    description: '出牌阶段回复1点体力；或在任意角色濒死时令其回复1点体力。',
    accentColor: '#f43f5e',
    glyph: '🍑',
  },
  jiu: {
    name: 'jiu',
    title: '酒',
    category: 'basic',
    description: '出牌阶段限一次，令本回合下一张【杀】伤害+1；或自身濒死时回复1点体力。',
    accentColor: '#eab308',
    glyph: '🍶',
  },
  wuzhong: {
    name: 'wuzhong',
    title: '无中生有',
    category: 'trick',
    description: '对自己使用，立即摸两张牌。',
    accentColor: '#22d3ee',
    glyph: '✦',
  },
  guohe: {
    name: 'guohe',
    title: '过河拆桥',
    category: 'trick',
    description: '弃置任意一名有牌的其他角色区域内的一张牌。',
    accentColor: '#f59e0b',
    glyph: '⛓',
  },
  shunshou: {
    name: 'shunshou',
    title: '顺手牵羊',
    category: 'trick',
    description: '获得距离为1且有牌的一名其他角色区域内的一张牌。',
    accentColor: '#14b8a6',
    glyph: '🫳',
  },
  juedou: {
    name: 'juedou',
    title: '决斗',
    category: 'trick',
    description: '由目标开始轮流打出【杀】，先不出【杀】的一方受到对方1点伤害。',
    accentColor: '#dc2626',
    glyph: '⚔',
  },
  nanman: {
    name: 'nanman',
    title: '南蛮入侵',
    category: 'trick',
    description: '所有其他角色需依次打出一张【杀】，否则受到你造成的1点伤害。',
    accentColor: '#d97706',
    glyph: '🐘',
  },
  wanjian: {
    name: 'wanjian',
    title: '万箭齐发',
    category: 'trick',
    description: '所有其他角色需依次打出一张【闪】，否则受到你造成的1点伤害。',
    accentColor: '#06b6d4',
    glyph: '🏹',
  },
  taoyuan: {
    name: 'taoyuan',
    title: '桃园结义',
    category: 'trick',
    description: '所有已受伤的存活角色依次回复1点体力。',
    accentColor: '#10b981',
    glyph: '🌸',
  },
  wuxie: {
    name: 'wuxie',
    title: '无懈可击',
    category: 'trick',
    description: '在一张锦囊牌对一名目标生效前，抵消该锦囊对其产生的效果。',
    accentColor: '#6366f1',
    glyph: '✧',
  },
  lebusishu: {
    name: 'lebusishu',
    title: '乐不思蜀',
    category: 'delayed_trick',
    description: '置入其他角色判定区；其判定阶段若结果不为红桃，跳过出牌阶段。',
    accentColor: '#ec4899',
    glyph: '🏮',
  },
  bingliang: {
    name: 'bingliang',
    title: '兵粮寸断',
    category: 'delayed_trick',
    description: '对距离1的其他角色使用；其判定阶段若结果不为梅花，跳过摸牌阶段。',
    accentColor: '#84cc16',
    glyph: '🌾',
  },
  zhuge_crossbow: {
    name: 'zhuge_crossbow',
    title: '诸葛连弩',
    category: 'equip',
    equipSlot: 'weapon',
    weaponRange: 1,
    description: '武器（范围1）：出牌阶段你可以使用任意张【杀】。',
    accentColor: '#eab308',
    glyph: '弩',
  },
  qinggang_sword: {
    name: 'qinggang_sword',
    title: '青釭剑',
    category: 'equip',
    equipSlot: 'weapon',
    weaponRange: 2,
    description: '武器（范围2）：锁定技，你使用【杀】无视目标防具。',
    accentColor: '#38bdf8',
    glyph: '剑',
  },
  guding_blade: {
    name: 'guding_blade',
    title: '古锭刀',
    category: 'equip',
    equipSlot: 'weapon',
    weaponRange: 2,
    description: '武器（范围2）：锁定技，你的【杀】命中没有手牌的目标时伤害+1。',
    accentColor: '#f97316',
    glyph: '刀',
  },
  green_dragon_blade: {
    name: 'green_dragon_blade',
    title: '青龙偃月刀',
    category: 'equip',
    equipSlot: 'weapon',
    weaponRange: 3,
    description: '武器（范围3）：当你使用的【杀】被抵消时，可立即对其再使用一张【杀】。',
    accentColor: '#10b981',
    glyph: '偃',
  },
  kylin_bow: {
    name: 'kylin_bow',
    title: '麒麟弓',
    category: 'equip',
    equipSlot: 'weapon',
    weaponRange: 5,
    description: '武器（范围5）：你的【杀】造成伤害后，可弃置目标装备区里的一匹坐骑。',
    accentColor: '#f59e0b',
    glyph: '弓',
  },
  eight_trigrams: {
    name: 'eight_trigrams',
    title: '八卦阵',
    category: 'equip',
    equipSlot: 'armor',
    description: '防具：需使用或打出【闪】时可进行判定，若为红色则视为使用或打出了【闪】。',
    accentColor: '#2dd4bf',
    glyph: '卦',
  },
  renwang_shield: {
    name: 'renwang_shield',
    title: '仁王盾',
    category: 'equip',
    equipSlot: 'armor',
    description: '防具：锁定技，黑色的【杀】对你无效。',
    accentColor: '#94a3b8',
    glyph: '盾',
  },
  silver_lion: {
    name: 'silver_lion',
    title: '白银狮子',
    category: 'equip',
    equipSlot: 'armor',
    description: '防具：单次受到的伤害至多为1点；失去装备区里的此牌时回复1点体力。',
    accentColor: '#e2e8f0',
    glyph: '狮',
  },
  jueying: {
    name: 'jueying',
    title: '绝影 (+1)',
    category: 'equip',
    equipSlot: 'plusHorse',
    description: '防御坐骑：其他角色计算与你的距离+1。',
    accentColor: '#60a5fa',
    glyph: '+1',
  },
  dilu: {
    name: 'dilu',
    title: '的卢 (+1)',
    category: 'equip',
    equipSlot: 'plusHorse',
    description: '防御坐骑：其他角色计算与你的距离+1。',
    accentColor: '#818cf8',
    glyph: '+1',
  },
  chitu: {
    name: 'chitu',
    title: '赤兔 (-1)',
    category: 'equip',
    equipSlot: 'minusHorse',
    description: '进攻坐骑：你计算与其他角色的距离-1。',
    accentColor: '#f43f5e',
    glyph: '-1',
  },
  zixing: {
    name: 'zixing',
    title: '紫骍 (-1)',
    category: 'equip',
    equipSlot: 'minusHorse',
    description: '进攻坐骑：你计算与其他角色的距离-1。',
    accentColor: '#c084fc',
    glyph: '-1',
  },
};

type DeckRecipe = Array<[CardName, Suit, number[]]>;

const DECK_RECIPE: DeckRecipe = [
  // Basic: 30 Sha (20 normal, 5 fire, 5 thunder), 18 Shan, 10 Tao, 5 Jiu = 63
  ['sha', 'spade', [7, 8, 8, 9, 9, 10, 10]],
  ['sha', 'club', [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]],
  ['sha', 'heart', [10, 10, 11]],
  ['fire_sha', 'heart', [4, 7, 10]],
  ['fire_sha', 'diamond', [4, 5]],
  ['thunder_sha', 'spade', [4, 5, 6]],
  ['thunder_sha', 'club', [5, 6]],
  ['shan', 'heart', [2, 2, 8, 9, 11, 12, 13]],
  ['shan', 'diamond', [2, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]],
  ['tao', 'heart', [3, 4, 6, 7, 8, 9, 12]],
  ['tao', 'diamond', [2, 3, 12]],
  ['jiu', 'spade', [3, 9]],
  ['jiu', 'club', [3, 9]],
  ['jiu', 'diamond', [9]],

  // Tricks: 4 Wuzhong, 5 Guohe, 5 Shunshou, 3 Juedou, 3 Nanman, 2 Wanjian, 1 Taoyuan, 5 Wuxie, 3 Lebusishu, 2 Bingliang = 33
  ['wuzhong', 'heart', [7, 8, 9, 11]],
  ['guohe', 'spade', [3, 4, 12]],
  ['guohe', 'club', [3, 4]],
  ['shunshou', 'spade', [3, 4, 11]],
  ['shunshou', 'diamond', [3, 4]],
  ['juedou', 'spade', [1]],
  ['juedou', 'club', [1]],
  ['juedou', 'diamond', [1]],
  ['nanman', 'spade', [7, 13]],
  ['nanman', 'club', [7]],
  ['wanjian', 'heart', [1, 1]],
  ['taoyuan', 'heart', [1]],
  ['wuxie', 'spade', [11, 13]],
  ['wuxie', 'club', [12, 13]],
  ['wuxie', 'diamond', [12]],
  ['lebusishu', 'spade', [6]],
  ['lebusishu', 'club', [6]],
  ['lebusishu', 'heart', [6]],
  ['bingliang', 'spade', [10]],
  ['bingliang', 'club', [4]],

  // Equipment: 12
  ['zhuge_crossbow', 'club', [1]],
  ['zhuge_crossbow', 'diamond', [1]],
  ['qinggang_sword', 'spade', [6]],
  ['guding_blade', 'spade', [1]],
  ['green_dragon_blade', 'spade', [5]],
  ['kylin_bow', 'heart', [5]],
  ['eight_trigrams', 'spade', [2]],
  ['renwang_shield', 'club', [2]],
  ['silver_lion', 'club', [1]],
  ['jueying', 'spade', [5]],
  ['dilu', 'club', [5]],
  ['chitu', 'heart', [5]],
  ['zixing', 'diamond', [13]],
];

export function buildDeck(rng: () => number = Math.random): CardInstance[] {
  const deck: CardInstance[] = [];
  let seq = 1;
  for (const [name, suit, ranks] of DECK_RECIPE) {
    for (const rank of ranks) {
      deck.push({
        id: `c_${seq++}`,
        name,
        suit,
        rank,
      });
    }
  }
  return shuffleArray(deck, rng);
}

export function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}
