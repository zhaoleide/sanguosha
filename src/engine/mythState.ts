import { isRedSuit } from './cards';
import type { CardInstance, GameState, PlayerState as Player, Sky } from './types';

export const phases = ['新月', '弦月', '满月'];
export const skyNames = { wind: '东风', storm: '雷劫', mist: '大雾' };

export const skyVerses = {
  wind: '借来的东风，该换我还天了。',
  storm: '七灯为誓，九霄降雷！',
  mist: '一江雾起，藏我十万甲兵。',
};

// A charge can cross all seven seats in one play phase. Give each leg a
// voice so that the last target hears the conclusion rather than the call.
export const chargeVerses = [
  '', '', '还有人没能出阵，随我再入！', '长坂坡上，谁敢横枪？',
  '白马踏云，四方皆是归路！', '甲已尽赤，枪犹在手！', '雷开一线，随我冲出去！',
  '七入七出，怀中人安然无恙！',
];

export function skyFor(a: CardInstance, b: CardInstance): Sky {
  return isRedSuit(a.suit) !== isRedSuit(b.suit) ? 'mist' : isRedSuit(a.suit) ? 'wind' : 'storm';
}

export function skyOwner(state: GameState, sky?: Sky) {
  return state.players.find(p => p.alive && !p.skillsLost && !p.silenced && p.myth.sky &&
    (!sky || p.myth.sky === sky));
}

export function transferAmount(p: Player, high: Player, low: Player) {
  return Math.max(0, Math.min(2, p.myth.tide ?? 0, Math.ceil((high.hp - low.hp) / 2),
    high.hp - 1, low.maxHp - low.hp));
}

export function unchain(p: Player) {
  p.chained = false;
  delete p.myth.abyssOwner;
}

export function moonRelease(p: Player) {
  if (p.shieldOwner === p.myth.moonOwner && p.shieldOwner) {
    delete p.shieldOwner;
    // The moon mirror owns just one layer. A boss can gain more while it is held.
    p.shield = Math.max(0, p.shield - 1);
  }
  delete p.myth.moonOwner;
  delete p.myth.moonHp;
}

export function breakPact(state: GameState, ownerId: string) {
  for (const t of state.players) if (t.myth.bloodOwner === ownerId) delete t.myth.bloodOwner;
}

// An owner's next scheduled turn ends a pact even when flipped. The other
// marks (fire, feathers, etc.) only expire when used or the owner is gone.
export function expireRound(state: GameState, p: Player) {
  breakPact(state, p.id);
  for (const t of state.players) {
    if (p.myth.sky) delete t.myth.mist;
    if (t.myth.puppetOwner === p.id) delete t.myth.puppetOwner;
  }
  delete p.myth.sky;
  delete p.myth.halberdSpent;
}

export function revokePowers(state: GameState, p: Player) {
  expireRound(state, p);
  for (const t of state.players) {
    if (t.myth.moonOwner === p.id) moonRelease(t);
    if (t.myth.wingOwner === p.id) delete t.myth.wingOwner;
    if (t.myth.emberOwner === p.id) delete t.myth.emberOwner;
    if (t.myth.abyssOwner === p.id) delete t.myth.abyssOwner;
    if (t.myth.sleepOwner === p.id) delete t.myth.sleepOwner;
  }
  delete p.myth.preyId;
  delete p.myth.moon;
  delete p.myth.tide;
  delete p.myth.devoured;
}

export function dreamRank(card: CardInstance) {
  return Math.min(13, card.rank + (isRedSuit(card.suit) ? 0 : 3));
}

export function spearCount(p: Player) {
  return Object.keys(p.turnUses).filter(id => id.startsWith('spear:')).length;
}
