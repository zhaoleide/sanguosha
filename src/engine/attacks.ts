import { HEROES } from './heroes';
import { CARD_META, isRedSuit, isShaCard } from './cards';
import {
  adjustHostility, cardLabel, drawCards, effectiveSuit, emitCutin, emitLog, emitShowcase,
  emitVfx, flipJudgeCard, getHeroName, getPlayer, hasHero, strikeStyle, type EngineStepContext as Context,
} from './rules';
import { onPlay, trigger } from './powers';
import { strikeTerms } from './combatGuide';
import { spearCount } from './mythState';
import type { CardInstance, CardName, DamageFrame, GameState, PlayerState as Player, ShaFrame } from './types';

export function attack(
  ctx: Context, p: Player, card: CardInstance | undefined, name: CardName, targets: string[],
  options: { forced?: boolean; colorless?: boolean; free?: boolean } = {}
) {
  const colorless = !card || options.colorless;
  if (card && !options.forced) {
    onPlay(ctx, p, name, card, options.colorless);
    if (!options.free) p.shaUsedCount++;
    if (p.myth.wingOwner) {
      const ownerId = p.myth.wingOwner;
      const owner = getPlayer(ctx.state, ownerId);
      if (owner.alive && hasHero(owner, 'shen_xiaoqiao')) {
        delete p.myth.wingOwner;
        ctx.state.stack.push({ type: 'PHOENIX', sourceId: p.id, targetId: targets[0], ownerId });
      }
    }
    if (hasHero(p, 'zhangfei')) {
      if (p.shaUsedCount === 2) {
        trigger(ctx, p, 'duanhe', '摸两张牌', true);
        drawCards(ctx, p, 2);
      } else if (p.shaUsedCount > 2) emitCutin(ctx, p, 'paoxiao', false);
    }
  }
  if (hasHero(p, 'shen_zhaoyun') && ctx.state.players[ctx.state.turnIndex] === p) {
    const before = spearCount(p);
    for (const id of targets) p.turnUses['spear:' + id] = true;
    const count = spearCount(p);
    const bonus = Math.floor(count / 2) - Math.floor(before / 2);
    if (bonus) {
      drawCards(ctx, p, bonus);
      trigger(ctx, p, 'qijin', '龙枪转战' + count + '席，摸' + bonus + '张牌');
    }
  }
  const terms = strikeTerms(ctx.state, p, card, name, colorless);
  if (terms.name !== name) emitLog(ctx, '东风卷刃，普通杀化为火杀。', 'highlight');
  name = terms.name;
  const { damageAmount, double, redBlade, ignoreArmor, element } = terms;
  p.jiuActive = false;
  if (redBlade) trigger(ctx, p, 'chixin', '红色杀无视防具');
  if (double) emitCutin(ctx, p, 'wushuang');
  const victims = targets.map(id => getPlayer(ctx.state, id));
  const title = CARD_META[name].title;
  const names = victims.map(getHeroName).join('、');
  if (card) emitShowcase(ctx, p, card, title + ' → ' + names, name);
  emitLog(ctx, getHeroName(p) + ' 对 ' + names + ' 出【' + title + '】' +
    (damageAmount > 1 ? '（酒助锋芒，伤害+1）' : '') + '！', 'danger');
  for (const target of victims) {
    adjustHostility(ctx.state, p.id, target.id, 'attack');
    const style = !card && element === 'fire' ? 'phoenix' :
      hasHero(p, 'shen_zhaoyun') ? 'spear' : p.myth.preyId === target.id ? 'fang' : strikeStyle(p, element);
    emitVfx(ctx, p.id, target.id, style, damageAmount > 1);
  }
  for (const target of victims.reverse()) {
    ctx.state.stack.push({
      type: 'RESOLVE_SHA', sourceId: p.id, targetId: target.id, shaCard: card,
      virtualName: name, element, damageAmount, shansNeeded: double ? 2 : 1,
      shansProvided: 0, ignoreArmor, colorless, triedLiuli: false,
      triedEightTrigrams: false, triedHujia: false, hujiaCandidates: [],
    });
  }
}

