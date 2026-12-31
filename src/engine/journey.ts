import { bossIds, isBoss, newRaid, type Raid } from './bosses';
import { shuffleArray } from './cards';
import { HERO_LIST, HEROES, baseHero } from './heroes';
import type { CardName, Difficulty, GameAction, HeroId } from './types';

export const journeyKey = 'yunque.journey.v1';
export const gateCount = 6;
export type Branch = 0 | 1;
type School = '武' | '守' | '器' | '策';

function boon(name: string, school: School, detail: string, cap = 1, gear?: CardName) {
  return { name, school, detail, cap, gear };
}
export const boons = {
  edge: boon('破阵', '武', '自己的回合内，首次命中的杀伤害 +1。'),
  assault: boon('连战', '武', '出牌阶段可多出 1 张杀。', 2),
  reach: boon('绝影', '武', '自己的回合内，杀和锦囊无视距离。'),
  harvest: boon('乘胜', '武', '自己的回合首次对敌人造成伤害后，回复 1 点体力。'),
  supply: boon('屯田', '守', '起始手牌与手牌上限各 +1。', 2),
  heart: boon('回春', '守', '体力上限 +1，选取时额外回复 2 点体力。', 2),
  ward: boon('金城', '守', '每战开始时获得 1 层护盾。', 2),
  rebirth: boon('还魂', '守', '每战限一次，濒死时若仍未脱险，体力回到 1 点，摸两张牌。'),
  insight: boon('明策', '策', '每个摸牌阶段多摸 1 张牌。', 2),
  training: boon('精研', '策', '自己的回合内，首次触发武将技能时额外摸 1 张牌。', 2),
  scroll: boon('集智', '策', '自己的回合内，首次使用非延时锦囊时摸两张牌。'),
  provision: boon('奇兵', '策', '每战开始时额外摸 2 张牌。', 2),
  crossbow: boon('诸葛连弩', '器', '开局装备连弩，出杀次数不限。', 1, 'zhuge_crossbow'),
  sword: boon('青釭剑', '器', '开局装备青釭剑，出杀无视防具。', 1, 'qinggang_sword'),
  lion: boon('白银狮子', '器', '开局装备狮甲，单次伤害至多 1 点。', 1, 'silver_lion'),
  trigrams: boon('八卦阵', '器', '开局装备八卦阵，可判定红色代替闪。', 1, 'eight_trigrams'),
};
export type BoonId = keyof typeof boons;
export const traits = {
  plain: { name: '常阵', effect: '按武将基础属性出战。' },
  supplies: { name: '辎重', effect: '守军起始手牌多两张。' },
  bulwark: { name: '坚壁', effect: '守军开局各有 1 层护盾。' },
  vanguard: { name: '突骑', effect: '守军每回合可多出一张杀。' },
  elite: { name: '宿将', effect: '守军体力上限和初始体力各 +1。' },
  omen: { name: '天关', effect: '守关神魔拥有首领蓄势与半血狂澜。' },
};
type Trait = keyof typeof traits;
export interface Route {
  name: string;
  story: string;
  enemies: HeroId[];
  trait: Trait;
  school: School;
}
export interface JourneyStage {
  kind: 'journey';
  index: number;
  route: Route;
  hp: number;
  loot: BoonId[];
  raid?: Raid;
  revived?: boolean;
}

export interface Journey {
  version: 1;
  hero: HeroId;
  seed: number;
  difficulty: Difficulty;
  hp: number;
  page: 'road' | 'battle' | 'reward' | 'lost' | 'cleared';
  path: Branch[];
  loot: BoonId[];
  rounds: number;
  retrySpent: boolean;
  // Reconstruct a suspended gate by replaying only its public actions and
  // player inputs with the original RNG. No hidden cards go into the save.
  steps: number;
  inputs: GameAction[];
}

