import { isRedSuit, isShaCard } from './cards';
import { HEROES } from './heroes';
import {
  drawCards, drawOneFromDeck, effectiveSuit, emitCutin, emitDefense, emitLog, emitVfx,
  flipJudgeCard, getHeroName, getOtherAlivePlayersInOrder, getPlayer, hasHero, healPlayer,
  pushToDiscard, type EngineStepContext as Context,
} from './rules';
import type { CampaignFrame, CardInstance, CardName, DamageFrame, PlayerState as Player } from './types';

export function trigger(ctx: Context, p: Player, skill: string, detail: string, major = false) {
  const def = HEROES[p.heroId].skills.find(s => s.id === skill);
  if (!def || !hasHero(p, p.heroId)) return;
  emitCutin(ctx, p, skill, major);
  emitLog(ctx, getHeroName(p) + '发动【' + def.name + '】，' + detail + '。', 'highlight');
}

function first(p: Player, skill: string) {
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

export function initialStars(ctx: Context, p: Player) {
  if (!hasHero(p, 'shen_zhugeliang')) return;
  for (let i = 0; i < 7; i++) {
    const card = drawOneFromDeck(ctx);
    if (card) p.stars.push(card);
  }
  trigger(ctx, p, 'xingpan', '置七颗星于武将牌旁', true);
}

export function beginTurn(ctx: Context, p: Player): boolean {
  // A turn may end with the current player dead, bypassing their finish phase.
  for (const other of ctx.state.players) {
    other.turnUses = {};
    other.silenced = false;
  }
  if (p.faceDown) {
    p.faceDown = false;
    emitLog(ctx, getHeroName(p) + '从背面翻回正面，跳过此回合。', 'danger');
    for (const other of getOtherAlivePlayersInOrder(ctx.state, p.id)) {
      if (!hasHero(other, 'mo_xiaoqiao')) continue;
      trigger(ctx, other, 'shimeng', '吞食残梦，摸两张牌');
      drawCards(ctx, other, 2);
    }
    return false;
  }
  if (hasHero(p, 'sunce')) {
    if (!p.awakened && p.hp <= 2 && p.maxHp > 1) {
      p.awakened = true;
      p.maxHp--;
      p.hp = Math.min(p.hp, p.maxHp);
      trigger(ctx, p, 'hunzi', '觉醒后体力上限减少1点，摸牌与出杀次数增加', true);
      healPlayer(ctx, p, 1, '【魂姿】');
    }
    if (p.awakened) p.extraShaAllowance++;
  }
  return true;
}

export function bonusDraw(ctx: Context, p: Player) {
  if (hasHero(p, 'liubei') && p.role === 'monarch' &&
      getOtherAlivePlayersInOrder(ctx.state, p.id).some(t => HEROES[t.heroId].faction === 'shu')) {
    trigger(ctx, p, 'juyi', '与蜀将同心，多摸一张');
    return 1;
  }
  if (hasHero(p, 'sunce') && p.awakened) {
    emitLog(ctx, '孙策因【魂姿】多摸一张牌。', 'highlight');
    return 1;
  }
  return 0;
}

export function finishTurn(ctx: Context, p: Player) {
  if (hasHero(p, 'xingcai') && p.hp < p.maxHp && !p.shield) {
    p.shield = 1;
    trigger(ctx, p, 'chenyi', '获得1点护盾');
  }
  if (hasHero(p, 'bulianshi') && p.hand.length <= p.hp) {
    drawCards(ctx, p, 1);
    trigger(ctx, p, 'shuyi', '摸一张牌');
  }
  if (hasHero(p, 'dongzhuo') && ctx.state.players.some(t => t.alive && t.hp < p.hp)) {
    trigger(ctx, p, 'benghuai', '流失1点体力');
    ctx.state.stack.push({ type: 'RESOLVE_DAMAGE', targetId: p.id, sourceId: null, amount: 1, element: 'normal', isHpLoss: true });
  }
}

export function onConvert(ctx: Context, p: Player, skill: string) {
  if (skill === 'fan') {
    emitLog(ctx, '【朱雀羽扇】将普通杀化成火杀。', 'highlight');
    return;
  }
  trigger(ctx, p, skill, '转化牌名');
  if (skill === 'longxiang' && first(p, 'yunteng')) {
    trigger(ctx, p, 'yunteng', '摸一张牌');
    drawCards(ctx, p, 1);
  }
}

export function onPlay(ctx: Context, p: Player, name: CardName, card: CardInstance, colorless = false) {
  const redSha = isShaCard(name) && !colorless && isRedSuit(effectiveSuit(p, card));
  if (hasHero(p, 'sunce') && (name === 'juedou' || redSha) && first(p, 'jiang')) {
    drawCards(ctx, p, 1);
    trigger(ctx, p, 'jiang', '摸一张牌');
  }
  if (hasHero(p, 'ganning') && name === 'guohe' && first(p, 'jinfan')) {
    drawCards(ctx, p, 1);
    trigger(ctx, p, 'jinfan', '摸一张牌');
  }
}

export function onDodge(ctx: Context, p: Player, attacker: Player) {
  if (attacker.alive && hasHero(p, 'zhangjiao') && first(p, 'leiji')) {
    trigger(ctx, p, 'leiji', '对' + getHeroName(attacker) + '造成1点雷电伤害', true);
    emitVfx(ctx, p.id, attacker.id, 'thunder');
    ctx.state.stack.push({ type: 'RESOLVE_DAMAGE', sourceId: p.id, targetId: attacker.id, amount: 1, element: 'thunder' });
  }
}

export function modifyDamage(ctx: Context, hit: DamageFrame, source: Player | null, target: Player, amount: number) {
  if (source && hit.isShaHit && hasHero(source, 'mo_zhaoyun') && source.hp <= 2 && first(source, 'gulong')) {
    trigger(ctx, source, 'gulong', '伤害增加1点');
    amount++;
  }
  if (!hit.ignoreArmor && target.equips.armor?.name === 'rattan' && hit.element === 'fire') {
    amount++;
    emitLog(ctx, '【藤甲】遇火，伤害增加1点。', 'danger');
  }
  if (source?.faceDown && hasHero(target, 'zoushi')) {
    trigger(ctx, target, 'miyin', '伤害减少1点');
    amount--;
  }
  if (amount > 0 && hasHero(target, 'shen_zhenji') && hit.element !== 'normal' && first(target, 'luoshui')) {
    trigger(ctx, target, 'luoshui', '减免1点属性伤害并摸一张牌');
    drawCards(ctx, target, 1);
    amount--;
  }
  if (amount > 0 && target.shield > 0) {
    amount--;
    target.shield--;
    emitDefense(ctx, target.id, 'guard');
    emitLog(ctx, getHeroName(target) + '消耗护盾，抵消了1点伤害。', 'heal');
    const owner = target.shieldOwner && getPlayer(ctx.state, target.shieldOwner);
    if (owner && owner.alive && hasHero(owner, 'shen_diaochan')) {
      drawCards(ctx, owner, 1);
      drawCards(ctx, target, 1);
      trigger(ctx, owner, 'yueying', '与' + getHeroName(target) + '各摸一张牌', true);
    }
    delete target.shieldOwner;
  }
  return amount;
}

// Take a snapshot of the linked group before any rescue, redirection or retaliation.
// Damage continuations run clockwise, after the current target's dying/skill windows.
export function spreadDamage(ctx: Context, target: Player, hit: DamageFrame, amount: number) {
  if (!target.chained || hit.element === 'normal' || hit.propagated) return;
  const group = getOtherAlivePlayersInOrder(ctx.state, target.id).filter(p => p.chained);
  target.chained = false;
  for (const p of group) p.chained = false;
  if (group.length) {
    emitLog(ctx, '连环解除，' + amount + '点' + (hit.element === 'fire' ? '火焰' : '雷电') +
      '伤害依次传至' + group.map(getHeroName).join('、') + '。', 'danger');
  }
  for (const p of group.reverse()) {
    ctx.state.stack.push({
      type: 'RESOLVE_DAMAGE', targetId: p.id, sourceId: hit.sourceId, amount,
      element: hit.element, causeCard: hit.causeCard, propagated: true,
    });
  }
}

export function afterHit(ctx: Context, frame: Extract<CampaignFrame, { type: 'AFTER_HIT' }>) {
  const { state } = ctx;
  const source = frame.sourceId ? getPlayer(state, frame.sourceId) : null;
  const target = getPlayer(state, frame.targetId);
  for (const p of [source, target]) {
    if (p?.alive && hasHero(p, 'shen_lubu')) {
      p.rage = Math.min(6, p.rage + frame.amount);
      trigger(ctx, p, 'tianwei', '战意积蓄至' + p.rage + '点');
    }
  }
  if (source?.alive) {
    if (hasHero(source, 'mo_diaochan') && state.players[state.turnIndex] === source && first(source, 'jingshi')) {
      emitCutin(ctx, source, 'jingshi');
      healPlayer(ctx, source, 1, '【镜噬】');
    }
    if (hasHero(source, 'mo_zhenji') && frame.element !== 'normal' && first(source, 'nishui')) {
      trigger(ctx, source, 'nishui', '摸一张牌');
      drawCards(ctx, source, 1);
    }
    if (hasHero(source, 'sunluban') && frame.isSha && (target.silenced || target.skillsLost) && first(source, 'jianmei')) {
      trigger(ctx, source, 'jianmei', '摸两张牌');
      drawCards(ctx, source, 2);
    }
    if (hasHero(source, 'zhangliao') && frame.isSha && first(source, 'zhiti') && target.alive && target.hand.length) {
      trigger(ctx, source, 'zhiti', '弃置' + getHeroName(target) + '一张手牌');
      randomHand(ctx, target);
    }
  }
  if (!target.alive) return;
  if (hasHero(target, 'xunyu')) {
    const count = Math.min(target.maxHp, 5) - target.hand.length;
    if (count > 0) {
      trigger(ctx, target, 'jieming', '补摸' + count + '张手牌');
      drawCards(ctx, target, count);
    }
  }
  if (!source?.alive || source === target) return;
  if (hasHero(target, 'simayi') && source.hand.length) {
    trigger(ctx, target, 'fankui', '获得伤害来源一张手牌');
    randomHand(ctx, source, target);
  }
  if (hasHero(target, 'xiahoudun') && first(target, 'ganglie')) {
    emitCutin(ctx, target, 'ganglie');
    const result = flipJudgeCard(ctx, target, '刚烈', (_, suit) => suit !== 'heart');
    if (result.card && result.passed) {
      state.stack.push({ type: 'RESOLVE_DAMAGE', targetId: source.id, sourceId: target.id, amount: 1, element: 'normal' });
    }
  }
}

export function onLoss(ctx: Context, target: Player) {
  const active = ctx.state.players[ctx.state.turnIndex];
  if (active.alive && target !== active && hasHero(active, 'mo_zhugeliang')) {
    trigger(ctx, active, 'yinxi', '摸一张牌');
    drawCards(ctx, active, 1);
  }
}

export function rescueSelf(ctx: Context, p: Player) {
  if (p.hp > 0 || p.limitedUsed) return;
  if (hasHero(p, 'caojie')) {
    p.limitedUsed = true;
    emitCutin(ctx, p, 'shouxi');
    pushToDiscard(ctx.state, ...p.judges.splice(0));
    healPlayer(ctx, p, 2 - p.hp, '【守玺】');
  } else if (hasHero(p, 'shen_xiaoqiao')) {
    p.limitedUsed = true;
    p.chained = false;
    p.faceDown = false;
    emitCutin(ctx, p, 'niepan');
    healPlayer(ctx, p, 2 - p.hp, '【涅槃】');
    drawCards(ctx, p, 2);
  }
}
