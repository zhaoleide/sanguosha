import {
  CARD_META, formatRank, isBlackSuit, isRedSuit, isShaCard,
  shuffleArray, SUIT_LABEL, SUIT_SYMBOL,
} from './cards';
import { blessing } from './journey';
import { scenarioWinner, sideName } from './scenario';
import { remember } from './counsel';
import { breakPact, revokePowers } from './mythState';
import {
  HEROES,
} from './heroes';
import {
  CardInstance, CardName, DamageElement, EquipSlot, GameEvent,
  GameState, GameWinner, HeroId, PlayerState, ResolutionFrame,
  ShowcaseItem, Suit, VfxShotStyle,
} from './types';

export interface EngineStepContext {
  state: GameState;
  events: GameEvent[];
  rng: () => number;
}

export function nextEventId(ctx: EngineStepContext): string {
  ctx.state.eventSeq += 1;
  return `ev_${ctx.state.eventSeq}`;
}

export function emitLog(
  ctx: EngineStepContext,
  text: string,
  tone: 'normal' | 'highlight' | 'danger' | 'heal' = 'normal'
): void {
  const id = nextEventId(ctx);
  ctx.state.logs.push({
    id,
    round: ctx.state.round,
    text,
    tone,
  });
  if (ctx.state.logs.length > 160) {
    ctx.state.logs = ctx.state.logs.slice(-160);
  }
  ctx.events.push({ id, type: 'LOG', text, tone });
}

export function emitShowcase(
  ctx: EngineStepContext,
  actor: PlayerState,
  card: CardInstance,
  label: string,
  effectiveName: CardName = effectiveDelayedName(card),
  reveal?: ShowcaseItem['reveal']
): void {
  const hero = HEROES[actor.heroId];
  // A display snapshot survives a card moving to discard or being played again.
  const item = { id: nextEventId(ctx), actorId: actor.id, card: { ...card }, effectiveName, label, reveal };
  ctx.state.recentShowcase.push({ ...item, actorName: hero.name });
  if (ctx.state.recentShowcase.length > 6) {
    ctx.state.recentShowcase = ctx.state.recentShowcase.slice(-6);
  }
  ctx.events.push({ type: 'CARD_SHOWCASE', ...item });
}

export function emitDefense(
  ctx: EngineStepContext,
  targetId: string,
  outcome: Extract<GameEvent, { type: 'DEFENSE' }>['outcome']
): void {
  // Presentation-only events must not advance the sequence used by Fanjian AI.
  const id = `def_${ctx.state.eventSeq}_${ctx.events.length}`;
  ctx.events.push({ id, type: 'DEFENSE', targetId, outcome });
}

export function emitCutin(
  ctx: EngineStepContext,
  actor: PlayerState,
  skillId: string,
  major = true,
  verse?: string,
  targetIds?: string[]
): void {
  if (actor.skillsLost || actor.silenced) return;
  const hero = HEROES[actor.heroId];
  const skill = hero.skills.find((s) => s.id === skillId);
  if (!skill) return;
  if (ctx.state.scenario?.kind==='journey' && ctx.state.turnIndex===actor.seat &&
      (actor.turnUses.marching || ctx.state.phase==='play') && !actor.turnUses.training) {
    const count=blessing(ctx.state,actor,'training');
    if(count) {
      actor.turnUses.training=true;
      drawCards(ctx,actor,count);
      emitLog(ctx,'远征 · 精研，发动【'+skill.name+'】额外摸 '+count+' 张牌。','highlight');
    }
  }
  ctx.events.push({
    id: nextEventId(ctx),
    type: 'SKILL_CUTIN',
    actorId: actor.id,
    heroId: actor.heroId,
    skillId,
    skillName: skill.name,
    ...(targetIds?.length && { targetIds }),
    quote: verse ?? skill.quote,
    major,
  });
}

export function strikeStyle(actor: PlayerState, element: DamageElement): VfxShotStyle {
  if (element !== 'normal') return element;
  return actor.heroId === 'zhaoyun' ? 'spear' : 'slash';
}

export function emitVfx(
  ctx: EngineStepContext,
  fromId: string,
  toId: string,
  style: VfxShotStyle,
  charged = false
): void {
  ctx.events.push({
    id: nextEventId(ctx),
    type: 'VFX_SHOT',
    fromId,
    toId,
    style,
    ...(charged && { charged }),
  });
}

export function hasHero(player: PlayerState, heroId: HeroId): boolean {
  return !player.skillsLost && !player.silenced && player.heroId === heroId;
}

