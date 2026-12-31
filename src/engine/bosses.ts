import type { MYTHS } from './myths';
import type { VfxShotStyle } from './types';

export type BossId = keyof typeof MYTHS;
export interface Raid {
  boss: BossId;
  seat: number;
  stage: 1 | 2;
  due: number;
  broken: number;
  needed: number;
  targets: string[];
}
export function newRaid(boss: BossId, seat: number): Raid {
  return { boss, seat, stage: 1, due: 2, broken: 0, needed: 2, targets: [] };
}

type Aim = 'weak' | 'rich' | 'strong' | 'armed' | 'pair' | 'all';
type Power = { hp: number; name: string; skill: string; style: VfxShotStyle; aim: Aim; effect: string };

// Intent is public for a full round. The signature art and performance use
// one of the hero's own skills, but the siege effect is resolved separately.
export const bossBook: Record<BossId, Power> = {
  shen_diaochan: {
    hp: 10,
    name: '蚀月',
    skill: 'yueying',
    style: 'petals',
    aim: 'strong',
    effect: '令体力最高者流失 1 点体力，自身获得 1 层护盾。',
  },
  mo_diaochan: {
    hp: 6,
    name: '血傀',
    skill: 'duopo',
    style: 'blood',
    aim: 'pair',
    effect: '锁定两名体力最高的敌人，分别造成 1 点伤害。',
  },
  shen_zhaoyun: {
    hp: 7,
    name: '龙贯',
    skill: 'qijin',
    style: 'spear',
    aim: 'pair',
    effect: '雷枪穿行于两名体力最高的敌人，各造成 1 点雷电伤害。',
  },
  mo_zhaoyun: {
    hp: 7,
    name: '噬骨',
    skill: 'gulong',
    style: 'fang',
    aim: 'weak',
    effect: '追猎体力最低者，造成 1 点伤害。狂澜时改为 2 点。',
  },
  shen_lubu: {
    hp: 7,
    name: '裂穹',
    skill: 'tianzheng',
    style: 'halberd',
    aim: 'armed',
    effect: '戟落装备最多者，造成 2 点无视防具的伤害。',
  },
  mo_lubu: {
    hp: 6,
    name: '焚城',
    skill: 'bengshan',
    style: 'fire',
    aim: 'all',
    effect: '狱火席卷所有敌人，各造成 1 点火焰伤害。',
  },
  shen_zhugeliang: {
    hp: 8,
    name: '天罚',
    skill: 'xingluo',
    style: 'constellation',
    aim: 'rich',
    effect: '落雷击中手牌最多者，造成 2 点雷电伤害。',
  },
  mo_zhugeliang: {
    hp: 6,
    name: '牵机',
    skill: 'kuilei',
    style: 'strings',
    aim: 'rich',
    effect: '夺走手牌最多者 1 张随机手牌，再造成 1 点伤害。',
  },
  shen_zhenji: {
    hp: 7,
    name: '沧溟',
    skill: 'yichao',
    style: 'tide',
    aim: 'strong',
    effect: '令体力最高者流失 1 点体力，自身回复 1 点体力。',
  },
  mo_zhenji: {
    hp: 8,
    name: '沉舟',
    skill: 'chenyuan',
    style: 'abyss',
    aim: 'pair',
    effect: '横置体力最高的两人，再对第一人造成 1 点雷电伤害。',
  },
  shen_xiaoqiao: {
    hp: 8,
    name: '丹霞',
    skill: 'fengyu',
    style: 'phoenix',
    aim: 'strong',
    effect: '对体力最高者造成 1 点火焰伤害，首领摸两张牌。',
  },
  mo_xiaoqiao: {
    hp: 6,
    name: '蝶魇',
    skill: 'youmeng',
    style: 'petals',
    aim: 'rich',
    effect: '将手牌最多者翻至背面，令其下回合陷入窃夜之梦。',
  },
};
export const bossIds = Object.keys(bossBook) as BossId[];
export const isBoss = (id: string): id is BossId => Object.hasOwn(bossBook, id);

const loneTarget: Partial<Record<BossId, string>> = {
  mo_diaochan: '锁定一名敌人，造成 1 点伤害。',
  shen_zhaoyun: '雷枪贯穿目标，造成 1 点雷电伤害。',
  mo_zhenji: '横置目标，再造成 1 点雷电伤害。',
};
export function intentText(id: BossId, count: number) {
  return (count === 1 ? loneTarget[id] : undefined) ?? bossBook[id].effect;
}
