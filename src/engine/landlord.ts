import { CARD_META } from './cards';
import {
  drawCards,
  emitLog,
  effectiveDelayedName,
  getPlayer,
  getHeroName,
  healPlayer,
  pushToDiscard,
  takeCard,
  type EngineStepContext as Context,
} from './rules';
import type { ResolutionFrame, PlayerState as Player } from './types';

export function resolveLandlord(
  ctx: Context,
  top: Extract<ResolutionFrame, { type: 'LAND_RELIEF' | 'LAND_PURGE' }>
) {
  const s = ctx.state;
  const p = getPlayer(s, top.playerId);
  if (!p.alive) {
    s.stack.pop();
    return;
  }
  if (top.type === 'LAND_RELIEF') {
    if (p.hp >= p.maxHp) {
      grantRelief(ctx, p, 'draw');
      return;
    }
    s.prompt = { type: 'FARMER_RELIEF', playerId: p.id, promptText: '同伴阵亡，请选择一项补偿。' };
    return;
  }
  const judge = p.judges.find((c) => c.id === top.judgeId);
  if (p.hand.length < 2 || !p.judges.length) {
    s.stack.pop();
    return;
  }
  const title = judge ? CARD_META[effectiveDelayedName(judge)].title : '';
  s.prompt = {
    type: 'CHOOSE_CARDS',
    playerId: p.id,
    title: '地主 · 飞扬',
    promptText: judge ? '弃两张手牌，移除判定区的【' + title + '】。' : '选择一张判定牌，弃两张手牌即可将其移除。',
    reason: judge ? 'purgeCost' : 'purge',
    cards: judge ? p.hand : p.judges,
    count: judge ? 2 : 1,
    pass: '保留手牌',
    revealed: judge,
  };
}

export function payPurge(ctx: Context, p: Player, ids: string[]) {
  const s = ctx.state;
  const top = s.stack.at(-1);
  if (top?.type !== 'LAND_PURGE' || p.id !== top.playerId) return false;
  if (ids.length && !top.judgeId) {
    top.judgeId = ids[0];
    return true;
  }
  if (ids.length) {
    const index = p.judges.findIndex((c) => c.id === top.judgeId);
    if (index < 0 || ids.length !== 2 || ids.some((id) => !p.hand.some((c) => c.id === id))) return false;
    const [judge] = p.judges.splice(index, 1);
    const title = CARD_META[effectiveDelayedName(judge)].title;
    delete judge.asDelayedTrick;
    pushToDiscard(s, ...ids.map((id) => takeCard(p, id)), judge);
    emitLog(ctx, getHeroName(p) + '发动【飞扬】，弃两张手牌移除【' + title + '】。', 'highlight');
  }
  s.stack.pop();
  return true;
}

export function grantRelief(ctx: Context, p: Player, benefit: 'heal' | 'draw') {
  const top = ctx.state.stack.at(-1);
  if (
    top?.type !== 'LAND_RELIEF' ||
    top.playerId !== p.id ||
    !p.alive ||
    (benefit !== 'heal' && benefit !== 'draw') ||
    (benefit === 'heal' && p.hp >= p.maxHp)
  )
    return;
  ctx.state.stack.pop();
  ctx.state.prompt = null;
  if (benefit === 'heal') healPlayer(ctx, p, 1, '同袍遗志');
  else {
    drawCards(ctx, p, 2);
    emitLog(ctx, getHeroName(p) + '继承同袍遗志，摸两张牌。', 'highlight');
  }
}