export function effectiveSuit(player: PlayerState, card: CardInstance): Suit {
  if (hasHero(player, 'xiaoqiao') && card.suit === 'spade') {
    return 'heart';
  }
  return card.suit;
}

export function effectiveDelayedName(card: CardInstance): CardName {
  return card.asDelayedTrick ?? card.name;
}

export function pushToDiscard(state: GameState, ...cards: CardInstance[]): void {
  for (const c of cards) {
    delete c.asDelayedTrick;
    state.discardPile.push(c);
  }
}

export function cardLabel(card: CardInstance): string {
  const title = card.asDelayedTrick
    ? `${CARD_META[card.asDelayedTrick].title}·${CARD_META[card.name].title}`
    : CARD_META[card.name].title;
  return `【${title}】(${SUIT_SYMBOL[card.suit]}${formatRank(card.rank)})`;
}

export function getPlayer(state: GameState, playerId: string): PlayerState {
  const found = state.players.find((p) => p.id === playerId);
  if (!found) {
    throw new Error(`Player not found: ${playerId}`);
  }
  return found;
}

export function getHeroName(player: PlayerState): string {
  return HEROES[player.heroId].name;
}

export function getAlivePlayersInOrder(
  state: GameState,
  startPlayerId?: string
): PlayerState[] {
  const alive = state.players.filter((p) => p.alive);
  if (!startPlayerId || alive.length === 0) return alive;
  const startIdx = alive.findIndex((p) => p.id === startPlayerId);
  if (startIdx === -1) {
    const orig = state.players.find((p) => p.id === startPlayerId);
    if (!orig) return alive;
    return [...alive].sort((a, b) => {
      const da = (a.seat - orig.seat + state.players.length) % state.players.length;
      const db = (b.seat - orig.seat + state.players.length) % state.players.length;
      return da - db;
    });
  }
  return [...alive.slice(startIdx), ...alive.slice(0, startIdx)];
}

export function getOtherAlivePlayersInOrder(
  state: GameState,
  sourcePlayerId: string
): PlayerState[] {
  return getAlivePlayersInOrder(state, sourcePlayerId).filter(
    (p) => p.id !== sourcePlayerId
  );
}

export function getDistance(
  state: GameState,
  fromId: string,
  toId: string
): number {
  if (fromId === toId) return 0;
  const alive = state.players.filter((p) => p.alive);
  const i1 = alive.findIndex((p) => p.id === fromId);
  const i2 = alive.findIndex((p) => p.id === toId);
  if (i1 === -1 || i2 === -1) return 99;
  const n = alive.length;
  const cw = (i2 - i1 + n) % n;
  const ccw = (i1 - i2 + n) % n;
  let dist = Math.min(cw, ccw);
  if(state.scenario?.kind==='siege'&&(alive[i1].role==='monarch'||alive[i2].role==='monarch'))dist=1;
  const from = alive[i1];
  const to = alive[i2];
  if (hasHero(from, 'machao')) dist -= 1;
  if (from.equips.minusHorse) dist -= 1;
  if (to.equips.plusHorse) dist += 1;
  return Math.max(1, dist);
}

export function getAttackRange(player: PlayerState): number {
  if (player.unlimitedRangeThisTurn || hasHero(player, 'shen_zhaoyun')) return 99;
  const weapon = player.equips.weapon;
  const base = weapon ? CARD_META[weapon.name].weaponRange ?? 1 : 1;
  return base + (hasHero(player, 'xiahoudun') ? Math.max(0, player.maxHp - player.hp) : 0);
}

export function isInAttackRange(
  state: GameState,
  fromId: string,
  toId: string
): boolean {
  if (fromId === toId) return false;
  const from = getPlayer(state, fromId);
  const to = getPlayer(state, toId);
  if (!from.alive || !to.alive) return false;
  if (from.unlimitedRangeThisTurn) return true;
  return getDistance(state, fromId, toId) <= getAttackRange(from);
}

export function hasAnyRegionCard(player: PlayerState): boolean {
  return (
    player.hand.length > 0 ||
    Object.values(player.equips).some(Boolean) ||
    player.judges.length > 0
  );
}

export function hasKongchengImmunity(player: PlayerState): boolean {
  return hasHero(player, 'zhugeliang') && player.hand.length === 0;
}

export function canPlayMoreSha(player: PlayerState): boolean {
  if (hasHero(player, 'zhangfei') || player.equips.weapon?.name === 'zhuge_crossbow') return true;
  return player.shaUsedCount < 1 + player.extraShaAllowance;
}

