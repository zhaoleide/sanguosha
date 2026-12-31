import { payPurge } from './landlord';
import { dreamRank } from './mythState';
import { answerMyth } from './mythFrames';
import { effectiveSuit, cardLabel, drawCards, emitLog, emitShowcase, emitVfx, getHeroName,
  getPlayer, onLoseEquippedCard, pushToDiscard, removeEquipSlot, takeCard,
  type EngineStepContext as Context } from './rules';
import type { ChoicePrompt, EquipSlot, PlayerState as Player } from './types';

function discardCost(ctx: Context, p: Player, id: string) {
  const slot = (Object.keys(p.equips) as EquipSlot[]).find(s => p.equips[s]?.id === id);
  const card = slot ? removeEquipSlot(p, slot)! : takeCard(p, id);
  pushToDiscard(ctx.state, card);
  if (slot) onLoseEquippedCard(ctx, p, card);
}

export function choose(ctx: Context, p: Player, prompt: ChoicePrompt, ids: string[]): boolean {
  const { state } = ctx;
  if (new Set(ids).size !== ids.length ||
      (ids.length !== prompt.count && !(ids.length === 0 && prompt.pass)) ||
      ids.some(id => !prompt.cards.some(c => c.id === id))) return false;
  const top = state.stack.at(-1);
  const [id] = ids;
  if (!top) return false;
  switch (prompt.reason) {
    case 'purge':
    case 'purgeCost':
      if(!payPurge(ctx,p,ids))return false;
      break;
    case 'mirror':
    case 'strings':
    case 'embers':
    case 'abyss':
      if (top.type !== 'MYTH_OFFER' || top.reason !== prompt.reason || top.targetId !== p.id ||
        !answerMyth(ctx, top, ids)) return false;
      break;
    case 'wugu': {
      if (top.type !== 'FEAST') return false;
      const index = top.pool.findIndex(c => c.id === id);
      if (index < 0) return false;
      const [card] = top.pool.splice(index, 1);
      p.hand.push(card);
      emitShowcase(ctx, p, card, '五谷丰登', card.name, 'deck');
      emitLog(ctx, getHeroName(p) + '获得了' + cardLabel(card) + '。');
      break;
    }
    case 'reveal': {
      if (top.type !== 'TRICK_PART' || top.effect !== 'huogong') return false;
      const card = p.hand.find(c => c.id === id);
      if (!card) return false;
      emitShowcase(ctx, p, card, '火攻示牌', card.name, 'hand');
      emitLog(ctx, getHeroName(p) + '展示了' + cardLabel(card) + '。', 'highlight');
      state.stack.pop();
      state.stack.push({ type: 'BURN', sourceId: top.sourceId, targetId: p.id, suit: effectiveSuit(p, card),
        revealed: card, trickCard: top.trickCard });
      break;
    }
    case 'burn':
      if (top.type !== 'BURN') return false;
      state.stack.pop();
      if (id) {
        const cost = takeCard(p, id);
        pushToDiscard(state, cost);
        emitLog(ctx, getHeroName(p) + '弃置' + cardLabel(cost) + '，引火攻营。', 'danger');
        emitVfx(ctx, p.id, top.targetId, 'fire');
        state.stack.push({ type: 'RESOLVE_DAMAGE', targetId: top.targetId, sourceId: p.id, amount: 1,
          element: 'fire', causeCard: top.trickCard });
      }
      break;
    case 'duel': {
      if (top.type !== 'COMPARE') return false;
      const source = getPlayer(state, top.sourceId);
      const a = takeCard(source, top.offeredId);
      const b = takeCard(p, id);
      const rank = top.skillId === 'dieyu' ? dreamRank(a) : a.rank;
      const won = rank > b.rank;
      const winner = won ? source : p;
      const loser = won ? p : source;
      emitShowcase(ctx, source, a, '发起拼点', a.name, 'hand');
      emitShowcase(ctx, p, b, '应战拼点', b.name, 'hand');
      const bonus = rank > a.rank ? '（梦蝶加至' + rank + '点）' : '';
      emitLog(ctx, getHeroName(source) + cardLabel(a) + bonus + '与' + getHeroName(p) + cardLabel(b) +
        '拼点，' + getHeroName(winner) + '获胜。', 'highlight');
      pushToDiscard(state, a);
      if (top.skillId === 'dieyu' && won) {
        source.hand.push(b);
        emitVfx(ctx, p.id, source.id, 'steal');
      } else pushToDiscard(state, b);
      state.stack.pop();
      emitVfx(ctx, winner.id, loser.id, 'duel');
      if (top.skillId === 'dieyu' && won) {
        p.faceDown = true;
        p.myth.sleepOwner = source.id;
        emitLog(ctx, getHeroName(p) + '翻面入梦，拼点牌被魔小乔夺走。若未被唤醒，其出牌阶段也将被窃走。', 'danger');
      } else {
        state.stack.push({ type: 'RESOLVE_DAMAGE', sourceId: top.skillId === 'dieyu' ? null : winner.id,
          targetId: loser.id, amount: 1, element: 'normal', isHpLoss: top.skillId === 'dieyu' });
      }
      break;
    }
    case 'swords':
      if (top.type !== 'RESOLVE_SHA') return false;
      if (id) discardCost(ctx, p, id);
      else drawCards(ctx, getPlayer(state, top.sourceId), 1);
      emitLog(ctx, id ? '【雌雄双股剑】目标弃置一张手牌。' : '【雌雄双股剑】攻击者摸一张牌。');
      break;
    case 'ice':
      if (top.type !== 'RESOLVE_DAMAGE') return false;
      if (id) {
        state.stack.pop();
        emitLog(ctx, '【寒冰剑】防止本次伤害，依次弃置目标的牌。', 'highlight');
        for (let n = 2; n > 0; n--) {
          state.stack.push({ type: 'ZONE_PICK', mode: 'ice', actorId: p.id,
            targetId: top.targetId, reasonTitle: '寒冰剑 · ' + n + '/2' });
        }
      }
      break;
    case 'axe':
      if (top.type !== 'AXE') return false;
      state.stack.pop();
      if (id) {
        ids.forEach(c => discardCost(ctx, p, c));
        state.stack.push(top.hit);
        emitLog(ctx, '【贯石斧】弃置两张牌，强行命中！', 'danger');
      }
      break;
  }
  state.prompt = null;
  return true;
}
