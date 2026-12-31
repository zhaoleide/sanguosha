import { isShaCard } from './cards';
import { attackForecast, damagePlan } from './combatGuide';
import { temperament } from './counsel';
import {
  canPlayMoreSha,
  conversionsFor,
  getLegalTargetsForCard,
  getPlayer,
  hasHero,
  maxTargets,
  playableCards,
} from './rules';
import { cardKeepPriority, evaluateRelation, threatScore } from './strategy';
import type {
  CardInstance as Card,
  CardName,
  GameAction,
  GameState,
  PlayerState as Player,
  ResolutionFrame,
} from './types';

export function reservePeach(state: GameState, actor: Player) {
  if (state.difficulty !== 'expert' || actor.hp <= (temperament(actor.heroId).kind === 'kind' ? 1 : 2))
    return false;
  return (
    playableCards(actor).filter((c) => c.name === 'tao').length === 1 &&
    state.players.some((p) => p !== actor && p.alive && p.hp <= 1 && evaluateRelation(state, actor, p) >= 50)
  );
}

// A visible armor or shield can render an area attack harmless. Never
// assume a seat can defend itself based on the actual cards in its hand.
export function areaWorth(state: GameState, actor: Player, kind: 'nanman' | 'wanjian') {
  let net = 0;
  for (const p of state.players) {
    if (
      !p.alive ||
      p === actor ||
      p.equips.armor?.name === 'rattan' ||
      (kind === 'nanman' && hasHero(p, 'zhurong'))
    )
      continue;
    const rel = evaluateRelation(state, actor, p);
    const dmg = damagePlan(
      state,
      { type: 'RESOLVE_DAMAGE', sourceId: actor.id, targetId: p.id, element: 'normal', amount: 1 },
      actor,
      p
    );
    if (!dmg.amount && !dmg.shield) continue;
    const crucial = dmg.amount >= p.hp;
    if (crucial && rel >= 40) return false;
    let risk = crucial ? 1.9 : !dmg.amount ? 0.45 : 1;
    if (p.hand.length === 0) risk *= 1.35;
    if (kind === 'wanjian' && p.equips.armor?.name === 'eight_trigrams') risk *= 0.65;
    net -= rel * risk;
  }
  return net > 0;
}

function downstream(state: GameState, actor: Player, forecast: ReturnType<typeof attackForecast>) {
  let gain = 0;
  for (const id of forecast.linked) {
    const p = getPlayer(state, id);
    const rel = evaluateRelation(state, actor, p);
    const hit = damagePlan(
      state,
      {
        type: 'RESOLVE_DAMAGE',
        sourceId: actor.id,
        targetId: id,
        element: forecast.element,
        amount: forecast.amount,
        propagated: true,
      },
      actor,
      p
    );
    if (hit.amount >= p.hp && rel >= 35) return -Infinity;
    gain -= (rel / 100) * (hit.amount * 40 + (hit.amount >= p.hp ? 50 : 0));
  }
  return gain;
}

type Attack = { move: GameAction; card: Card; finish: boolean; score: number; enemy: Player };
export function planStrike(state: GameState, actor: Player): Attack | undefined {
  if (!canPlayMoreSha(actor)) return;
  const cards = playableCards(actor);
  const expert = state.difficulty === 'expert';
  const simple = state.difficulty === 'casual' && state.players.filter((p) => p.alive).length > 2;
  const styles = temperament(actor.heroId);
  let best: Attack | undefined;
  for (const card of cards) {
    const options: CardName[] = isShaCard(card.name) ? [card.name] : [];
    if (
      card.name !== 'tao' &&
      (card.name !== 'shan' ||
        cards.filter((c) => c.name === 'shan').length > 1 ||
        (expert && actor.hp > 2 && hasHero(actor, 'zhaoyun')))
    ) {
      for (const { name } of conversionsFor(actor, card)) if (isShaCard(name)) options.push(name);
    }
    for (const name of options) {
      const asCardName = name === card.name ? undefined : name;
      const legal = getLegalTargetsForCard(state, actor.id, card, asCardName);
      if (!legal.playable) continue;
      const choices = [];
      for (const id of legal.validTargetIds) {
        const enemy = getPlayer(state, id);
        if (evaluateRelation(state, actor, enemy) >= -10) continue;
        const hit = attackForecast(state, actor, enemy, card, name);
        // Breaking a shield or spending a once-only defense can still be useful.
        if (hit.reason && ['藤甲', '仁王盾', '大雾', '迷音'].includes(hit.reason)) continue;
        const chain = simple ? 0 : downstream(state, actor, hit);
        if (chain === -Infinity) continue;
        const finish = hit.amount >= enemy.hp;
        let score = threatScore(state, actor, enemy) + chain + hit.amount * 39 + (finish ? 65 : 0);
        if (expert) {
          if (enemy.hand.length < hit.dodges) score += 20;
          if (
            !hit.loss &&
            enemy.equips.armor?.name === 'eight_trigrams' &&
            actor.equips.weapon?.name !== 'qinggang_sword'
          )
            score -= 16;
          if (asCardName && name !== 'fire_sha') score -= cardKeepPriority(card, actor) * 0.16;
          if (card.name === 'shan' && !finish && cards.filter((c) => c.name === 'shan').length === 1) continue;
        }
        if (score > 0) choices.push({ score, enemy, hit, finish });
      }
      if (!choices.length) continue;
      choices.sort((a, b) => b.score - a.score);
      const { enemy, hit, finish } = choices[0];
      const targets = choices.slice(0, maxTargets(actor, card, name));
      const score = targets.reduce((n, c) => n + c.score, 0);
      if (best && score <= best.score) continue;
      let move: GameAction = {
        type: 'USE_CARD',
        playerId: actor.id,
        cardId: card.id,
        targetIds: targets.map((t) => t.enemy.id),
        asCardName,
      };
      if (!simple && !actor.jiuActive && !actor.jiuUsedThisTurn && !finish) {
        const wine =
          cards.find((c) => c !== card && c.name === 'jiu') ??
          (hasHero(actor, 'dongzhuo')
            ? cards.find(
                (c) =>
                  c !== card &&
                  cardKeepPriority(c, actor) < 76 &&
                  conversionsFor(actor, c).some((o) => o.name === 'jiu')
              )
            : undefined);
        if (wine) {
          const charged = attackForecast(state, { ...actor, jiuActive: true }, enemy, card, name);
          const risk = downstream(state, actor, charged);
          const canSave =
            actor.hp <= 1 && wine.name === 'jiu' && expert && styles.kind !== 'fierce' && enemy.hand.length > 0;
          const exhaustMirror = charged.reason === '溯月' && hit.reason !== '溯月';
          if ((charged.amount > hit.amount || exhaustMirror) && risk >= -32 && !canSave)
            move = {
              type: 'USE_CARD',
              playerId: actor.id,
              cardId: wine.id,
              asCardName: wine.name === 'jiu' ? undefined : 'jiu',
            };
        }
      }
      best = { move, enemy, finish, score, card };
      if (simple) return best;
    }
  }
  return best;
}