export function getHandLimit(player: PlayerState, state?: GameState): number {
  let limit = Math.max(0, player.hp);
  if (hasHero(player, 'zhouyu')) {
    limit = Math.max(limit, player.maxHp);
  }
  if (hasHero(player, 'lvlingqi') && player.hp < player.maxHp) {
    limit += 2;
  }
  if (state && player.role === 'monarch' && hasHero(player, 'yuanshao')) {
    limit += 2 * getOtherAlivePlayersInOrder(state, player.id).filter(p => HEROES[p.heroId].faction === 'qun').length;
  }
  return limit + (state ? blessing(state, player, 'supply') : 0);
}

export function playableCards(player: PlayerState): CardInstance[] {
  return player.stored.length ? [...player.hand, ...player.stored] : player.hand;
}

export function takeCard(player: PlayerState, id: string): CardInstance {
  const zone = player.hand.some(c => c.id === id) ? player.hand : player.stored;
  const index = zone.findIndex(c => c.id === id);
  if (index === -1) throw new Error('Card not available: ' + id);
  return zone.splice(index, 1)[0];
}

export function conversionsFor(player: PlayerState, card: CardInstance) {
  const suit = effectiveSuit(player, card);
  const result: { name: CardName; skill: string; label: string }[] = [];
  function add(name: CardName, skill: string, label: string) {
    if (name !== card.name) result.push({ name, skill, label });
  }
  if (hasHero(player, 'zhaoyun') && card.name === 'shan') add('sha', 'longdan', '龙胆');
  if (hasHero(player, 'daqiao') && suit === 'diamond') add('lebusishu', 'guose', '国色');
  if (hasHero(player, 'guanyu') && isRedSuit(suit)) add('sha', 'wusheng', '武圣');
  if (hasHero(player, 'ganning') && isBlackSuit(suit)) add('guohe', 'qixi', '奇袭');
  if (hasHero(player, 'dongzhuo') && suit === 'spade') add('jiu', 'jiuchi', '酒池');
  if (hasHero(player, 'shen_zhaoyun') && isBlackSuit(suit)) add('thunder_sha', 'longxiang', '龙翔');
  if (hasHero(player, 'mo_zhenji') && isBlackSuit(suit)) add('huogong', 'nishui', '溺水');
  if (player.equips.weapon?.name === 'vermilion_fan' && card.name === 'sha') add('fire_sha', 'fan', '朱雀羽扇');
  return result;
}

export function forcedTargets(state: GameState, holderId: string) {
  return getOtherAlivePlayersInOrder(state, holderId)
    .filter(t => isInAttackRange(state, holderId, t.id) && !hasKongchengImmunity(t)).map(t => t.id);
}

export function maxTargets(player: PlayerState, card: CardInstance, name = card.name) {
  if (name === 'tiesuo' || name === 'jiedao') return 2;
  if (isShaCard(name) && player.equips.weapon?.name === 'sky_halberd' &&
      player.hand.length === 1 && player.hand[0].id === card.id) return 3;
  return 1;
}

