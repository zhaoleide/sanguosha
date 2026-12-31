import { CARD_META, SUIT_LABEL } from './cards';
import { axeCost } from './attacks';
import { unchain } from './mythState';
import { afterHit } from './powers';
import {
  adjustHostility, canRespondWithCard, drawCards, drawOneFromDeck, effectiveDelayedName, effectiveSuit,
  emitLog, emitShowcase, emitVfx, flipJudgeCard, getAlivePlayersInOrder, getHeroName, getOtherAlivePlayersInOrder,
  getPlayer, onLoseEquippedCard, playableCards, pushToDiscard, pushTrickWithWuxie, removeEquipSlot,
  type EngineStepContext as Context,
} from './rules';
import type { CampaignFrame, CardInstance, PlayerState as Player } from './types';

type Part = Extract<CampaignFrame, { type: 'TRICK_PART' }>;
type Forced = Extract<CampaignFrame, { type: 'FORCE_SHA' }>;

export function useCampaignTrick(
  ctx: Context, p: Player, card: CardInstance, effect: Part['effect'], ids: string[]
) {
  const { state } = ctx;
  const title = CARD_META[effect].title;
  emitShowcase(ctx, p, card, title, effect);
  emitLog(ctx, getHeroName(p) + '使用了【' + title + '】。', 'highlight');
  if (effect === 'wugu') {
    const remaining = getAlivePlayersInOrder(state, p.id).map(t => t.id);
    const pool: CardInstance[] = [];
    for (let i = 0; i < remaining.length; i++) {
      const next = drawOneFromDeck(ctx);
      if (next) pool.push(next);
    }
    state.stack.push({ type: 'FEAST', sourceId: p.id, trickCard: card, remaining, pool });
    return;
  }
  const targets = effect === 'jiedao' ? ids.slice(0, 1) : getAlivePlayersInOrder(state, p.id)
    .filter(t => ids.includes(t.id)).map(t => t.id);
  for (const targetId of targets.reverse()) {
    adjustHostility(state, p.id, targetId, effect === 'tiesuo' && getPlayer(state, targetId).chained ? 'help' : 'attack');
    emitVfx(ctx, p.id, targetId, 'trick');
    pushTrickWithWuxie(state, card, effect, p.id, targetId, {
      type: 'TRICK_PART', sourceId: p.id, targetId, effect, trickCard: card, victimId: ids[1],
    });
  }
}

export function lightning(ctx: Context, p: Player, card: CardInstance, countered = false) {
  if (p.alive && !countered) {
    const result = flipJudgeCard(ctx, p, '闪电', (c, suit) => suit === 'spade' && c.rank >= 2 && c.rank <= 9);
    if (result.passed && result.card) {
      pushToDiscard(ctx.state, card);
      emitVfx(ctx, p.id, p.id, 'thunder');
      ctx.state.stack.push({ type: 'RESOLVE_DAMAGE', targetId: p.id, sourceId: null, causeCard: card,
        amount: 3, element: 'thunder' });
      return;
    }
  }
  const next = getOtherAlivePlayersInOrder(ctx.state, p.id)
    .find(t => !t.judges.some(c => effectiveDelayedName(c) === 'shandian'));
  if (next) {
    next.judges.push(card);
    emitLog(ctx, '【闪电】转移到' + getHeroName(next) + '的判定区。', 'highlight');
  } else pushToDiscard(ctx.state, card);
}

export function refuseAttack(ctx: Context, frame: Forced) {
  const p = getPlayer(ctx.state, frame.targetId);
  const source = getPlayer(ctx.state, frame.sourceId);
  if (frame.effect === 'kuilei') {
    ctx.state.stack.push({ type: 'RESOLVE_DAMAGE', targetId: p.id, sourceId: source.id, amount: 1, element: 'normal', isHpLoss: true });
  } else {
    const weapon = removeEquipSlot(p, 'weapon');
    if (!weapon) return;
    if (source.alive) source.hand.push(weapon);
    else pushToDiscard(ctx.state, weapon);
    onLoseEquippedCard(ctx, p, weapon);
    emitLog(ctx, getHeroName(p) + '交出了【' + CARD_META[weapon.name].title + '】。', 'highlight');
  }
}

