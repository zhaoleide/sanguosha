import { attack } from './attacks';
import { CARD_META, isRedSuit } from './cards';
import { unchain } from './mythState';
import {
  effectiveSuit, emitLog, emitVfx, getHeroName, getOtherAlivePlayersInOrder, getPlayer, hasHero,
  hasKongchengImmunity, healPlayer, onLoseEquippedCard, pushToDiscard, removeEquipSlot, takeCard,
  type EngineStepContext as Context,
} from './rules';
import { randomHand, trigger } from './triggers';
import type { EquipSlot, MythFrame, MythOffer, PlayerState as Player } from './types';

function offer(ctx: Context, f: MythOffer, p: Player) {
  const { state } = ctx;
  const source = getPlayer(state, f.sourceId);
  const name = getHeroName(source);
  let cards = [...p.hand];
  let count = 1;
  let title: string;
  let promptText: string;
  let pass: string;
  let targetId = source.id;
  switch (f.reason) {
    case 'mirror': {
      const partner = getPlayer(state, f.otherId);
      targetId = partner.id;
      title = '血镜 · 献祭';
      promptText = '将一张手牌献给' + name + '，或承受来自' + getHeroName(partner) +
        '的1点伤害。双方作出选择后再结算伤害，随后缔结同命。';
      pass = '承受伤害';
      break;
    }
    case 'embers':
      if (p.myth.emberOwner !== source.id || !hasHero(source, 'mo_lubu')) return;
      cards = cards.filter(c => isRedSuit(effectiveSuit(p, c)));
      title = '狱火 · 焚身';
      promptText = '弃一张红色手牌扑灭狱火，否则承受1点火焰伤害' +
        (p === source ? '。火已烧回源头，不会再传。' : '，并将火传给下一席。');
      pass = '任其燃烧';
      break;
    case 'strings':
      cards = cards.filter(c => isRedSuit(effectiveSuit(p, c)));
      title = '悬丝 · 替命';
      promptText = name + '将受到' + f.hit.amount + '点' +
        ({ normal: '普通', fire: '火焰', thunder: '雷电' })[f.hit.element] +
        '伤害。弃一张红色手牌割断命线，否则改由你承受，依你的防具与技能结算。';
      pass = '代受此击';
      break;
    case 'abyss':
      if (!p.chained || p.myth.abyssOwner !== source.id || !hasHero(source, 'mo_zhenji')) return;
      count = 2;
      title = '沉渊 · 求生';
      promptText = '选两张手牌依次沉入牌堆底，否则' +
        (p.maxHp > 1 ? '体力上限永久降低1点。' : '你仅余1点上限，将流失1点体力。') + '结算后解除连环。';
      pass = p.maxHp > 1 ? '减上限' : '流失体力';
      break;
  }
  state.stack.push(f);
  if (cards.length < count) {
    emitLog(ctx, getHeroName(p) + '无牌可付，' + pass + '。', 'danger');
    answerMyth(ctx, f, []);
    return;
  }
  state.prompt = { type: 'CHOOSE_CARDS', reason: f.reason, playerId: p.id, title, promptText,
    targetId, cards, count, pass };
}

// Empty hands and explicit passes use the same continuation. The prompt
// validator has checked eligibility; re-check ownership before any mutation.
export function answerMyth(ctx: Context, f: MythOffer, ids: string[]) {
  const { state } = ctx;
  const p = getPlayer(state, f.targetId);
  const source = getPlayer(state, f.sourceId);
  if (!p.alive || ids.some(id => !p.hand.some(c => c.id === id))) return false;
  const pact = state.stack.at(-2);
  if (f.reason === 'mirror' && pact?.type !== 'BLOOD_PACT') return false;
  state.stack.pop();
  const cards = ids.map(id => takeCard(p, id));
  const paid = !!cards.length;
  const name = getHeroName(p);
  switch (f.reason) {
    case 'mirror':
      if (paid) {
        source.hand.push(...cards);
        emitVfx(ctx, p.id, source.id, 'steal');
        emitLog(ctx, name + '向血镜献上一张手牌。');
      } else if (pact?.type === 'BLOOD_PACT') {
        pact.refused.push(p.id);
        emitLog(ctx, name + '拒绝献祭，镜面出现血痕。', 'danger');
      }
      break;
    case 'strings':
      if (paid) {
        pushToDiscard(state, ...cards);
        emitLog(ctx, name + '以红牌割断牵丝，伤害仍由' + getHeroName(source) + '承受。', 'highlight');
        state.stack.push(f.hit);
      } else {
        emitVfx(ctx, source.id, p.id, 'strings');
        emitLog(ctx, name + '被牵丝抽至台前，替' + getHeroName(source) + '承受此击。', 'danger');
        state.stack.push({ ...f.hit, targetId: p.id, triedTianxiang: false });
      }
      break;
    case 'embers':
      delete p.myth.emberOwner;
      if (paid) {
        pushToDiscard(state, ...cards);
        emitLog(ctx, name + '弃红牌扑灭狱火，火势中断。', 'heal');
      } else {
        const next = p !== source && getOtherAlivePlayersInOrder(state, p.id)[0];
        if (next) next.myth.emberOwner = source.id;
        trigger(ctx, source, 'yuhuo', name + '被狱火吞没' + (next ? '，火蔓延到' + getHeroName(next) : '，余烬熄灭'), true);
        emitVfx(ctx, source.id, p.id, 'fire');
        state.stack.push({ type: 'RESOLVE_DAMAGE', sourceId: source.id, targetId: p.id, element: 'fire', amount: 1 });
      }
      break;
    case 'abyss':
      unchain(p);
      if (paid) {
        state.drawPile.push(...cards);
        emitLog(ctx, name + '将两张手牌沉至牌堆底，挣脱玄潮。', 'heal');
      } else if (p.maxHp > 1) {
        p.maxHp--;
        p.hp = Math.min(p.hp, p.maxHp);
        trigger(ctx, source, 'chenyuan', name + '的体力上限降至' + p.maxHp, true);
        emitVfx(ctx, p.id, source.id, 'abyss');
        if ((source.myth.devoured ?? 0) < 2) {
          source.myth.devoured = (source.myth.devoured ?? 0) + 1;
          source.maxHp++;
          emitLog(ctx, '魔甄姬吞下命魂，体力上限升至' + source.maxHp + '。', 'danger');
          healPlayer(ctx, source, 1, '【沉渊】');
        }
      } else {
        trigger(ctx, source, 'chenyuan', name + '仅余一点上限，改为流失1点体力', true);
        state.stack.push({ type: 'RESOLVE_DAMAGE', sourceId: source.id, targetId: p.id,
          element: 'normal', amount: 1, isHpLoss: true });
      }
      break;
  }
  return true;
}