export function getLegalTargetsForCard(
  state: GameState,
  playerId: string,
  card: CardInstance,
  asCardName?: CardName
): { playable: boolean; requiresTarget: boolean; validTargetIds: string[] } {
  const player = getPlayer(state, playerId);
  const effectiveName = asCardName ?? card.name;

  if (asCardName && asCardName !== card.name) {
    if (!conversionsFor(player, card).some(option => option.name === effectiveName)) {
      return { playable: false, requiresTarget: false, validTargetIds: [] };
    }
  }

  const others = getOtherAlivePlayersInOrder(state, playerId);
  const ignoreTrickDist =
    hasHero(player, 'huangyueying') || player.unlimitedRangeThisTurn;

  if (isShaCard(effectiveName)) {
    if (!canPlayMoreSha(player)) {
      return { playable: false, requiresTarget: true, validTargetIds: [] };
    }
    const targets = others
      .filter(
        (t) =>
          isInAttackRange(state, playerId, t.id) && !hasKongchengImmunity(t)
      )
      .map((t) => t.id);
    return {
      playable: targets.length > 0,
      requiresTarget: true,
      validTargetIds: targets,
    };
  }

  switch (effectiveName) {
    case 'wugu':
      return { playable: true, requiresTarget: false, validTargetIds: [] };
    case 'shandian':
      return { playable: !player.judges.some(c => effectiveDelayedName(c) === 'shandian'), requiresTarget: false, validTargetIds: [] };
    case 'tiesuo':
      return { playable: true, requiresTarget: true, validTargetIds: [playerId, ...others.map(t => t.id)] };
    case 'huogong': {
      const targets = [player, ...others].filter(t => t.hand.some(c => c.id !== card.id)).map(t => t.id);
      return { playable: targets.length > 0, requiresTarget: true, validTargetIds: targets };
    }
    case 'jiedao': {
      const targets = others.filter(t => t.equips.weapon && forcedTargets(state, t.id).length > 0).map(t => t.id);
      return { playable: targets.length > 0, requiresTarget: true, validTargetIds: targets };
    }
    case 'shan':
    case 'wuxie':
      return { playable: false, requiresTarget: false, validTargetIds: [] };

    case 'tao':
      return {
        playable: player.hp < player.maxHp,
        requiresTarget: false,
        validTargetIds: [],
      };

    case 'jiu':
      return {
        playable: !player.jiuUsedThisTurn && !player.jiuActive,
        requiresTarget: false,
        validTargetIds: [],
      };

    case 'wuzhong':
      return { playable: true, requiresTarget: false, validTargetIds: [] };

    case 'taoyuan':
      return {
        playable: state.players.some((p) => p.alive && p.hp < p.maxHp),
        requiresTarget: false,
        validTargetIds: [],
      };

    case 'nanman':
    case 'wanjian':
      return {
        playable: others.length > 0,
        requiresTarget: false,
        validTargetIds: [],
      };

    case 'guohe': {
      const targets = others.filter((t) => hasAnyRegionCard(t)).map((t) => t.id);
      return {
        playable: targets.length > 0,
        requiresTarget: true,
        validTargetIds: targets,
      };
    }

    case 'shunshou': {
      const targets = others
        .filter(
          (t) =>
            !hasHero(t, 'luxun') && (ignoreTrickDist || getDistance(state, playerId, t.id) <= 1) &&
            hasAnyRegionCard(t)
        )
        .map((t) => t.id);
      return {
        playable: targets.length > 0,
        requiresTarget: true,
        validTargetIds: targets,
      };
    }

    case 'juedou': {
      const targets = others
        .filter((t) => !hasKongchengImmunity(t))
        .map((t) => t.id);
      return {
        playable: targets.length > 0,
        requiresTarget: true,
        validTargetIds: targets,
      };
    }

    case 'lebusishu': {
      const targets = others
        .filter(
          (t) =>
            !hasHero(t, 'luxun') && !t.judges.some((j) => effectiveDelayedName(j) === 'lebusishu')
        )
        .map((t) => t.id);
      return {
        playable: targets.length > 0,
        requiresTarget: true,
        validTargetIds: targets,
      };
    }

    case 'bingliang': {
      const targets = others
        .filter(
          (t) =>
            (ignoreTrickDist || getDistance(state, playerId, t.id) <= 1) &&
            !t.judges.some((j) => effectiveDelayedName(j) === 'bingliang')
        )
        .map((t) => t.id);
      return {
        playable: targets.length > 0,
        requiresTarget: true,
        validTargetIds: targets,
      };
    }

    default: {
      if (CARD_META[effectiveName].category === 'equip') {
        return { playable: true, requiresTarget: false, validTargetIds: [] };
      }
      return { playable: false, requiresTarget: false, validTargetIds: [] };
    }
  }
}

export function canRespondWithCard(
  player: PlayerState,
  card: CardInstance,
  needed: 'shan' | 'sha' | 'tao_or_jiu' | 'tao' | 'wuxie',
  state?: GameState
): { valid: boolean; conversionSkill?: 'longdan' | 'qingguo' | 'jijiu' | 'wusheng' | 'jiuchi' | 'longxiang' } {
  const efSuit = effectiveSuit(player, card);
  const isOutOfTurn = state
    ? state.players[state.turnIndex]?.id !== player.id
    : true;

  if (needed === 'shan') {
    if (card.name === 'shan') return { valid: true };
    if (hasHero(player, 'shen_zhaoyun') && isRedSuit(efSuit)) return { valid: true, conversionSkill: 'longxiang' };
    if (hasHero(player, 'zhaoyun') && isShaCard(card.name)) {
      return { valid: true, conversionSkill: 'longdan' };
    }
    if (hasHero(player, 'zhenji') && isBlackSuit(efSuit)) {
      return { valid: true, conversionSkill: 'qingguo' };
    }
    return { valid: false };
  }

  if (needed === 'sha') {
    if (isShaCard(card.name)) return { valid: true };
    if (hasHero(player, 'guanyu') && isRedSuit(efSuit)) return { valid: true, conversionSkill: 'wusheng' };
    if (hasHero(player, 'shen_zhaoyun') && isBlackSuit(efSuit)) return { valid: true, conversionSkill: 'longxiang' };
    if (hasHero(player, 'zhaoyun') && card.name === 'shan') {
      return { valid: true, conversionSkill: 'longdan' };
    }
    return { valid: false };
  }

  if (needed === 'tao') {
    if (card.name === 'tao') return { valid: true };
    if (hasHero(player, 'huatuo') && isOutOfTurn && isRedSuit(efSuit)) {
      return { valid: true, conversionSkill: 'jijiu' };
    }
    return { valid: false };
  }

  if (needed === 'tao_or_jiu') {
    if (card.name === 'tao' || card.name === 'jiu') return { valid: true };
    if (hasHero(player, 'dongzhuo') && efSuit === 'spade') return { valid: true, conversionSkill: 'jiuchi' };
    if (hasHero(player, 'huatuo') && isOutOfTurn && isRedSuit(efSuit)) {
      return { valid: true, conversionSkill: 'jijiu' };
    }
    return { valid: false };
  }

  if (needed === 'wuxie') {
    return { valid: card.name === 'wuxie' };
  }

  return { valid: false };
}

