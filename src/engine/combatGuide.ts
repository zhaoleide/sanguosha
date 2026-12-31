import { CARD_META, isBlackSuit, isRedSuit, isShaCard } from './cards';
import { blessing } from './journey';
import { skyOwner } from './mythState';
import { canRespondWithCard, effectiveSuit, hasHero, playableCards } from './rules';
import type { CardInstance, CardName, DamageFrame, GameState, PlayerState as Player, ShaFrame } from './types';

// The guide and resolution share a pure calculation. It may use public counts,
// visible equipment and marks, never an opponent's hand, identity or next draw.
export function strikeTerms(
  state: GameState,
  p: Player,
  card: CardInstance | undefined,
  printed: CardName,
  colorless = !card
) {
  const name = printed === 'sha' && skyOwner(state, 'wind') ? 'fire_sha' : printed;
  const redBlade = !!card && !colorless && hasHero(p, 'guanyu') && isRedSuit(effectiveSuit(p, card));
  return {
    name,
    redBlade,
    double: hasHero(p, 'lubu'),
    element: CARD_META[name].element ?? 'normal',
    damageAmount: p.jiuActive ? 2 : 1,
    ignoreArmor: redBlade || p.equips.weapon?.name === 'qinggang_sword',
  };
}

export function blockedBy(
  source: Player,
  target: Player,
  attack: Pick<ShaFrame, 'colorless' | 'shaCard' | 'element' | 'ignoreArmor'>
) {
  if (attack.ignoreArmor) return;
  const armor = target.equips.armor?.name;
  if (armor === 'rattan' && attack.element === 'normal') return '藤甲';
  if (
    armor === 'renwang_shield' &&
    !attack.colorless &&
    attack.shaCard &&
    isBlackSuit(effectiveSuit(source, attack.shaCard))
  )
    return '仁王盾';
}

export function damagePlan(state: GameState, hit: DamageFrame, source: Player | null, target: Player) {
  const loss = !!hit.isHpLoss || (!!source && hasHero(source, 'zhangchunhua'));
  const blade = !!hit.isShaHit && source?.equips.weapon?.name === 'guding_blade' && !target.hand.length;
  const pressure =
    state.scenario?.kind === 'siege' && hit.isShaHit && state.round >= 8
      ? 1 + Math.floor((state.round - 8) / 4)
      : 0;
  const edge =
    !!hit.isShaHit &&
    !!source &&
    source.seat === state.turnIndex &&
    !source.turnUses.edge &&
    !!blessing(state, source, 'edge');
  let amount = hit.amount + Number(blade) + pressure + Number(edge);
  const sky = skyOwner(state);
  const bone =
    !loss &&
    !!source &&
    !!hit.isShaHit &&
    hasHero(source, 'mo_zhaoyun') &&
    source.hp <= 2 &&
    !source.turnUses.gulong;
  if (bone) amount++;
  const wind = !loss && sky?.myth.sky === 'wind' && hit.element === 'fire' && !hit.propagated;
  if (wind) amount++;
  const fog = !loss && sky?.myth.sky === 'mist' && target.myth.mist && hit.element !== 'thunder';
  if (fog) amount = 0;
  const armor = !loss && !hit.ignoreArmor ? target.equips.armor?.name : undefined;
  const rattan = amount > 0 && armor === 'rattan' && hit.element === 'fire';
  if (rattan) amount++;
  const charm = !loss && amount > 0 && source?.faceDown && hasHero(target, 'zoushi');
  if (charm) amount--;
  const tide =
    !loss && amount > 0 && hasHero(target, 'shen_zhenji') && hit.element !== 'normal' && !target.turnUses.luoshui;
  if (tide) amount--;
  const shield = !loss && amount > 0 && target.shield > 0;
  if (shield) amount--;
  const lion = amount > 1 && armor === 'silver_lion';
  if (lion) amount = 1;
  return { amount, loss, blade, pressure, edge, bone, sky, wind, fog, rattan, charm, tide, shield, lion };
}

export function attackForecast(
  state: GameState,
  source: Player,
  target: Player,
  card: CardInstance,
  as: CardName = card.name,
  colorless = false
) {
  const { element, damageAmount, ignoreArmor, double } = strikeTerms(state, source, card, as, colorless);
  const block = blockedBy(source, target, { element, shaCard: card, ignoreArmor, colorless });
  const plan = damagePlan(
    state,
    {
      type: 'RESOLVE_DAMAGE',
      sourceId: source.id,
      targetId: target.id,
      isShaHit: true,
      ignoreArmor,
      amount: damageAmount,
      element,
    },
    source,
    target
  );
  const { loss, shield, fog, tide, charm } = plan;
  const mirror = target.myth.moonOwner && state.players.find((p) => p.id === target.myth.moonOwner);
  const rewind =
    !loss &&
    plan.amount >= target.hp &&
    mirror &&
    mirror.alive &&
    hasHero(mirror, 'shen_diaochan') &&
    !mirror.limitedUsed &&
    (mirror.myth.moon ?? 0) + Number(shield && target.shieldOwner === mirror.id) >= 2;
  const reason =
    block ||
    (rewind
      ? '溯月'
      : fog
        ? '大雾'
        : !plan.amount
          ? shield
            ? '护盾'
            : tide
              ? '洛水'
              : charm
                ? '迷音'
                : '抵消'
          : undefined);
  const amount = reason ? 0 : plan.amount;
  const linked =
    !loss && amount > 0 && target.chained && element !== 'normal'
      ? state.players.filter((p) => p.alive && p.id !== target.id && p.chained).map((p) => p.id)
      : [];
  const dodges = double ? 2 : 1;
  const nature = loss ? '流失' : element === 'fire' ? '火' : element === 'thunder' ? '雷' : '';
  const label = reason ? reason + '抵挡' : nature + '−' + amount + (linked.length ? ' 连' + linked.length : '');
  return { amount, loss, reason, element, dodges, linked, label };
}

export function canPassAutomatically(state: GameState): boolean {
  const { prompt } = state;
  const owner = state.players[0];
  if (
    state.practice ||
    !owner?.alive ||
    prompt?.type !== 'ASK_RESPONSE_CARD' ||
    owner.id !== prompt.playerId ||
    prompt.allowEightTrigrams ||
    prompt.allowHujia ||
    prompt.needed === 'tao' ||
    prompt.needed === 'tao_or_jiu'
  )
    return false;
  if (prompt.needed === 'sha' && owner.equips.weapon?.name === 'serpent_spear' && owner.hand.length >= 2)
    return false;
  return !playableCards(owner).some((c) => canRespondWithCard(owner, c, prompt.needed, state).valid);
}

export function playForecast(state: GameState, target: Player, card: CardInstance, as = card.name) {
  if (isShaCard(as)) return attackForecast(state, state.players[0], target, card, as).label;
  switch (as) {
    case 'shunshou':
      return '获得 1 张';
    case 'guohe':
      return '弃置 1 张';
    case 'juedou':
      return '轮流出杀';
    case 'lebusishu':
      return '判定跳过出牌';
    case 'bingliang':
      return '判定跳过摸牌';
    case 'huogong':
      return '同花色点火';
    case 'tiesuo':
      return target.chained ? '解除连环' : '横置连环';
  }
}