export function keepForDiscard(state: GameState, actor: Player, card: Card) {
  const base = cardKeepPriority(card, actor);
  const living = state.players.filter((p) => p.alive);
  if (living.length === 2 && living.some((p) => p !== actor && (p.shield || hasHero(p, 'xingcai')))) {
    if (card.name === 'jiu') return 98;
    if (['juedou', 'wanjian', 'nanman'].includes(card.name)) return 92;
    if (isShaCard(card.name) && actor.hand.find((c) => isShaCard(c.name)) === card) return 87;
  }
  if (state.difficulty !== 'expert') return base;
  const group = actor.hand.filter((c) => (isShaCard(card.name) ? isShaCard(c.name) : c.name === card.name));
  if (group.indexOf(card) > 0 && card.name !== 'tao') return base - 24;
  if (card.name === 'jiu' && actor.hp === 1) return 95;
  if (card.name === 'shan' && actor.hp <= 2) return 94;
  if (card.name === 'sha' && hasHero(actor, 'zhaoyun')) return 84;
  return base;
}

type CounterWindow = Extract<ResolutionFrame, { type: 'ASK_WUXIE' }>;

// Card removal can be friendly. An ally trying to restore a turn is not
// the same threat as an enemy stripping away an armor or a hand card.
export function clearingJudgment(state: GameState, actor: Player, target: Player, frame: CounterWindow) {
  if (
    state.difficulty !== 'expert' ||
    !target.judges.length ||
    (frame.trickName !== 'shunshou' && frame.trickName !== 'guohe')
  )
    return false;
  if (!target.hand.length && !Object.values(target.equips).some(Boolean)) return true;
  const caster = getPlayer(state, frame.sourceId);
  return evaluateRelation(state, actor, caster) >= 45 && evaluateRelation(state, actor, target) >= 45;
}

export function holdCounter(
  state: GameState,
  actor: Player,
  current: Player,
  frame: CounterWindow,
  remaining: number
) {
  if (
    state.difficulty !== 'expert' ||
    remaining > 1 ||
    (frame.trickName !== 'nanman' && frame.trickName !== 'wanjian')
  )
    return false;
  const queue = state.stack.at(-2);
  if (queue?.type !== 'RESOLVE_AOE' || queue.trickName !== frame.trickName) return false;
  const source = getPlayer(state, frame.sourceId);
  function danger(p: Player) {
    if (!p.alive || p.equips.armor?.name === 'rattan' || (frame.trickName === 'nanman' && hasHero(p, 'zhurong')))
      return 0;
    const hit = damagePlan(
      state,
      { type: 'RESOLVE_DAMAGE', sourceId: source.id, targetId: p.id, element: 'normal', amount: 1 },
      source,
      p
    );
    if (hit.amount < p.hp) return 0;
    return p.role === 'monarch' ? 3 : p === actor ? 2 : 1;
  }
  const now = evaluateRelation(state, actor, current) > 0 ? danger(current) : 0;
  return queue.targets.slice(queue.cursor).some((id) => {
    const ally = getPlayer(state, id);
    return evaluateRelation(state, actor, ally) >= 45 && danger(ally) > now;
  });
}