export function drawOneFromDeck(ctx: EngineStepContext): CardInstance | null {
  if (ctx.state.drawPile.length === 0) {
    if (ctx.state.discardPile.length === 0) return null;
    ctx.state.drawPile = shuffleArray(ctx.state.discardPile, ctx.rng);
    ctx.state.discardPile = [];
    emitLog(ctx, '牌堆已尽，洗混弃牌堆重铸新牌堆。', 'normal');
  }
  return ctx.state.drawPile.shift() ?? null;
}

export function drawCards(
  ctx: EngineStepContext,
  player: PlayerState,
  count: number
): CardInstance[] {
  const drawn: CardInstance[] = [];
  for (let i = 0; i < count; i++) {
    const top = drawOneFromDeck(ctx);
    if (!top) break;
    player.hand.push(top);
    drawn.push(top);
  }
  return drawn;
}

export function drawAfterTianxiang(ctx: EngineStepContext, target: PlayerState) {
  const lost = target.maxHp - target.hp;
  if (!target.alive || target.hp <= 0 || lost <= 0) return;
  const count = drawCards(ctx, target, lost).length;
  emitLog(ctx, `${getHeroName(target)} 因【天香】余韵摸了 ${count} 张牌。`, 'highlight');
}

export function flipJudgeCard(
  ctx: EngineStepContext,
  judgingPlayer: PlayerState,
  reasonTitle: string,
  checkPass: (card: CardInstance, efSuit: Suit) => boolean
): { card: CardInstance | null; efSuit: Suit; passed: boolean } {
  const card = drawOneFromDeck(ctx);
  if (!card) {
    return { card: null, efSuit: 'heart', passed: true };
  }
  const efSuit = effectiveSuit(judgingPlayer, card);
  const passed = checkPass(card, efSuit);

  ctx.events.push({
    id: nextEventId(ctx),
    type: 'JUDGE',
    playerId: judgingPlayer.id,
    reason: reasonTitle,
    card,
    passed,
  });

  const hongyanNote =
    efSuit !== card.suit ? `（红颜视同${SUIT_LABEL[efSuit]}）` : '';
  emitShowcase(
    ctx,
    judgingPlayer,
    card,
    `${reasonTitle}判定${hongyanNote}`, card.name, 'deck'
  );
  emitLog(
    ctx,
    `${getHeroName(judgingPlayer)} 的【${reasonTitle}】判定结果为 ${cardLabel(card)}${hongyanNote}。`,
    'highlight'
  );

  if (judgingPlayer.alive && hasHero(judgingPlayer, 'guojia')) {
    judgingPlayer.hand.push(card);
    emitCutin(ctx, judgingPlayer, 'tiandu', false);
    emitLog(
      ctx,
      `${getHeroName(judgingPlayer)} 发动【天妒】，收下判定牌 ${cardLabel(card)}。`,
      'highlight'
    );
  } else {
    pushToDiscard(ctx.state, card);
  }
  return { card, efSuit, passed };
}

export function healPlayer(
  ctx: EngineStepContext,
  target: PlayerState,
  amount: number,
  reason: string
): void {
  if (!target.alive || target.hp >= target.maxHp || amount <= 0) return;
  const actual = Math.min(amount, target.maxHp - target.hp);
  target.hp += actual;
  ctx.events.push({
    id: nextEventId(ctx),
    type: 'HEAL',
    targetId: target.id,
    amount: actual,
  });
  emitLog(
    ctx,
    `${getHeroName(target)} 因${reason}回复 ${actual} 点体力（当前 ${target.hp}/${target.maxHp}）。`,
    'heal'
  );
}