export function resolveCampaign(ctx: Context, f: CampaignFrame) {
  const { state } = ctx;
  state.stack.pop();
  if (f.type === 'FEAST') {
    const targetId = f.remaining.shift();
    if (!targetId || !f.pool.length) {
      pushToDiscard(state, ...f.pool);
      return;
    }
    state.stack.push(f);
    if (getPlayer(state, targetId).alive) {
      pushTrickWithWuxie(state, f.trickCard, 'wugu', f.sourceId, targetId, {
        type: 'TRICK_PART', effect: 'wugu', targetId, sourceId: f.sourceId, trickCard: f.trickCard,
      });
    }
    return;
  }
  if (f.type === 'AFTER_HIT') return afterHit(ctx, f);
  const target = getPlayer(state, f.targetId);
  if (!target.alive) return;
  if (f.type === 'BONUS_DRAW') {
    drawCards(ctx, target, f.amount);
    return;
  }
  const source = getPlayer(state, f.sourceId);
  if (f.type === 'TRICK_PART') {
    switch (f.effect) {
      case 'tiesuo':
        if (target.chained) unchain(target);
        else target.chained = true;
        emitLog(ctx, getHeroName(target) + (target.chained ? '进入连环状态。' : '解除了连环。'), 'highlight');
        return;
      case 'jiedao':
        if (f.victimId) state.stack.push({ type: 'FORCE_SHA', sourceId: source.id, targetId: target.id, victimId: f.victimId, effect: 'jiedao' });
        return;
      case 'wugu': {
        const feast = state.stack.at(-1);
        if (feast?.type !== 'FEAST' || !feast.pool.length) return;
        state.prompt = { type: 'CHOOSE_CARDS', reason: 'wugu', playerId: target.id, title: '五谷丰登',
          promptText: '选择一张明牌加入手牌。还有' + feast.remaining.length + '人待选。', count: 1, cards: [...feast.pool] };
        return;
      }
      case 'huogong':
        if (!target.hand.length) return;
        state.stack.push(f);
        state.prompt = { type: 'CHOOSE_CARDS', reason: 'reveal', playerId: target.id, title: '火攻 · 示牌',
          targetId: source.id, promptText: '展示一张手牌，' + getHeroName(source) + '可弃置同花色手牌点火。', count: 1, cards: [...target.hand] };
        return;
    }
  }
  if (!source.alive) return;
  if (f.type === 'FORCE_SHA') {
    const victim = getPlayer(state, f.victimId);
    if (!victim.alive) return;
    if (!playableCards(target).some(c => canRespondWithCard(target, c, 'sha', state).valid) &&
        !(target.equips.weapon?.name === 'serpent_spear' && target.hand.length >= 2)) {
      refuseAttack(ctx, f);
      return;
    }
    state.stack.push(f);
    state.prompt = {
      type: 'ASK_RESPONSE_CARD', playerId: target.id, needed: 'sha', sourceId: source.id, targetId: f.victimId,
      promptText: (f.effect === 'kuilei' ? '【傀儡】' : '【借刀杀人】') + '向' + getHeroName(victim) +
        '出杀，否则' + (f.effect === 'kuilei' ? '流失1点体力。' : '交出武器。'),
    };
  } else if (f.type === 'COMPARE') {
    if (!target.hand.length || !source.hand.some(c => c.id === f.offeredId)) return;
    state.stack.push(f);
    state.prompt = { type: 'CHOOSE_CARDS', reason: 'duel', playerId: target.id, targetId: source.id,
      title: (f.skillId === 'quhu' ? '驱虎' : '蝶狱') + ' · 拼点',
      promptText: '选择一张手牌与' + getHeroName(source) + '比点数，同点你赢。' + (f.skillId === 'dieyu'
        ? '对方黑牌加3，最高13。若输，你的拼点牌归对方，你翻面入梦。'
        : '双方的牌均弃置。'), count: 1, cards: [...target.hand] };
  } else if (f.type === 'AXE') {
    const cards = axeCost(source);
    if (cards.length < 2) return;
    state.stack.push(f);
    state.prompt = { type: 'CHOOSE_CARDS', reason: 'axe', playerId: source.id, title: '贯石斧',
      promptText: '弃两张手牌或其他装备，令对' + getHeroName(target) + '的杀仍然命中。', count: 2, targetId: target.id,
      cards, pass: '放弃追击' };
  } else if (f.type === 'BURN') {
    const cards = source.hand.filter(c => effectiveSuit(source, c) === f.suit);
    if (!cards.length) {
      emitLog(ctx, '没有同花色手牌，【火攻】结束。');
      return;
    }
    state.stack.push(f);
    state.prompt = { type: 'CHOOSE_CARDS', reason: 'burn', playerId: source.id, title: '火攻 · 点火',
      promptText: '弃置一张' + SUIT_LABEL[f.suit] + '手牌，对' + getHeroName(target) + '造成1点火焰伤害。',
      count: 1, cards, revealed: f.revealed, targetId: target.id, pass: '放弃火攻' };
  }
}
