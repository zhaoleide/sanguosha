import { CardInstance, CardMetadata, CardName, DeckEdition, Suit } from './types';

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
  wugu: {
    name: 'wugu', title: '五谷丰登', category: 'trick',
    description: '依存活人数亮出等量牌。从你开始，每人依次选择一张，余牌弃置。',
    accentColor: '#d59829', glyph: '五',
  },
  jiedao: {
    name: 'jiedao', title: '借刀杀人', category: 'trick',
    description: '选择一名有武器的其他角色，再指定其攻击范围内的一名目标。前者须对后者使用【杀】，否则将武器交给你。',
    accentColor: '#d75a4f', glyph: '借',
  },
  huogong: {
    name: 'huogong', title: '火攻', category: 'trick', element: 'fire',
    description: '令一名有手牌的角色展示一张手牌。你可以弃置一张同花色的手牌，对其造成1点火焰伤害。',
    accentColor: '#fd6431', glyph: '焰',
  },
  tiesuo: {
    name: 'tiesuo', title: '铁索连环', category: 'trick',
    description: '令一至两名角色依次切换连环状态。受到属性伤害时会解除连环，并向其他连环角色传导。也可不选目标，重铸摸一张牌。',
    accentColor: '#638ca6', glyph: '锁',
  },
  shandian: {
    name: 'shandian', title: '闪电', category: 'delayed_trick', element: 'thunder',
    description: '置入自己的判定区。若判定为黑桃2至9，受到3点无来源的雷电伤害，否则传给下一个判定区没有闪电的角色。',
    accentColor: '#8751ea', glyph: '雷',
  },
  serpent_spear: {
    name: 'serpent_spear', title: '丈八蛇矛', category: 'equip', equipSlot: 'weapon', weaponRange: 3,
    description: '武器（范围3）可以将两张手牌当一张普通【杀】使用或打出。',
    accentColor: '#529886', glyph: '矛',
  },
  stone_axe: {
    name: 'stone_axe', title: '贯石斧', category: 'equip', equipSlot: 'weapon', weaponRange: 3,
    description: '武器（范围3）你的【杀】被闪避后，可以弃两张其他手牌或装备，使这张【杀】仍然命中。',
    accentColor: '#bf7830', glyph: '斧',
  },
  sky_halberd: {
    name: 'sky_halberd', title: '方天画戟', category: 'equip', equipSlot: 'weapon', weaponRange: 4,
    description: '武器（范围4）若使用的【杀】是你的最后一张手牌，可指定至多三个目标。',
    accentColor: '#f47454', glyph: '戟',
  },
  vermilion_fan: {
    name: 'vermilion_fan', title: '朱雀羽扇', category: 'equip', equipSlot: 'weapon', weaponRange: 4,
    description: '武器（范围4）可以将普通【杀】当【火杀】使用。',
    accentColor: '#eb4624', glyph: '扇',
  },
  twin_swords: {
    name: 'twin_swords', title: '雌雄双股剑', category: 'equip', equipSlot: 'weapon', weaponRange: 2,
    description: '武器（范围2）使用【杀】指定异性目标时，目标选择弃一张手牌或令你摸一张牌。',
    accentColor: '#d13f66', glyph: '双',
  },
  ice_sword: {
    name: 'ice_sword', title: '寒冰剑', category: 'equip', equipSlot: 'weapon', weaponRange: 2,
    description: '武器（范围2）当你的【杀】将对有手牌或装备的目标造成伤害时，可以防止此伤害，依次弃置其至多两张手牌或装备。',
    accentColor: '#328ecc', glyph: '冰',
  },
  rattan: {
    name: 'rattan', title: '藤甲', category: 'equip', equipSlot: 'armor',
    description: '普通【杀】、【南蛮入侵】和【万箭齐发】对你无效。你受到的火焰伤害增加1点。',
    accentColor: '#bf8332', glyph: '藤',
  },
  dayuan: {
    name: 'dayuan', title: '大宛 (-1)', category: 'equip', equipSlot: 'minusHorse',
    description: '你计算与其他角色的距离减少1。',
    accentColor: '#b35932', glyph: '-1',
  },
  zhuahuang: {
    name: 'zhuahuang', title: '爪黄飞电 (+1)', category: 'equip', equipSlot: 'plusHorse',
    description: '其他角色计算与你的距离增加1。',
    accentColor: '#c89626', glyph: '+1',
  },
  hualiu: {
    name: 'hualiu', title: '骅骝 (+1)', category: 'equip', equipSlot: 'plusHorse',
    description: '其他角色计算与你的距离增加1。',
    accentColor: '#825ec8', glyph: '+1',
  },
  wooden_ox: {
    name: 'wooden_ox', title: '木牛流马', category: 'equip', equipSlot: 'treasure',
    description: '出牌阶段限一次，将一张手牌扣置于此宝物下，之后可将宝物连同储牌移交他人。装备者可以使用或打出储牌。离开装备区时弃置储牌。',
    accentColor: '#ab7518', glyph: '辎',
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

  // Equipment: 13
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

// 52 extra cards. The first 109 keep their IDs for existing five-seat games.
const CAMPAIGN: DeckRecipe = [
  ['sha', 'club', [7, 8, 9, 10]], ['sha', 'spade', [8, 9, 10]],
  ['fire_sha', 'diamond', [4, 5]], ['thunder_sha', 'spade', [6, 7]],
  ['shan', 'diamond', [6, 7, 8, 10]], ['shan', 'heart', [9, 11]],
  ['tao', 'heart', [3, 5]], ['tao', 'diamond', [12]], ['jiu', 'club', [9]],
  ['wuxie', 'club', [13]], ['wuxie', 'heart', [12]], ['guohe', 'spade', [12]], ['juedou', 'club', [1]],
  ['wugu', 'heart', [3, 4]], ['jiedao', 'club', [12, 13]],
  ['huogong', 'heart', [2, 3]], ['huogong', 'diamond', [12]],
  ['tiesuo', 'spade', [11, 12]], ['tiesuo', 'club', [10, 11, 12, 13]],
  ['shandian', 'spade', [1]], ['shandian', 'heart', [12]],
  ['serpent_spear', 'spade', [12]], ['stone_axe', 'diamond', [5]],
  ['sky_halberd', 'diamond', [12]], ['vermilion_fan', 'diamond', [1]],
  ['twin_swords', 'spade', [2]], ['ice_sword', 'spade', [2]],
  ['rattan', 'spade', [2]], ['rattan', 'club', [2]],
  ['dayuan', 'spade', [13]], ['zhuahuang', 'heart', [13]], ['hualiu', 'diamond', [13]],
  ['wooden_ox', 'diamond', [5]],
];

export function buildDeck(rng: () => number = Math.random, edition: DeckEdition = 'classic'): CardInstance[] {
  const deck: CardInstance[] = [];
  let seq = 1;
  for (const [name, suit, ranks] of (edition === 'classic' ? DECK_RECIPE : [...DECK_RECIPE, ...CAMPAIGN])) {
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