export function onLoseEquippedCard(
  ctx: EngineStepContext,
  owner: PlayerState,
  lostCard: CardInstance
): void {
  if (lostCard.name === 'wooden_ox' && owner.stored.length) {
    pushToDiscard(ctx.state, ...owner.stored.splice(0));
    emitLog(ctx, '【木牛流马】离开装备区，储牌进入弃牌堆。');
  }
  if (!owner.alive) return;
  if (lostCard.name === 'silver_lion' && owner.hp < owner.maxHp) {
    healPlayer(ctx, owner, 1, '失去【白银狮子】');
  }
  if (hasHero(owner, 'sunshangxiang')) {
    drawCards(ctx, owner, 2);
    emitCutin(ctx, owner, 'xiaoji', true);
    emitLog(
      ctx,
      `${getHeroName(owner)} 发动【枭姬】，失去装备 ${cardLabel(lostCard)} 后摸两张牌！`,
      'highlight'
    );
  }
}

export function removeEquipSlot(
  owner: PlayerState,
  slot: EquipSlot
): CardInstance | null {
  const existing = owner.equips[slot];
  owner.equips[slot] = null;
  return existing ?? null;
}

export function checkShangshiAll(ctx: EngineStepContext): void {
  if (ctx.state.winner) return;
  const top = ctx.state.stack[ctx.state.stack.length - 1];
  for (const p of ctx.state.players) {
    if (!p.alive) continue;
    if (hasHero(p, 'luxun') && p.hand.length === 0 && !p.turnUses.lianying) {
      p.turnUses.lianying = true;
      drawCards(ctx, p, 2);
      emitCutin(ctx, p, 'lianying');
      emitLog(ctx, '陆逊发动【连营】，补摸两张牌。', 'highlight');
    }
    if (!hasHero(p, 'zhangchunhua')) continue;
    // Skip during Zhang Chunhua's own discard phase before she discards
    if (
      top &&
      top.type === 'TURN_FLOW' &&
      top.playerId === p.id &&
      top.phase === 'discard'
    ) {
      continue;
    }
    const lostHp = p.maxHp - p.hp;
    if (lostHp > 0 && p.hand.length < lostHp) {
      const need = lostHp - p.hand.length;
      const drawn = drawCards(ctx, p, need);
      if (drawn.length > 0) {
        emitCutin(ctx, p, 'shangshi', false);
        emitLog(
          ctx,
          `${getHeroName(p)} 触发【伤逝】，补摸 ${drawn.length} 张手牌！`,
          'highlight'
        );
      }
    }
  }
}

export function adjustHostility(
  state: GameState,
  actorId: string,
  targetId: string,
  kind: 'attack' | 'help'
): void {
  if (actorId === targetId) return;
  const actor = getPlayer(state, actorId);
  const target = getPlayer(state, targetId);
  remember(state, target, actor, kind);
  if(state.scenario)return;
  if (actor.role === 'monarch') return;

  if (target.role === 'monarch') {
    const delta = kind === 'attack' ? 50 : -55;
    actor.monarchHostility = Math.max(
      -100,
      Math.min(100, actor.monarchHostility + delta)
    );
  } else if (target.monarchHostility >= 45) {
    const delta = kind === 'attack' ? -30 : 30;
    actor.monarchHostility = Math.max(
      -100,
      Math.min(100, actor.monarchHostility + delta)
    );
  } else if (target.monarchHostility <= -45) {
    const delta = kind === 'attack' ? 30 : -25;
    actor.monarchHostility = Math.max(
      -100,
      Math.min(100, actor.monarchHostility + delta)
    );
  }
}

export function maybeTriggerLongdanChongzhen(
  ctx: EngineStepContext,
  player: PlayerState,
  actionDesc: string
): void {
  emitCutin(ctx, player, 'longdan', player.longdanDrawsThisTurn === 0);
  if (player.longdanDrawsThisTurn < 2) {
    player.longdanDrawsThisTurn += 1;
    drawCards(ctx, player, 1);
    emitLog(
      ctx,
      `${getHeroName(player)} 发动【龙胆·冲阵】${actionDesc}，并摸一张牌！`,
      'highlight'
    );
  } else {
    emitLog(ctx, `${getHeroName(player)} 发动【龙胆】${actionDesc}！`, 'highlight');
  }
}

export function maybeTriggerJizhi(
  ctx: EngineStepContext,
  player: PlayerState,
  trickTitle: string
): void {
  if (hasHero(player, 'huangyueying')) {
    drawCards(ctx, player, 1);
    emitCutin(ctx, player, 'jizhi', false);
    emitLog(
      ctx,
      `${getHeroName(player)} 使用【${trickTitle}】触发【集智】，摸一张牌！`,
      'highlight'
    );
  }
}

