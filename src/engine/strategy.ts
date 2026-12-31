import type { CardInstance, GameState, PlayerState } from './types';
import { getPlayer } from './rules';

export function evaluateRelation(
  state: GameState,
  actor: PlayerState,
  target: PlayerState
): number {
  if (actor.id === target.id) return 100;

  const alive = state.players.filter((p) => p.alive);
  const monarch = state.players.find((p) => p.role === 'monarch')!;

  if (actor.role === 'monarch') {
    // A game still running with only two survivors cannot have a loyalist left.
    if (alive.length === 2) return -100;
    if (target.monarchHostility >= 35) return -95;
    if (target.monarchHostility <= -35) return 85;
    return -15;
  }

  if (actor.role === 'loyalist') {
    if (target.role === 'monarch') return 100;
    // In a three-seat endgame the only other non-monarch cannot be an ally.
    if (alive.length === 3) return -100;
    if (target.monarchHostility >= 25) return -95;
    if (target.monarchHostility <= -40) return 65;
    return -25;
  }

  if (actor.role === 'rebel') {
    if (target.role === 'monarch') return -100;
    if (target.monarchHostility >= 30) return 80;
    if (target.monarchHostility <= -30) return -80;
    return -20;
  }

  if (alive.length === 2 && target.role === 'monarch') {
    return -100;
  }
  if (target.role === 'monarch') {
    return monarch.hp <= 2 ? 75 : -10;
  }
  if (target.monarchHostility >= 30) {
    return -85;
  }
  return -55;
}

export function cardKeepPriority(card: CardInstance, player: PlayerState): number {
  switch (card.name) {
    case 'tao':
      return 100;
    case 'wuxie':
      return 86;
    case 'shan':
      return 80;
    case 'wuzhong':
      return 78;
    case 'jiu':
      return player.hp <= 2 ? 76 : 58;
    case 'fire_sha':
    case 'thunder_sha':
      return 66;
    case 'sha':
      return 62;
    case 'shunshou':
    case 'guohe':
      return 68;
    case 'lebusishu':
    case 'bingliang':
      return 64;
    case 'nanman':
    case 'wanjian':
    case 'juedou':
      return 60;
    default:
      return 45;
  }
}

export function pickBestEnemy(
  state: GameState,
  actor: PlayerState,
  candidateIds: string[]
): PlayerState | null {
  const enemies = candidateIds
    .map((id) => getPlayer(state, id))
    .filter((t) => evaluateRelation(state, actor, t) < -10);

  if (enemies.length === 0) return null;

  enemies.sort((a, b) => {
    const relA = evaluateRelation(state, actor, a);
    const relB = evaluateRelation(state, actor, b);
    const scoreA =
      -relA +
      (5 - a.hp) * 14 +
      (a.role === 'monarch' && actor.role === 'rebel' ? 35 : 0);
    const scoreB =
      -relB +
      (5 - b.hp) * 14 +
      (b.role === 'monarch' && actor.role === 'rebel' ? 35 : 0);
    return scoreB - scoreA;
  });

  return enemies[0];
}