export function asAttack(card: CardInstance, skill?: string): CardName {
  if (skill === 'longxiang') return 'thunder_sha';
  return isShaCard(card.name) ? card.name : 'sha';
}

export function hitOf(top: ShaFrame): DamageFrame {
  return {
    type: 'RESOLVE_DAMAGE', sourceId: top.sourceId, targetId: top.targetId,
    amount: top.damageAmount, element: top.element, causeCard: top.shaCard,
    isShaHit: true, ignoreArmor: top.ignoreArmor, charged: top.damageAmount > 1,
  };
}

export function confirmAttack(ctx: Context, frame: ShaFrame, source: Player, target: Player) {
  if (frame.targetConfirmed) return;
  frame.targetConfirmed = true;
  if (source.alive && hasHero(source, 'machao')) {
    emitCutin(ctx, source, 'tieji', false);
    const result = flipJudgeCard(ctx, source, '铁骑', (_, suit) => isRedSuit(suit));
    if (result.card && result.passed) {
      frame.unavoidable = true;
      emitLog(ctx, '【铁骑】判定为红色，' + getHeroName(target) + '无法闪避。', 'danger');
    }
  }
  if (source.alive && source.equips.weapon?.name === 'twin_swords' && opposite(source, target)) {
    if (target.hand.length) {
      ctx.state.prompt = {
        type: 'CHOOSE_CARDS', reason: 'swords', playerId: target.id, title: '雌雄双股剑',
        promptText: '弃置一张手牌，或让' + getHeroName(source) + '摸一张牌。', cards: [...target.hand],
        count: 1, targetId: source.id, pass: '让对方摸牌',
      };
    } else {
      drawCards(ctx, source, 1);
      emitLog(ctx, '【雌雄双股剑】目标没有手牌，' + getHeroName(source) + '摸一张牌。');
    }
  }
}

function opposite(a: Player, b: Player) {
  return HEROES[a.heroId].gender !== HEROES[b.heroId].gender;
}

export function hasIceTarget(p: Player) {
  return p.hand.length > 0 || Object.values(p.equips).some(Boolean);
}

export function offerIce(state: GameState, hit: DamageFrame, source: Player | null, target: Player) {
  if (!hit.isShaHit || hit.triedIce || !source?.alive || source.equips.weapon?.name !== 'ice_sword' || !hasIceTarget(target)) return false;
  hit.triedIce = true;
  state.prompt = {
    type: 'CHOOSE_CARDS', reason: 'ice', playerId: source.id, title: '寒冰剑',
    promptText: '防止对' + getHeroName(target) + '造成的伤害，改为依次弃置其两张手牌或装备？',
    cards: [source.equips.weapon], targetId: target.id, count: 1, pass: '照常造成伤害',
  };
  return true;
}

export function axeCost(p: Player) {
  return [...p.hand, ...Object.values(p.equips).filter((c): c is CardInstance => !!c && c.name !== 'stone_axe')];
}

export function spearCards(p: Player, firstId: string, secondId: string) {
  if (firstId === secondId || p.equips.weapon?.name !== 'serpent_spear') return;
  const first = p.hand.find(c => c.id === firstId);
  const second = p.hand.find(c => c.id === secondId);
  if (!first || !second) return;
  return { first, second, mixed: mixedColors(p, first, second) };
}

export function mixedColors(p: Player, first: CardInstance, second: CardInstance) {
  return isRedSuit(effectiveSuit(p, first)) !== isRedSuit(effectiveSuit(p, second));
}

export function showSpear(ctx: Context, p: Player, first: CardInstance, second: CardInstance) {
  emitLog(ctx, getHeroName(p) + '发动【丈八蛇矛】，将' + cardLabel(first) + '与' + cardLabel(second) + '合为一张【杀】。', 'highlight');
}