export function evaluateWinner(state: GameState): GameWinner | null {
  if (state.scenario) return scenarioWinner(state);
  const monarch = state.players.find((p) => p.role === 'monarch');
  const alive = state.players.filter((p) => p.alive);
  if (!monarch) return null;

  if (!monarch.alive) {
    if (alive.length === 1 && alive[0].role === 'renegade') {
      return {
        winningTeam: 'renegade',
        winnerIds: [alive[0].id],
        summary: `内奸 ${getHeroName(alive[0])} 运筹帷幄笑到最后，独霸天下！`,
      };
    }
    const rebels = state.players
      .filter((p) => p.role === 'rebel')
      .map((p) => p.id);
    return {
      winningTeam: 'rebel',
      winnerIds: rebels,
      summary: '主公陨落，反贼阵营推翻旧朝赢得胜利！',
    };
  }

  const anyHostileAlive = alive.some(
    (p) => p.role === 'rebel' || p.role === 'renegade'
  );
  if (!anyHostileAlive) {
    const winners = state.players
      .filter((p) => p.role === 'monarch' || p.role === 'loyalist')
      .map((p) => p.id);
    return {
      winningTeam: 'monarch_loyalist',
      winnerIds: winners,
      summary: '乱党尽除，主公与忠臣匡扶天下赢得胜利！',
    };
  }

  return null;
}

export function completeHunt(ctx: EngineStepContext, hunter: PlayerState) {
  if (!hunter.alive || !hunter.myth.preyId || !hasHero(hunter, 'mo_zhaoyun')) return;
  delete hunter.myth.preyId;
  emitCutin(ctx, hunter, 'suoming');
  emitLog(ctx, '【索命】猎物伏诛，骨龙挣断阴契。', 'highlight');
  healPlayer(ctx, hunter, 2, '【索命】');
}

export function handlePlayerDeath(
  ctx: EngineStepContext,
  deadPlayer: PlayerState,
  killerId: string | null
): void {
  const hadDuanchang = hasHero(deadPlayer, 'caiwenji');
  deadPlayer.alive = false;
  deadPlayer.hp = 0;
  deadPlayer.roleRevealed = true;

  ctx.events.push({
    id: nextEventId(ctx),
    type: 'DEATH',
    playerId: deadPlayer.id,
    killerId,
    role: deadPlayer.role,
  });

  const killerName = killerId
    ? getHeroName(getPlayer(ctx.state, killerId))
    : '天命';
  emitLog(
    ctx,
    `${getHeroName(deadPlayer)} 阵亡（身份亮出：【${sideName(ctx.state,deadPlayer)}】，击杀来源：${killerName}）！`,
    'danger'
  );

  pushToDiscard(ctx.state, ...deadPlayer.stored.splice(0), ...deadPlayer.stars.splice(0));
  if (deadPlayer.myth.bloodOwner) breakPact(ctx.state, deadPlayer.myth.bloodOwner);
  revokePowers(ctx.state, deadPlayer);
  deadPlayer.myth = {};
  deadPlayer.chained = false;
  deadPlayer.faceDown = false;
  deadPlayer.shield = 0;
  delete deadPlayer.shieldOwner;
  deadPlayer.rage = 0;
  deadPlayer.jiuActive = false;
  // All zones must be settled even if this elimination ends the match.
  pushToDiscard(ctx.state, ...deadPlayer.hand, ...deadPlayer.judges);
  deadPlayer.hand = [];
  deadPlayer.judges = [];
  const slots: EquipSlot[] = ['weapon', 'armor', 'plusHorse', 'minusHorse', 'treasure'];
  for (const s of slots) {
    const eq = deadPlayer.equips[s];
    if (eq) {
      pushToDiscard(ctx.state, eq);
      deadPlayer.equips[s] = null;
    }
  }

  // A dead quarry cannot remain marked, even under silence or on the
  // winning strike. Resolve the hunt before the terminal cleanup.
  for (const p of ctx.state.players) {
    if (p.myth.preyId !== deadPlayer.id) continue;
    if (hasHero(p, 'mo_zhaoyun') && !(hadDuanchang && killerId === p.id)) completeHunt(ctx, p);
    else delete p.myth.preyId;
  }
  const winner = evaluateWinner(ctx.state);
  if (winner) {
    for (const p of ctx.state.players) {
      p.roleRevealed = true;
    }
    for (const frame of ctx.state.stack) {
      if (frame.type === 'FEAST') pushToDiscard(ctx.state, ...frame.pool);
    }
    ctx.state.winner = winner;
    ctx.state.stack = [];
    ctx.state.prompt = null;
    emitLog(ctx, `🏆 ${winner.summary}`, 'highlight');
    return;
  }

  if(ctx.state.scenario?.kind==='landlord' && deadPlayer.role!=='monarch'){
    const partner=ctx.state.players.find(p=>p.alive && p.role!=='monarch');
    if(partner)ctx.state.stack.push({type:'LAND_RELIEF',playerId:partner.id});
  }
  for (const p of ctx.state.players) {
    if (p.alive && hasHero(p, 'hetaihou')) {
      drawCards(ctx, p, 2);
      emitCutin(ctx, p, 'qiluan');
      emitLog(ctx, '何太后发动【戚乱】，摸两张牌。', 'highlight');
    }
  }
  if (killerId) {
    const killer = getPlayer(ctx.state, killerId);
    if (killer.alive) {
      // Cai Wenji Duanchang
      if (hadDuanchang && !killer.skillsLost) {
        killer.skillsLost = true;
        revokePowers(ctx.state, killer);
        ctx.events.push({
          id: nextEventId(ctx),
          type: 'SKILL_CUTIN',
          actorId: deadPlayer.id,
          heroId: 'caiwenji',
          skillId: 'duanchang',
          skillName: '断肠',
          quote: HEROES.caiwenji.skills[1].quote,
          major: true,
        });
        emitLog(
          ctx,
          `💔 ${getHeroName(deadPlayer)} 遗音【断肠】，${getHeroName(killer)} 失去全部武将技能！`,
          'danger'
        );
      }

      if (hasHero(killer, 'mo_lubu') && killer !== deadPlayer) {
        emitCutin(ctx, killer, 'xueqi');
        healPlayer(ctx, killer, 1, '【血契】');
        drawCards(ctx, killer, 1);
      }
      if (!ctx.state.scenario && deadPlayer.role === 'rebel') {
        drawCards(ctx, killer, 3);
        emitLog(
          ctx,
          `${getHeroName(killer)} 讨伐反贼立功，奖励摸三张牌！`,
          'highlight'
        );
      } else if (
        deadPlayer.role === 'loyalist' &&
        killer.role === 'monarch'
      ) {
        pushToDiscard(ctx.state, ...killer.hand, ...killer.stored.splice(0));
        killer.hand = [];
        for (const s of slots) {
          const eq = killer.equips[s];
          if (eq) {
            pushToDiscard(ctx.state, eq);
            killer.equips[s] = null;
          }
        }
        emitLog(
          ctx,
          `主公 ${getHeroName(killer)} 误杀忠臣，痛失全部手牌与装备！`,
          'danger'
        );
      }
    }
  }
}

