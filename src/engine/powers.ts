import { isRedSuit, isShaCard } from './cards';
import { useScroll } from './relics';
import { HEROES } from './heroes';
import {
  drawCards, drawOneFromDeck, effectiveSuit, emitCutin, emitDefense, emitLog, emitVfx,
  flipJudgeCard, getHeroName, getOtherAlivePlayersInOrder, getPlayer, hasHero, healPlayer,
  completeHunt, pushToDiscard, type EngineStepContext as Context,
} from './rules';
import type { CampaignFrame, CardInstance, CardName, DamageFrame, PlayerState as Player } from './types';
import { advanceMoon, becomeDragon, cleanse, feedMirror, finishMyths, gatherTide } from './mythHooks';
import { damagePlan } from './combatGuide';
import { expireRound, unchain } from './mythState';
import { first, randomHand, trigger } from './triggers';
export { randomHand, trigger } from './triggers';

export function initialPowers(ctx: Context, p: Player) {
  if (hasHero(p, 'shen_lubu')) p.rage = 2;
  if (hasHero(p, 'shen_zhenji')) p.myth.tide = 1;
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
  expireRound(ctx.state, p);
  if (p.faceDown) {
    p.faceDown = false;
    emitLog(ctx, getHeroName(p) + '从背面翻回正面，跳过此回合。', 'danger');
    for (const other of getOtherAlivePlayersInOrder(ctx.state, p.id)) {
      if (!hasHero(other, 'mo_xiaoqiao')) continue;
      trigger(ctx, other, 'shimeng', '吞食残梦，摸两张牌');
      drawCards(ctx, other, 2);
      if (p.myth.sleepOwner === other.id) {
        p.myth.rested = true;
        ctx.state.dreamSeat = p.seat;
        ctx.state.turnIndex = other.seat;
        trigger(ctx, other, 'youmeng', '夺走' + getHeroName(p) + '的出牌阶段，破晓后牌局从下一席继续', true);
      }
    }
    delete p.myth.sleepOwner;
    return false;
  }
  delete p.myth.rested;
  delete p.myth.sleepOwner;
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
  finishMyths(ctx, p);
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
  useScroll(ctx,p,name);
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
  if (attacker.alive && hasHero(p, 'shen_zhaoyun') && first(p, 'turnSpear')) {
    ctx.state.stack.push({ type: 'DRAGON_RETURN', sourceId: p.id, targetId: attacker.id });
  }
  if (attacker.alive && hasHero(p, 'zhangjiao') && first(p, 'leiji')) {
    trigger(ctx, p, 'leiji', '对' + getHeroName(attacker) + '造成1点雷电伤害', true);
    emitVfx(ctx, p.id, attacker.id, 'thunder');
    ctx.state.stack.push({ type: 'RESOLVE_DAMAGE', sourceId: p.id, targetId: attacker.id, amount: 1, element: 'thunder' });
  }
}

export function modifyDamage(ctx: Context, hit: DamageFrame, source: Player | null, target: Player) {
  const plan = damagePlan(ctx.state, hit, source, target);
  if(plan.edge&&source){
    source.turnUses.edge=true;
    emitLog(ctx,'远征 · 破阵，首次命中的杀伤害 +1。','highlight');
  }
  if (plan.pressure) emitLog(ctx,'讨伐决战，【杀】伤害 +'+plan.pressure+'。','danger');
  if (plan.blade) emitLog(ctx, '【古锭刀】寒锋破空！' + getHeroName(target) + ' 手无寸铁，伤害 +1！', 'danger');
  if (plan.bone && source) {
    source.turnUses.gulong = true;
    trigger(ctx, source, 'gulong', '伤害增加1点');
  }
  if (plan.wind) emitLog(ctx, '东风助燃，直击的火焰伤害增加1点。', 'danger');
  if (plan.fog && plan.sky) {
    delete target.myth.mist;
    trigger(ctx, plan.sky, 'gaitian', '大雾散去，' + getHeroName(target) + '免去此次伤害');
    emitDefense(ctx, target.id, 'guard');
  }
  if (plan.rattan) emitLog(ctx, '【藤甲】遇火，伤害增加1点。', 'danger');
  if (plan.charm) trigger(ctx, target, 'miyin', '伤害减少1点');
  if (plan.tide) {
    target.turnUses.luoshui = true;
    trigger(ctx, target, 'luoshui', '雷火归川，减免1点属性伤害并摸一张牌', true);
    gatherTide(ctx, target, 1);
    drawCards(ctx, target, 1);
  }
  if (plan.shield) {
    target.shield--;
    emitDefense(ctx, target.id, 'guard');
    emitLog(ctx, getHeroName(target) + '消耗护盾，抵消了1点伤害。', 'heal');
    const owner = target.shieldOwner && getPlayer(ctx.state, target.shieldOwner);
    if (owner && owner.alive && hasHero(owner, 'shen_diaochan')) {
      drawCards(ctx, owner, 1);
      if (target !== owner) drawCards(ctx, target, 1);
      trigger(ctx, owner, 'yueying', target === owner ? '月盾破碎，摸一张牌' : '与' + getHeroName(target) + '各摸一张牌', true);
      advanceMoon(ctx, owner);
    }
    delete target.shieldOwner;
  }
  if (plan.lion) emitLog(ctx, getHeroName(target) + ' 的【白银狮子】卸去重击，伤害降至 1 点。', 'highlight');
  return plan.amount;
}

// Take a snapshot of the linked group before any rescue, redirection or retaliation.
// Damage continuations run clockwise, after the current target's dying/skill windows.
export function spreadDamage(ctx: Context, target: Player, hit: DamageFrame, amount: number) {
  if (!target.chained || hit.element === 'normal' || hit.propagated) return;
  const group = getOtherAlivePlayersInOrder(ctx.state, target.id).filter(p => p.chained);
  unchain(target);
  for (const p of group) unchain(p);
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
  for (const p of new Set([source, target])) {
    if (p?.alive && hasHero(p, 'shen_lubu') && !p.myth.halberdSpent) {
      p.rage = Math.min(6, p.rage + frame.amount);
      trigger(ctx, p, 'tianwei', '战意积蓄至' + p.rage + '点');
    }
  }
  if (source?.alive) {
    if (state.players[state.turnIndex] === source) feedMirror(ctx, source);
    if (frame.isSha && source.myth.preyId === target.id) completeHunt(ctx, source);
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

export function rescueSelf(ctx: Context, p: Player, source: Player | null) {
  if (p.hp > 0 || p.limitedUsed) return;
  if (hasHero(p, 'mo_zhaoyun') && !p.awakened) {
    becomeDragon(ctx, p, source);
  } else if (hasHero(p, 'caojie')) {
    p.limitedUsed = true;
    emitCutin(ctx, p, 'shouxi');
    pushToDiscard(ctx.state, ...p.judges.splice(0));
    healPlayer(ctx, p, 2 - p.hp, '【守玺】');
  } else if (hasHero(p, 'shen_xiaoqiao')) {
    p.limitedUsed = true;
    cleanse(ctx, p);
    p.faceDown = false;
    delete p.myth.sleepOwner;
    p.myth.wingOwner = p.id;
    emitCutin(ctx, p, 'niepan');
    healPlayer(ctx, p, 2 - p.hp, '【涅槃】');
    drawCards(ctx, p, 2);
  }
}
