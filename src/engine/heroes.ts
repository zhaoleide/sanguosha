import { EXPANSION } from './expansionHeroes';
import { MYTHS } from './myths';
import { Faction, HeroDef, HeroId, RoleId } from './types';

export const FACTION_META: Record<
  Faction,
  { label: string; color: string; bgTint: string; borderTint: string }
> = {
  shen: {
    label: '神', color: '#ffdc87',
    bgTint: 'rgba(255, 191, 66, 0.24)', borderTint: 'rgba(255, 216, 124, 0.8)',
  },
  mo: {
    label: '魔', color: '#f794ce',
    bgTint: 'rgba(192, 21, 93, 0.26)', borderTint: 'rgba(245, 74, 167, 0.78)',
  },
  wei: {
    label: '魏',
    color: '#60a5fa',
    bgTint: 'rgba(37, 99, 235, 0.22)',
    borderTint: 'rgba(96, 165, 250, 0.65)',
  },
  shu: {
    label: '蜀',
    color: '#34d399',
    bgTint: 'rgba(16, 185, 129, 0.22)',
    borderTint: 'rgba(52, 211, 153, 0.65)',
  },
  wu: {
    label: '吴',
    color: '#fb7185',
    bgTint: 'rgba(225, 29, 72, 0.22)',
    borderTint: 'rgba(251, 113, 133, 0.65)',
  },
  qun: {
    label: '群',
    color: '#fbbf24',
    bgTint: 'rgba(217, 119, 6, 0.22)',
    borderTint: 'rgba(251, 191, 36, 0.65)',
  },
};

export const ROLE_META: Record<
  RoleId,
  { label: string; short: string; color: string; goal: string }
> = {
  monarch: {
    label: '主公',
    short: '主',
    color: '#f59e0b',
    goal: '明置身份且体力上限+1，与忠臣合力剿灭所有反贼与内奸。',
  },
  loyalist: {
    label: '忠臣',
    short: '忠',
    color: '#fbbf24',
    goal: '竭力护卫主公，肃清全部反贼与内奸即可与主公共享胜利。',
  },
  rebel: {
    label: '反贼',
    short: '反',
    color: '#f43f5e',
    goal: '集火斩杀主公即可获胜；任意角色击杀反贼可立即摸三张牌。',
  },
  renegade: {
    label: '内奸',
    short: '内',
    color: '#38bdf8',
    goal: '控场平衡局势，先除反贼与忠臣，最后与主公单挑并击败主公独赢。',
  },
};