const sites: [string, string, Trait, School][] = [
  ['芦苇渡', '薄雾里只余一盏船灯，渡口已被封锁。', 'plain', '武'],
  ['古驿亭', '残旗指向北方，驿道上横着一骑。', 'plain', '器'],
  ['乌巢粮道', '截下粮车，敌营便会失去补给。', 'supplies', '策'],
  ['白马坡', '坡顶响起号角，盾阵遮住了去路。', 'bulwark', '守'],
  ['虎牢关', '两面战旗升上城楼，须连破两阵。', 'plain', '武'],
  ['汉水营', '水寨相连，两路守军隔江呼应。', 'plain', '策'],
  ['落星台', '明月坠地，天外的神将拦住石阶。', 'vanguard', '器'],
  ['夜魇城', '城中长夜无明，魔影从墙上走了下来。', 'elite', '守'],
  ['赤壁栈桥', '箭雨正密，先破两翼方能登岸。', 'vanguard', '武'],
  ['剑阁石门', '一夫当关，身后又有伏兵。', 'bulwark', '策'],
  ['云阙天门', '登临九霄，以一身锋芒破神威。', 'omen', '武'],
  ['九幽龙渊', '沿石径深入地底，迎战最后的魔主。', 'omen', '守'],
];

export function journeyRandom(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function battleSeed(j: Journey) {
  return (j.seed + Math.imul(17 * j.path.length + j.path.at(-1)! + Number(j.retrySpent) * 311, 2654435761)) >>> 0;
}
export function routes(j: Journey, n = j.path.length): Route[] {
  const rng = journeyRandom(j.seed + Math.imul(n + 1, 104729));
  const family = baseHero(j.hero);
  const soldiers = shuffleArray(
    HERO_LIST.map((h) => h.id).filter((id) => baseHero(id) === id && id !== family),
    rng
  );
  const generals = shuffleArray(
    bossIds.filter((id) => baseHero(id) !== family),
    journeyRandom(j.seed + 771)
  );
  return ([0, 1] as const).map((i) => {
    const [name, story, trait, school] = sites[2 * n + i];
    const enemies =
      n === 3 || n === 5
        ? [generals.filter((h) => h.startsWith(i ? 'mo_' : 'shen_'))[n === 3 ? 0 : 1]]
        : soldiers.splice(0, n === 2 || n === 4 ? 2 : 1);
    return { name, story, enemies, trait, school };
  });
}

export function currentRoute(j: Journey) {
  return routes(j, j.path.length - 1)[j.path.at(-1)!];
}
export function rank(loot: BoonId[], id: BoonId) {
  return loot.filter((k) => k === id).length;
}
export function vitality(j: Journey) {
  return HEROES[j.hero].maxHp + 1 + rank(j.loot, 'heart');
}
export function beginJourney(
  hero: HeroId,
  difficulty: Difficulty,
  seed = Math.floor(Math.random() * 4294967296)
): Journey {
  return {
    version: 1,
    hero,
    seed: seed >>> 0,
    difficulty,
    hp: HEROES[hero].maxHp + 1,
    page: 'road',
    path: [],
    loot: [],
    rounds: 0,
    retrySpent: false,
    steps: 0,
    inputs: [],
  };
}

export function depart(j: Journey, branch: Branch): Journey {
  if (j.page !== 'road' || j.path.length >= gateCount || (branch !== 0 && branch !== 1))
    throw Error('当前不能选路');
  return { ...j, path: [...j.path, branch], page: 'battle', steps: 0, inputs: [] };
}
export function makeStage(j: Journey): JourneyStage {
  if (j.page !== 'battle') throw Error('尚未选择路线');
  const route = currentRoute(j),
    boss = route.enemies[0];
  return {
    kind: 'journey',
    index: j.path.length,
    route,
    hp: j.hp,
    loot: [...j.loot],
    raid: route.trait === 'omen' && isBoss(boss) ? newRaid(boss, 1) : undefined,
  };
}
export function conclude(j: Journey, won: boolean, hp: number, rounds: number): Journey {
  if (j.page !== 'battle') throw Error('本关已结算');
  return {
    ...j,
    rounds: j.rounds + rounds,
    steps: 0,
    inputs: [],
    hp: won ? Math.max(1, Math.min(vitality(j), hp)) : j.hp,
    page: !won ? 'lost' : j.path.length === gateCount ? 'cleared' : 'reward',
  };
}
export function retry(j: Journey): Journey {
  if (j.page !== 'lost' || j.retrySpent) throw Error('重整机会已用尽');
  return { ...j, page: 'battle', hp: vitality(j), retrySpent: true };
}

function eligible(loot: BoonId[], id: BoonId) {
  if (rank(loot, id) >= boons[id].cap) return false;
  if (id === 'crossbow' || id === 'sword') return !loot.includes('crossbow') && !loot.includes('sword');
  if (id === 'lion' || id === 'trigrams') return !loot.includes('lion') && !loot.includes('trigrams');
  return true;
}
export function spoils(j: Journey): BoonId[] {
  if (j.page !== 'reward') return [];
  const rng = journeyRandom((j.seed ^ Math.imul(j.path.length * 5 + j.path.at(-1)! + 2, 2654435761)) >>> 0);
  const pool = shuffleArray(
    (Object.keys(boons) as BoonId[]).filter((id) => eligible(j.loot, id)),
    rng
  );
  const school = currentRoute(j).school;
  const pick = pool.find((id) => boons[id].school === school) ?? pool[0];
  const alternate = pool.find((id) => boons[id].school !== boons[pick].school)!;
  const last = pool.find((id) => id !== pick && id !== alternate)!;
  return [pick, alternate, last];
}
export function claim(j: Journey, id: BoonId): Journey {
  if (!spoils(j).includes(id)) throw Error('该奖励不可领取');
  const next = { ...j, loot: [...j.loot, id] };
  return { ...next, page: 'road', hp: Math.min(vitality(next), j.hp + 2 + (id === 'heart' ? 2 : 0)) };
}

function integer(n: number, min: number, max: number) {
  return Number.isSafeInteger(n) && n >= min && n <= max;
}
export function loadJourney(raw: string | null): Journey | null {
  if (!raw || raw.length > 2000000) return null;
  try {
    const j = JSON.parse(raw) as Journey;
    if (
      !j ||
      j.version !== 1 ||
      !Object.hasOwn(HEROES, j.hero) ||
      !integer(j.seed, 0, 0xffffffff) ||
      !['casual', 'standard', 'expert'].includes(j.difficulty) ||
      !['road', 'battle', 'reward', 'lost', 'cleared'].includes(j.page) ||
      !Array.isArray(j.path) ||
      !Array.isArray(j.loot) ||
      !Array.isArray(j.inputs) ||
      j.path.length > gateCount ||
      j.path.some((b) => b !== 0 && b !== 1) ||
      typeof j.retrySpent !== 'boolean' ||
      !integer(j.rounds, 0, 1000000) ||
      !integer(j.steps, 0, 20000) ||
      j.inputs.length > j.steps ||
      (j.page !== 'battle' && j.steps !== 0) ||
      j.inputs.some((a) => a?.playerId !== 'p_0' || typeof a.type !== 'string')
    )
      return null;
    const cleared = j.path.length - (j.page === 'road' ? 0 : 1);
    if (
      cleared < 0 ||
      cleared >= gateCount ||
      j.loot.length !== cleared ||
      (j.page === 'reward' && j.path.length >= gateCount) ||
      (j.page === 'cleared' && j.path.length !== gateCount) ||
      !integer(j.hp, 1, vitality(j))
    )
      return null;
    // Rebuild the offers for every completed stop. This catches stale and
    // malformed saves before they can inject invalid combat state.
    for (let i = 0; i < cleared; i++) {
      const before: Journey = { ...j, loot: j.loot.slice(0, i), path: j.path.slice(0, i + 1), page: 'reward' };
      if (!spoils(before).includes(j.loot[i])) return null;
    }
    return j;
  } catch {
    return null;
  }
}

export function blessing(state: import('./types').GameState, p: import('./types').PlayerState, id: BoonId) {
  return state.scenario?.kind === 'journey' && p.seat === 0 ? rank(state.scenario.loot, id) : 0;
}
