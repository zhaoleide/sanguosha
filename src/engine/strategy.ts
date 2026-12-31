import type { CardInstance, GameState, PlayerState } from './types';
import { affinity, rebelsGone, courtSuspect, publicStrength, renegadePlan, temperament } from './counsel';
import { getPlayer } from './rules';

export function evaluateRelation(
  state: GameState,
  actor: PlayerState,
  target: PlayerState
): number {
  if (actor.id === target.id) return 100;
  if (state.scenario) return actor.role===target.role?100:-100;

  const left = state.players.filter(p => p.alive).length;
  const memory = affinity(state, actor, target);
  const adjust = (base:number) => Math.max(-100, Math.min(100, base + memory));
  const hostility = target.monarchHostility;
  if ((actor.role === 'monarch' || actor.role === 'loyalist') && target.role !== 'monarch' && rebelsGone(state)) {
    return courtSuspect(state,actor)?.id===target.id?-95:adjust(54);
  }
  if (actor.role === 'monarch') {
    if (left === 2) return -100;
    if (hostility >= 35) return adjust(-95);
    if (hostility <= -35) return adjust(85);
    return adjust(-15);
  }
  if (actor.role === 'loyalist') {
    if (target.role === 'monarch') return 100;
    if (left === 3) return -100;
    if (hostility >= 25) return adjust(-95);
    if (hostility <= -40) return adjust(65);
    return adjust(-25);
  }
  if (actor.role === 'rebel') {
    if (target.role === 'monarch') return -100;
    if (hostility >= 30) return adjust(80);
    if (hostility <= -30) return adjust(-80);
    return adjust(-20);
  }

  // A renegade needs the monarch alive until the final duel. Stay useful
  // to one side while removing the players who could win too early.
  const plan=renegadePlan(state,actor);
  if(plan==='duel')return -100;
  if(target.role==='monarch')return plan==='support'?95:plan==='mask'?68:45;
  if(left===3 || plan==='cleanup')return -100;
  if(plan==='balance'){
    if(hostility<=-25)return adjust(-98);
    if(hostility>=25)return adjust(52);
    return adjust(-26);
  }
  if(hostility>=25)return adjust(-95);
  if(hostility<=-25)return adjust(plan==='support'?58:22);
  return adjust(-42);
}

export function threatScore(state:GameState, actor:PlayerState, target:PlayerState) {
  const relation = evaluateRelation(state,actor,target);
  if(state.difficulty==='casual')return -relation;
  const style=temperament(actor.heroId).kind;
  const focus=target.role==='monarch' && actor.role==='rebel'?35:0;
  const pressure=style==='cunning'? publicStrength(target)*1.45:0;
  const weakness=(5-Math.min(5,target.hp))*(style==='fierce'?19:style==='cunning'?7:13);
  const exposed=!target.hand.length?(style==='wary'?16:8):0;
  return -relation+weakness+pressure+focus+exposed;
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

  enemies.sort((a,b)=>threatScore(state,actor,b)-threatScore(state,actor,a));

  return enemies[0];
}