const breakOrder: EquipSlot[] = ['armor', 'weapon', 'plusHorse', 'minusHorse', 'treasure'];

export function resolveMyth(ctx: Context, f: MythFrame) {
  const { state } = ctx;
  state.stack.pop();
  const source = getPlayer(state, f.sourceId);
  if (!source.alive) return;
  if (f.type === 'BLOOD_PACT') {
    const targetId = f.pair[f.cursor++];
    if (targetId && targetId !== source.id) {
      state.stack.push(f, { type: 'MYTH_OFFER', sourceId: source.id, targetId, reason: 'mirror',
        otherId: f.pair.find(id => id !== targetId)! });
      return;
    }
    state.stack.push({ type: 'LINK_MIRRORS', sourceId: source.id, pair: f.pair });
    // Both reflections are committed before the first rescue. A fatal first
    // wound doesn't cancel the other reflection that was already chosen.
    for (const targetId of [...f.refused].reverse()) {
      const partner = f.pair.find(id => id !== targetId)!;
      emitVfx(ctx, partner, targetId, 'duel');
      state.stack.push({ type: 'RESOLVE_DAMAGE', sourceId: partner, targetId, amount: 1, element: 'normal' });
    }
    return;
  }
  if (f.type === 'LINK_MIRRORS') {
    const pair = f.pair.map(id => getPlayer(state, id));
    if (hasHero(source, 'mo_diaochan') && pair.every(t => t.alive)) {
      for (const t of pair) t.myth.bloodOwner = source.id;
      emitVfx(ctx, pair[0].id, pair[1].id, 'blood');
      trigger(ctx, source, 'tongming', pair.map(getHeroName).join('与') + '结下血契，一人受伤，另一人流失体力');
    }
    return;
  }
  const p = getPlayer(state, f.targetId);
  if (!p.alive) return;
  if (f.type === 'MYTH_OFFER') return offer(ctx, f, p);
  if (f.type === 'DRAGON_RETURN') {
    if (!hasHero(source, 'shen_zhaoyun') || hasKongchengImmunity(p)) return;
    trigger(ctx, source, 'yunteng', '回身一枪，以无色雷杀反击' + getHeroName(p), true);
    attack(ctx, source, undefined, 'thunder_sha', [p.id]);
    return;
  }
  if (f.type === 'PHOENIX') {
    const owner = getPlayer(state, f.ownerId);
    if (!owner.alive || !hasHero(owner, 'shen_xiaoqiao') || hasKongchengImmunity(p)) return;
    trigger(ctx, owner, 'fengyu', '凤凰循刃而起，追击' + getHeroName(p), true);
    attack(ctx, source, undefined, 'fire_sha', [p.id]);
    return;
  }
  const slot = breakOrder.find(slot => p.equips[slot]);
  let detail = '已无牌可破';
  if (slot) {
    const card = removeEquipSlot(p, slot)!;
    detail = '击碎【' + CARD_META[card.name].title + '】';
    pushToDiscard(state, card);
    onLoseEquippedCard(ctx, p, card);
  } else if (p.hand.length) {
    randomHand(ctx, p);
    detail = '击落一张手牌';
  }
  emitLog(ctx, '【天征】第' + f.strike + '轮，' + getHeroName(p) + detail + '，天雷随至。', 'danger');
  emitVfx(ctx, source.id, p.id, 'halberd');
  state.stack.push({ type: 'RESOLVE_DAMAGE', sourceId: source.id, targetId: p.id, element: 'thunder', amount: 1 });
}