export const HEROES: Record<HeroId, HeroDef> = {
  // ==================== 魏 (5: 2男 3女) ====================
  caocao: {
    id: 'caocao',
    name: '曹操',
    epithet: '魏武挥鞭',
    faction: 'wei',
    maxHp: 4,
    gender: 'male',
    portrait: './assets/heroes/caocao.webp',
    accent: '#60a5fa',
    skills: [
      {
        id: 'jianxiong',
        name: '奸雄',
        description: '当你受到伤害后，可获得对你造成伤害的牌并摸一张牌。',
        quote: '宁教我负天下人，休教天下人负我！',
      },
      {
        id: 'hujia',
        name: '护驾',
        tag: '主公技',
        description: '当你需要使用或打出【闪】时，可令其他魏势力角色替你打出一张【闪】。',
        quote: '魏将何在？速来护驾！',
      },
    ],
  },
  guojia: {
    id: 'guojia',
    name: '郭嘉',
    epithet: '星陨鬼才',
    faction: 'wei',
    maxHp: 3,
    gender: 'male',
    portrait: './assets/heroes/guojia.webp',
    accent: '#818cf8',
    skills: [
      {
        id: 'tiandu',
        name: '天妒',
        description: '当你的判定牌生效后，你立即获得该判定牌。',
        quote: '天意如此，嘉亦奈何。',
      },
      {
        id: 'yiji',
        name: '遗计',
        description: '每当你受到1点伤害后，摸两张牌，并可将至多两张手牌交给一名其他角色。',
        quote: '以此残躯，为明公再献一策。',
      },
    ],
  },
  zhenji: {
    id: 'zhenji',
    name: '甄姬',
    epithet: '洛水惊鸿',
    faction: 'wei',
    maxHp: 3,
    gender: 'female',
    portrait: './assets/heroes/zhenji.webp',
    accent: '#38bdf8',
    skills: [
      {
        id: 'luoshen',
        name: '洛神',
        description: '准备阶段自动连续判定，每次结果为黑色的判定牌均收入手牌，直至翻出红色为止。',
        quote: '仿佛兮若轻云之蔽月，飘飖兮若流风之回雪。',
      },
      {
        id: 'qingguo',
        name: '倾国',
        tag: '转化技',
        description: '你可以将手牌中任意黑色的手牌当【闪】使用或打出。',
        quote: '凌波微步，罗袜生尘。',
      },
    ],
  },
  wangyi: {
    id: 'wangyi',
    name: '王异',
    epithet: '决意寒梅',
    faction: 'wei',
    maxHp: 3,
    gender: 'female',
    portrait: './assets/heroes/wangyi.webp',
    accent: '#93c5fd',
    skills: [
      {
        id: 'zhenlie',
        name: '贞烈',
        description: '当你受到伤害后，可立即弃置伤害来源区域内的一张牌。',
        quote: '忠贞不渝，宁死不屈！',
      },
      {
        id: 'miji',
        name: '秘计',
        description: '结束阶段，若你已受伤，立即摸等同于你已损失体力值的牌。',
        quote: '奇谋秘策，定教敌军有来无回。',
      },
    ],
  },
  zhangchunhua: {
    id: 'zhangchunhua',
    name: '张春华',
    epithet: '冥蝶绝情',
    faction: 'wei',
    maxHp: 3,
    gender: 'female',
    portrait: './assets/heroes/zhangchunhua.webp',
    accent: '#a78bfa',
    skills: [
      {
        id: 'jueqing',
        name: '绝情',
        tag: '锁定技',
        description: '你造成的伤害均视为体力流失（无视白银狮子减伤，且不触发奸雄、遗计等受伤技能）。',
        quote: '你的死活，与我何干？',
      },
      {
        id: 'shangshi',
        name: '伤逝',
        tag: '锁定技',
        description: '弃牌阶段外，当你的手牌数少于已损失的体力值时，立即将手牌补至已损失体力值。',
        quote: '无情者伤人，有情者自伤。',
      },
    ],
  },

  // ==================== 蜀 (5: 2男 3女) ====================
  zhaoyun: {
    id: 'zhaoyun',
    name: '赵云',
    epithet: '苍龙破阵',
    faction: 'shu',
    maxHp: 4,
    gender: 'male',
    portrait: './assets/heroes/zhaoyun.webp',
    accent: '#22d3ee',
    skills: [
      {
        id: 'longdan',
        name: '龙胆',
        tag: '转化技',
        description: '你可以将手牌中的【杀】当【闪】、【闪】当普通【杀】使用或打出。',
        quote: '一点寒芒先到，随后枪出如龙！',
      },
      {
        id: 'chongzhen',
        name: '冲阵',
        description: '每当你发动【龙胆】转化使用或打出一张牌时，立即摸一张牌（每回合限两次）。',
        quote: '七进七出，吾视百万曹军如无物！',
      },
    ],
  },
  zhugeliang: {
    id: 'zhugeliang',
    name: '诸葛亮',
    epithet: '卧龙观星',
    faction: 'shu',
    maxHp: 3,
    gender: 'male',
    portrait: './assets/heroes/zhugeliang.webp',
    accent: '#34d399',
    skills: [
      {
        id: 'guanxing',
        name: '观星',
        description: '准备阶段，你可观看牌堆顶至多五张牌，并以任意顺序置于牌堆顶或牌堆底。',
        quote: '观今夜天象，知天下大事。',
      },
      {
        id: 'kongcheng',
        name: '空城',
        tag: '锁定技',
        description: '当你没有手牌时，你不能成为【杀】或【决斗】的目标。',
        quote: '城门大开，汝敢入城一叙否？',
      },
    ],
  },
  huangyueying: {
    id: 'huangyueying',
    name: '黄月英',
    epithet: '奇巧玲珑',
    faction: 'shu',
    maxHp: 3,
    gender: 'female',
    portrait: './assets/heroes/huangyueying.webp',
    accent: '#fbbf24',
    skills: [
      {
        id: 'jizhi',
        name: '集智',
        description: '每当你使用或打出一张非延时锦囊牌时，立即摸一张牌。',
        quote: '哼，小试牛刀，机关天成！',
      },
      {
        id: 'qicai',
        name: '奇才',
        tag: '锁定技',
        description: '你使用任何锦囊牌（含【顺手牵羊】【兵粮寸断】）均无距离限制。',
        quote: '巧思妙算，千里之外亦在掌握。',
      },
    ],
  },
  zhurong: {
    id: 'zhurong',
    name: '祝融',
    epithet: '南荒火神',
    faction: 'shu',
    maxHp: 4,
    gender: 'female',
    portrait: './assets/heroes/zhurong.webp',
    accent: '#f97316',
    skills: [
      {
        id: 'juxiang',
        name: '巨象',
        tag: '锁定技',
        description: '【南蛮入侵】对你无效；其他角色使用的【南蛮入侵】结算完毕后，你获得之。',
        quote: '小小南蛮，也敢在火神面前放肆！',
      },
      {
        id: 'lieren',
        name: '烈刃',
        description: '每当你使用【杀】对目标造成伤害后，可立即夺取其区域内的一张牌。',
        quote: '亮出兵器吧，火焰会吞噬一切！',
      },
    ],
  },
  guanyinping: {
    id: 'guanyinping',
    name: '关银屏',
    epithet: '虎女凤鸣',
    faction: 'shu',
    maxHp: 4,
    gender: 'female',
    portrait: './assets/heroes/guanyinping.webp',
    accent: '#10b981',
    skills: [
      {
        id: 'xueji',
        name: '血祭',
        tag: '主动技',
        description: '出牌阶段限一次。弃一张红色手牌，对攻击范围内的目标各造成1点火伤，未濒死者各摸一张。目标上限为已损体力值，最低为1。',
        quote: '以红莲烈火，祭父亲在天英灵！',
      },
      {
        id: 'huxiao',
        name: '虎啸',
        tag: '锁定技',
        description: '当你使用的【杀】被【闪】抵消时，本回合你可额外多使用一张【杀】。',
        quote: '虎父无犬女，再吃我一刀！',
      },
    ],
  },

  // ==================== 吴 (5: 2男 3女) ====================
  sunshangxiang: {
    id: 'sunshangxiang',
    name: '孙尚香',
    epithet: '弓腰枭姬',
    faction: 'wu',
    maxHp: 3,
    gender: 'female',
    portrait: './assets/heroes/sunshangxiang.webp',
    accent: '#fb7185',
    skills: [
      {
        id: 'jieyin',
        name: '结姻',
        tag: '主动技',
        description: '出牌阶段限一次，你可以弃置两张手牌并选择一名已受伤的其他角色，你与其各回复1点体力。',
        quote: '良缘天成，与君共赴沙场！',
      },
      {
        id: 'xiaoji',
        name: '枭姬',
        description: '每当你失去装备区里的一张牌时，立即摸两张牌。',
        quote: '哼，本小姐的弓箭可不是摆设！',
      },
    ],
  },
  zhouyu: {
    id: 'zhouyu',
    name: '周瑜',
    epithet: '赤壁琴心',
    faction: 'wu',
    maxHp: 3,
    gender: 'male',
    portrait: './assets/heroes/zhouyu.webp',
    accent: '#f43f5e',
    skills: [
      {
        id: 'yingzi',
        name: '英姿',
        description: '摸牌阶段你多摸一张牌；你的手牌上限始终不低于你的体力上限。',
        quote: '谈笑间，樯橹灰飞烟灭！',
      },
      {
        id: 'fanjian',
        name: '反间',
        tag: '主动技',
        description: '出牌阶段限一次，你选定一张手牌令一名其他角色猜测花色后交给其；若猜错，再对其造成1点伤害。',
        quote: '真假虚实，尔等岂能看破？',
      },
    ],
  },
  sunquan: {
    id: 'sunquan',
    name: '孙权',
    epithet: '碧眼坐断',
    faction: 'wu',
    maxHp: 4,
    gender: 'male',
    portrait: './assets/heroes/sunquan.webp',
    accent: '#10b981',
    skills: [
      {
        id: 'zhiheng',
        name: '制衡',
        tag: '主动技',
        description: '出牌阶段限一次，弃置任意张手牌并摸等量的牌；若以此法弃光全部手牌，额外多摸一张牌。',
        quote: '容我三思，权衡利弊！',
      },
      {
        id: 'jiuyuan',
        name: '救援',
        tag: '主公技',
        description: '锁定技，其他吴势力角色在你濒死时对你使用【桃】额外多回复1点体力。',
        quote: '得爱卿相助，江东稳如泰山！',
      },
    ],
  },
  daqiao: {
    id: 'daqiao',
    name: '大乔',
    epithet: '矜持国色',
    faction: 'wu',
    maxHp: 3,
    gender: 'female',
    portrait: './assets/heroes/daqiao.webp',
    accent: '#2dd4bf',
    skills: [
      {
        id: 'guose',
        name: '国色',
        tag: '转化技',
        description: '出牌阶段，你可以将任意方片手牌当【乐不思蜀】使用。',
        quote: '请君留步，听一曲江东清音。',
      },
      {
        id: 'liuli',
        name: '流离',
        description: '当你成为【杀】的目标时，可弃置一张手牌将此【杀】转移给你攻击范围内的另一名角色。',
        quote: '交给你啦，莫怪小女子无情。',
      },
    ],
  },
  xiaoqiao: {
    id: 'xiaoqiao',
    name: '小乔',
    epithet: '天香红颜',
    faction: 'wu',
    maxHp: 3,
    gender: 'female',
    portrait: './assets/heroes/xiaoqiao.webp',
    accent: '#f472b6',
    skills: [
      {
        id: 'tianxiang',
        name: '天香',
        description: '当你即将受到伤害时，可弃置一张红桃手牌防止此伤害，转移给另一名角色并令其摸已损体力张牌。',
        quote: '替我挡着吧，这份心意请收好！',
      },
      {
        id: 'hongyan',
        name: '红颜',
        tag: '锁定技',
        description: '你的黑桃手牌与黑桃判定牌均视为红桃。',
        quote: '春风拂槛露华浓，桃花笑映红颜。',
      },
    ],
  },

  // ==================== 群 (5: 2男 3女) ====================
  lubu: {
    id: 'lubu',
    name: '吕布',
    epithet: '魔神飞将',
    faction: 'qun',
    maxHp: 4,
    gender: 'male',
    portrait: './assets/heroes/lubu.webp',
    accent: '#ef4444',
    skills: [
      {
        id: 'wushuang',
        name: '无双',
        tag: '锁定技',
        description: '你使用的【杀】需两张【闪】才能抵消；与你进行【决斗】的角色每次需连续打出两张【杀】。',
        quote: '神挡杀神，谁能挡我！',
      },
    ],
  },
  diaochan: {
    id: 'diaochan',
    name: '貂蝉',
    epithet: '月华倾城',
    faction: 'qun',
    maxHp: 3,
    gender: 'female',
    portrait: './assets/heroes/diaochan.webp',
    accent: '#e879f9',
    skills: [
      {
        id: 'lijian',
        name: '离间',
        tag: '主动技',
        description: '出牌阶段限一次，你可以弃置一张牌并选择两名其他角色，视为第一名角色对第二名角色使用一张【决斗】。',
        quote: '夫君，你怎能忍心看妾身受委屈？',
      },
      {
        id: 'biyue',
        name: '闭月',
        description: '结束阶段，你摸一张牌；若此时你没有手牌，则改为摸两张牌。',
        quote: '月华羞避，轻舞霓裳。',
      },
    ],
  },
  huatuo: {
    id: 'huatuo',
    name: '华佗',
    epithet: '神医济世',
    faction: 'qun',
    maxHp: 3,
    gender: 'male',
    portrait: './assets/heroes/huatuo.webp',
    accent: '#4ade80',
    skills: [
      {
        id: 'qingnang',
        name: '青囊',
        tag: '主动技',
        description: '出牌阶段限一次，你可以弃置一张手牌，令任意一名已受伤的角色回复1点体力。',
        quote: '悬壶济世，妙手回春。',
      },
      {
        id: 'jijiu',
        name: '急救',
        tag: '转化技',
        description: '你的回合外，你可以将任意红色手牌当【桃】使用以救援濒死角色。',
        quote: '救死扶伤，刻不容缓！',
      },
    ],
  },
  caiwenji: {
    id: 'caiwenji',
    name: '蔡文姬',
    epithet: '胡笳悲歌',
    faction: 'qun',
    maxHp: 3,
    gender: 'female',
    portrait: './assets/heroes/caiwenji.webp',
    accent: '#f59e0b',
    skills: [
      {
        id: 'beige',
        name: '悲歌',
        description: '当你受到伤害后进行判定：红桃你回1血；方片你摸两张牌；梅花来源弃两张手牌；黑桃来源流失1点体力。',
        quote: '悲歌可以当泣，远望可以当归。',
      },
      {
        id: 'duanchang',
        name: '断肠',
        tag: '锁定技',
        description: '杀死你的角色立即失去所有武将技能。',
        quote: '日东月西兮徒相望，不得相随兮空断肠！',
      },
    ],
  },
  lvlingqi: {
    id: 'lvlingqi',
    name: '吕玲绮',
    epithet: '鬼神战姬',
    faction: 'qun',
    maxHp: 4,
    gender: 'female',
    portrait: './assets/heroes/lvlingqi.webp',
    accent: '#fb7185',
    skills: [
      {
        id: 'guowu',
        name: '帼武',
        description: '出牌阶段开始时按手牌花色数获益：≥2种摸1张牌；≥3种本回合攻击无视距离；4种齐全本回合可多出1张【杀】。',
        quote: '方天画戟之威，由我来继承！',
      },
      {
        id: 'shenwei',
        name: '神威',
        tag: '锁定技',
        description: '当你已受伤时，摸牌阶段多摸一张牌，且你的手牌上限+2。',
        quote: '无双鬼神之血，在此觉醒！',
      },
    ],
  },
  ...EXPANSION,
  ...MYTHS,
};

export const HERO_LIST: HeroDef[] = Object.values(HEROES);

export function baseHero(id: HeroId): HeroId {
  return id.replace(/^(shen|mo)_/, '') as HeroId;
}
