import { HEROES } from './heroes';
import { emitCutin, emitLog, emitVfx, getHeroName, hasHero, pushToDiscard,
  type EngineStepContext as Context } from './rules';
import type { PlayerState as Player } from './types';

export function trigger(ctx: Context, p: Player, skill: string, detail: string, major = false) {
  const def = HEROES[p.heroId].skills.find(s => s.id === skill);
  if (!def || !hasHero(p, p.heroId)) return;
  emitCutin(ctx, p, skill, major);
  emitLog(ctx, getHeroName(p) + '发动【' + def.name + '】，' + detail + '。', 'highlight');
}

export function first(p: Player, skill: string) {
  if (p.turnUses[skill]) return false;
  p.turnUses[skill] = true;
  return true;
}

export function randomHand(ctx: Context, owner: Player, recipient?: Player) {
  if (!owner.hand.length) return;
  const [card] = owner.hand.splice(Math.floor(ctx.rng() * owner.hand.length), 1);
  if (recipient) {
    recipient.hand.push(card);
    emitVfx(ctx, owner.id, recipient.id, 'steal');
  } else {
    pushToDiscard(ctx.state, card);
  }
}