export function pushTrickWithWuxie(
  state: GameState,
  trickCard: CardInstance,
  trickName: CardName,
  sourceId: string,
  targetId: string,
  onResolvedFrame: ResolutionFrame
): void {
  const askOrder = getAlivePlayersInOrder(state, sourceId)
    .filter((p) => playableCards(p).some((c) => c.name === 'wuxie'))
    .map((p) => p.id);

  if (askOrder.length === 0) {
    state.stack.push(onResolvedFrame);
    return;
  }

  state.stack.push({
    type: 'ASK_WUXIE',
    trickCard,
    trickName,
    sourceId,
    targetId,
    currentlyNegated: false,
    askOrder,
    cursor: 0,
    onResolvedFrame,
  });
}

export function buildTargetZoneOptions(
  target: PlayerState,
  onlyHorses = false
): Array<{
  zone: 'hand' | 'equip' | 'judge';
  cardId: string;
  label: string;
  slot?: EquipSlot;
}> {
  const opts: Array<{
    zone: 'hand' | 'equip' | 'judge';
    cardId: string;
    label: string;
    slot?: EquipSlot;
  }> = [];

  if (!onlyHorses && target.hand.length > 0) {
    opts.push({
      zone: 'hand',
      cardId: target.hand[0].id,
      label: `手牌（随机抽取 1 张，共 ${target.hand.length} 张）`,
    });
  }

  const slots: EquipSlot[] = onlyHorses
    ? ['plusHorse', 'minusHorse']
    : ['weapon', 'armor', 'plusHorse', 'minusHorse', 'treasure'];
  for (const slot of slots) {
    const eq = target.equips[slot];
    if (eq) {
      opts.push({
        zone: 'equip',
        cardId: eq.id,
        slot,
        label: `装备区 · ${cardLabel(eq)}`,
      });
    }
  }

  if (!onlyHorses) {
    for (const j of target.judges) {
      opts.push({
        zone: 'judge',
        cardId: j.id,
        label: `判定区 · ${cardLabel(j)}`,
      });
    }
  }

  return opts;
}
