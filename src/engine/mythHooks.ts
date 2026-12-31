import {
  drawCards, drawOneFromDeck, emitCutin, emitDefense, emitLog, emitVfx, getHeroName, getOtherAlivePlayersInOrder,
  getPlayer, hasHero, healPlayer, pushToDiscard, type EngineStepContext as Context,
} from './rules';
import { breakPact, moonRelease, phases, skyOwner, unchain } from './mythState';
import { first, trigger } from './triggers';
import type { DamageFrame, PlayerState as Player } from './types';

export function prepareMyths(ctx: Context, p: Player) {
  const { state } = ctx;
  if (hasHero(p, 'shen_zhugeliang') && p.stars.length < 7) {
    const star = drawOneFromDeck(ctx);
    if (star) {
      p.stars.push(star);
      trigger(ctx, p, 'xingpan', '七星续灯，星盘现有' + p.stars.length + '颗星');
    }
  }
  if (p.myth.preyId) p.turnUses.huntDue = true;
  // Stack these above judgement, one at a time. A flipped seat skips
  // preparation. Neither effect can take over or skip a rescue prompt.
  if (p.myth.abyssOwner) {
    state.stack.push({ type: 'MYTH_OFFER', reason: 'abyss', sourceId: p.myth.abyssOwner, targetId: p.id });
  }
  if (p.myth.emberOwner) {
    state.stack.push({ type: 'MYTH_OFFER', reason: 'embers', sourceId: p.myth.emberOwner, targetId: p.id });
  }
}

export function finishMyths(ctx: Context, p: Player) {
  const { state } = ctx;
  const storm = skyOwner(state, 'storm');
  if (storm && !p.turnUses.dealtDamage) {
    emitCutin(ctx, storm, 'gaitian', true, '此雷，落在袖手之人。');
    emitLog(ctx, '【改天】雷劫降临，' + getHeroName(p) + '此回合未造成伤害。', 'danger');
    emitVfx(ctx, storm.id, p.id, 'thunder');
    state.stack.push({ type: 'RESOLVE_DAMAGE', targetId: p.id, sourceId: storm.id, amount: 1, element: 'thunder' });
  }
  if (p.myth.preyId && p.turnUses.huntDue && hasHero(p, 'mo_zhaoyun')) {
    delete p.myth.preyId;
    trigger(ctx, p, 'suoming', '阴契已到期，骨龙反噬，流失2点体力', true);
    state.stack.push({ type: 'RESOLVE_DAMAGE', targetId: p.id, sourceId: null, amount: 2, element: 'normal', isHpLoss: true });
  }
}

export function advanceMoon(ctx: Context, p: Player) {
  if (p.limitedUsed || p.myth.moon === 2) return;
  const phase = p.myth.moon = (p.myth.moon ?? 0) + 1;
  emitLog(ctx, '月相转为' + phases[phase] + (phase === 2 ? '，持镜者可逆转一次死局。' : '。'), 'highlight');
}

export function holdMirror(ctx: Context, p: Player, target: Player) {
  for (const t of ctx.state.players) if (t.myth.moonOwner === p.id) moonRelease(t);
  target.myth.moonOwner = p.id;
  target.myth.moonHp = target.hp;
  if (!target.shield) {
    target.shield = 1;
    target.shieldOwner = p.id;
  }
  emitLog(ctx, '月镜照见' + getHeroName(target) + '此时的' + target.hp + '点体力。');
  advanceMoon(ctx, p);
}

