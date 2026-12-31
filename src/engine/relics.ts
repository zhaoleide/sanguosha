import { CARD_META } from './cards';
import { blessing, boons } from './journey';
import { drawCards, emitLog, healPlayer, type EngineStepContext as Context } from './rules';
import type { CardName, PlayerState as Player } from './types';

export function provisionArmy(ctx: Context) {
  const { state: s } = ctx;
  const stage = s.scenario;
  if (stage?.kind !== 'journey') return;
  const p = s.players[0];
  p.hp = Math.max(1, Math.min(p.maxHp, stage.hp));
  p.shield = blessing(s, p, 'ward');
  for (const id of stage.loot) {
    const name = boons[id].gear;
    if (!name) continue;
    const slot = CARD_META[name].equipSlot;
    const i = s.drawPile.findIndex((c) => c.name === name);
    if (slot && !p.equips[slot] && i >= 0) {
      p.equips[slot] = s.drawPile.splice(i, 1)[0];
      emitLog(ctx, '整军 · 装备【' + CARD_META[name].title + '】。', 'highlight');
    }
  }
  if (stage.route.trait === 'bulwark') for (const enemy of s.players.slice(1)) enemy.shield++;
}

export function startingCards(ctx: Context, p: Player) {
  const { state: s } = ctx;
  if (s.scenario?.kind === 'landlord' && p.role === 'monarch') return 6;
  if (s.scenario?.kind === 'journey') {
    if (p.seat === 0) return 4 + blessing(s, p, 'supply') + blessing(s, p, 'provision') * 2;
    if (s.scenario.route.trait === 'supplies') return 6;
  }
  return 4;
}

export function march(ctx: Context, p: Player) {
  const s = ctx.state;
  if (s.scenario?.kind !== 'journey') return;
  if (p.seat === 0) {
    p.turnUses.marching = true;
    p.extraShaAllowance += blessing(s, p, 'assault');
    if (blessing(s, p, 'reach')) p.unlimitedRangeThisTurn = true;
  } else if (s.scenario.route.trait === 'vanguard') p.extraShaAllowance++;
}

export function useScroll(ctx: Context, p: Player, name: CardName) {
  if (
    !blessing(ctx.state, p, 'scroll') ||
    !p.turnUses.marching ||
    p.turnUses.scroll ||
    CARD_META[name].category !== 'trick'
  )
    return;
  p.turnUses.scroll = true;
  drawCards(ctx, p, 2);
  emitLog(ctx, '远征 · 集智，首次使用锦囊额外摸两张牌。', 'highlight');
}

export function expeditionDamage(ctx: Context, source: Player | null, target: Player) {
  const s = ctx.state;
  if (s.scenario?.kind !== 'journey') return;
  if (
    source &&
    target !== source &&
    source.turnUses.marching &&
    !source.turnUses.harvest &&
    blessing(s, source, 'harvest')
  ) {
    source.turnUses.harvest = true;
    healPlayer(ctx, source, 1, '乘胜');
  }
  if (target.hp <= 0 && !s.scenario.revived && blessing(s, target, 'rebirth')) {
    s.scenario.revived = true;
    healPlayer(ctx, target, 1 - target.hp, '还魂');
    drawCards(ctx, target, 2);
    emitLog(ctx, '远征 · 还魂，重返战场，摸两张牌。', 'heal');
  }
}
