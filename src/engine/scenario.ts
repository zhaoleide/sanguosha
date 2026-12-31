import { bossBook, newRaid, type BossId, type Raid } from './bosses';
import { rank, traits, type JourneyStage } from './journey';
import { shuffleArray } from './cards';
import { HEROES, HERO_LIST, ROLE_META, baseHero } from './heroes';
import type { GameState, GameWinner, HeroId, PlayerState as Player, RoleId, SeatCount } from './types';

export type Side = 'leader' | 'team';
export type ScenarioSetup =
  | JourneyStage
  | { kind: 'landlord'; side: Side | 'random' }
  | { kind: 'siege'; boss: BossId; side: Side };
export type Scenario = JourneyStage | { kind: 'landlord' } | { kind: 'siege'; raid: Raid };

export function raidFor(state: GameState) {
  return state.scenario?.kind === 'siege' || state.scenario?.kind === 'journey' ? state.scenario.raid : undefined;
}

export function seatLife(scenario: Scenario | undefined, seat: number, hero: HeroId, role: RoleId) {
  if (scenario?.kind === 'journey') {
    if (seat === 0) return HEROES[hero].maxHp + 1 + rank(scenario.loot, 'heart');
    if (scenario.raid) return Math.min(5, Math.max(4, bossBook[scenario.raid.boss].hp - 2));
    return HEROES[hero].maxHp + Number(scenario.route.trait === 'elite');
  }
  if (scenario?.kind === 'siege' && seat === scenario.raid.seat) return bossBook[scenario.raid.boss].hp;
  return HEROES[hero].maxHp + Number(role === 'monarch');
}
type Seat = { heroId: HeroId; role: RoleId };
export type Seating = { seats: Seat[]; scenario?: Scenario };
type Config = {
  humanHeroId: HeroId;
  scenario?: ScenarioSetup;
  seatCount?: SeatCount;
  preferredRole?: RoleId | 'random';
};

// The same leader seat anchors the start of each round in all modes.
// In open team games this is a turn-order marker, never a hidden identity.
export function sideName(state: GameState, p: Player) {
  if (state.scenario?.kind === 'journey') return p.seat === 0 ? '远征' : state.scenario.raid ? '首领' : '守军';
  if (state.scenario?.kind === 'siege') return p.role === 'monarch' ? '首领' : '讨伐';
  if (state.scenario?.kind === 'landlord') return p.role === 'monarch' ? '地主' : '农民';
  return ROLE_META[p.role].label;
}

export function modeName(scenario: Scenario | undefined, seats: number) {
  if (scenario?.kind === 'journey') return '第' + scenario.index + '关 · ' + scenario.route.name;
  if (scenario?.kind === 'siege') return '神魔讨伐';
  if (scenario?.kind === 'landlord') return '斗地主';
  return seats === 8 ? '八人身份局' : '五人身份局';
}

export function scenarioWinner(state: GameState): GameWinner | null {
  const leader = state.players.find((p) => p.role === 'monarch')!;
  if (leader.alive && state.players.some((p) => p.alive && p.role !== 'monarch')) return null;
  const winners = state.players.filter((p) => (p === leader) === leader.alive);
  const summary =
    state.scenario?.kind === 'journey'
      ? leader.alive
        ? '攻克' + state.scenario.route.name + '，远征军大胜！'
        : '兵败' + state.scenario.route.name + '。'
      : state.scenario?.kind === 'siege'
        ? leader.alive
          ? '首领镇守天关，讨伐军全军覆没。'
          : '三英齐心，神魔已破！讨伐军获胜。'
        : leader.alive
          ? '地主独守一方，两名农民均已阵亡。'
          : '农民同心协力，击败了地主。';
  return { winningTeam: leader.alive ? 'leader' : 'alliance', winnerIds: winners.map((p) => p.id), summary };
}

export function opening(state: GameState) {
  const leader = state.players.find((p) => p.role === 'monarch')!;
  const name = HEROES[leader.heroId].name;
  if (state.scenario?.kind === 'journey') {
    const { route, index } = state.scenario;
    return '远征第' + index + '关 · ' + route.name + '。' + traits[route.trait].effect;
  }
  if (state.scenario?.kind === 'siege') return '神魔讨伐 · ' + name + '镇守天关，三人结阵，合力打断首领的蓄势。';
  return '斗地主 · ' + name + '为地主，多得两张底牌，拥有【跋扈】与【飞扬】。两名农民并肩作战。';
}

function opponents(human: HeroId, rng: () => number) {
  const families = new Set([baseHero(human)]);
  return shuffleArray(
    HERO_LIST.map((h) => h.id).filter((id) => id !== human),
    rng
  ).filter((id) => {
    const base = baseHero(id);
    if (families.has(base)) return false;
    families.add(base);
    return true;
  });
}

function openSeats(heroes: HeroId[], leader: number): Seat[] {
  return heroes.map((heroId, i) => ({ heroId, role: i === leader ? 'monarch' : 'rebel' }));
}

export function seating(config: Config, rng: () => number): Seating {
  const { humanHeroId: human, scenario } = config;
  if (scenario?.kind === 'journey') {
    return { seats: openSeats([human, ...scenario.route.enemies], 0), scenario: structuredClone(scenario) };
  }
  if (scenario?.kind === 'siege') {
    const { boss, side } = scenario;
    const seat = side === 'leader' ? 0 : 2;
    const chosen = baseHero(human);
    const all = shuffleArray(
      HERO_LIST.map((h) => h.id).filter((id) => id === baseHero(id) && id !== baseHero(boss) && id !== chosen),
      rng
    );
    const heroes = seat === 0 ? [boss, ...all.slice(0, 3)] : [chosen, all[0], boss, all[1]];
    return { seats: openSeats(heroes, seat), scenario: { kind: 'siege', raid: newRaid(boss, seat) } };
  }
  if (scenario?.kind === 'landlord') {
    const leader =
      scenario.side === 'leader'
        ? 0
        : scenario.side === 'team'
          ? 1 + Math.floor(rng() * 2)
          : Math.floor(rng() * 3);
    return {
      seats: openSeats([human, ...opponents(human, rng).slice(0, 2)], leader),
      scenario: { kind: 'landlord' },
    };
  }
  const pool: RoleId[] = ['monarch', 'loyalist', 'rebel', 'rebel', 'renegade'];
  if (config.seatCount === 8) pool.push('loyalist', 'rebel', 'rebel');
  const first =
    config.preferredRole && config.preferredRole !== 'random'
      ? config.preferredRole
      : pool[Math.floor(rng() * pool.length)];
  pool.splice(pool.indexOf(first), 1);
  const roles = [first, ...shuffleArray(pool, rng)];
  const ai = opponents(human, rng);
  const candidates = (['caocao', 'sunquan', 'liubei', 'yuanshao'] as HeroId[]).filter((id) => ai.includes(id));
  const lord = candidates.length && rng() < 0.65 ? candidates[Math.floor(rng() * candidates.length)] : null;
  if (first !== 'monarch' && lord) ai.splice(ai.indexOf(lord), 1);
  return {
    seats: roles.map((role, i) => ({
      role,
      heroId: i === 0 ? human : role === 'monarch' && lord ? lord : ai.shift()!,
    })),
  };
}