// The mirror rewinds the final blow itself. Check the post-armour amount
// before HP changes, chain propagation, self-revival or after-hit triggers.
export function rewindMoon(ctx: Context, target: Player, damage: number) {
  if (!target.myth.moonOwner || damage < target.hp) return false;
  const p = getPlayer(ctx.state, target.myth.moonOwner);
  if (!p.alive || !hasHero(p, 'shen_diaochan') || p.limitedUsed || p.myth.moon !== 2) return false;
  const hp = Math.min(target.maxHp, Math.max(2, target.myth.moonHp ?? 0));
  p.limitedUsed = true;
  p.myth.moon = 0;
  moonRelease(target);
  trigger(ctx, p, 'suyue', '月轮倒转，抹去' + damage + '点致命伤害，' + getHeroName(target) + '回到' + hp + '点体力', true);
  emitDefense(ctx, target.id, 'guard');
  emitVfx(ctx, p.id, target.id, 'heal');
  if (target.hp < hp) healPlayer(ctx, target, hp - target.hp, '【溯月】');
  else target.hp = hp;
  return true;
}

export function feedMirror(ctx: Context, p: Player) {
  if (!p.alive || !hasHero(p, 'mo_diaochan') || !first(p, 'jingshi')) return;
  emitCutin(ctx, p, 'jingshi', false);
  healPlayer(ctx, p, 1, '【镜噬】');
}

// Snapshot the pact before dying/death cleanup, but leave the loss on the
// stack until the first wound's rescue and after-hit windows have closed.
export function shareWound(ctx: Context, target: Player) {
  if (!target.myth.bloodOwner) return;
  const { state } = ctx;
  const owner = getPlayer(state, target.myth.bloodOwner);
  const other = state.players.find(t => t.alive && t !== target && t.myth.bloodOwner === owner.id);
  if (!owner.alive || !other || !hasHero(owner, 'mo_diaochan')) return;
  breakPact(state, owner.id);
  trigger(ctx, owner, 'tongming', getHeroName(target) + '的伤口映到' + getHeroName(other) + '身上，血镜破碎', true);
  emitVfx(ctx, target.id, other.id, 'blood');
  feedMirror(ctx, owner);
  state.stack.push({ type: 'RESOLVE_DAMAGE', targetId: other.id, sourceId: owner.id, amount: 1, element: 'normal', isHpLoss: true });
}

export function interceptStrings(ctx: Context, target: Player, hit: DamageFrame) {
  if (!hasHero(target, 'mo_zhugeliang')) return false;
  const puppet = ctx.state.players.find(t => t.alive && t.myth.puppetOwner === target.id);
  if (!puppet) return false;
  delete puppet.myth.puppetOwner;
  ctx.state.stack.pop();
  ctx.state.stack.push({ type: 'MYTH_OFFER', sourceId: target.id, targetId: puppet.id, reason: 'strings', hit });
  trigger(ctx, target, 'xuansi', '牵动' + getHeroName(puppet) + '身上的命线', true);
  return true;
}

export function gatherTide(ctx: Context, p: Player, n: number) {
  if (!n || p.myth.tide === 3) return;
  p.myth.tide = Math.min(3, (p.myth.tide ?? 0) + n);
  emitLog(ctx, '洛川涨潮，已蓄' + p.myth.tide + '潮。', 'heal');
}

export function cleanse(ctx: Context, p: Player) {
  const n = p.judges.length + Number(p.chained) + Number(!!p.myth.abyssOwner) + Number(!!p.myth.emberOwner);
  pushToDiscard(ctx.state, ...p.judges.splice(0));
  unchain(p);
  delete p.myth.emberOwner;
  return n;
}

export function becomeDragon(ctx: Context, p: Player, source: Player | null) {
  const others = getOtherAlivePlayersInOrder(ctx.state, p.id);
  const prey = source?.alive && source !== p ? source : others.sort((a, b) => b.hp - a.hp)[0];
  if (!prey) return;
  p.awakened = true;
  p.myth.preyId = prey.id;
  trigger(ctx, p, 'gulong', '舍去血肉，锁定' + getHeroName(prey) + '为猎物。下回合结束前须以杀伤到猎物或令其阵亡', true);
  emitVfx(ctx, p.id, prey.id, 'fang');
  healPlayer(ctx, p, 1 - p.hp, '【骨龙】');
  drawCards(ctx, p, 2);
}
