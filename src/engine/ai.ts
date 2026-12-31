import { CARD_META, isRedSuit, isShaCard } from './cards';
import {
  canRespondWithCard,
  effectiveSuit,
  getAlivePlayersInOrder,
  getDistance,
  getLegalTargetsForCard,
  getOtherAlivePlayersInOrder,
  getPlayer,
  hasHero,
  hasKongchengImmunity,
  isInAttackRange,
} from './gameEngine';
import {
  CardInstance,
  GameAction,
  GameState,
  PlayerState,
  Suit,
} from './types';

export function evaluateRelation(
  state: GameState,
  actor: PlayerState,
  target: PlayerState
): number {
  if (actor.id === target.id) return 100;

  const alive = state.players.filter((p) => p.alive);
  const monarch = state.players.find((p) => p.role === 'monarch')!;

  if (actor.role === 'monarch') {
    // A game still running with only two survivors cannot have a loyalist left.
    if (alive.length === 2) return -100;
    if (target.monarchHostility >= 35) return -95;
    if (target.monarchHostility <= -35) return 85;
    return -15;
  }

  if (actor.role === 'loyalist') {
    if (target.role === 'monarch') return 100;
    // In a three-seat endgame the only other non-monarch cannot be an ally.
    if (alive.length === 3) return -100;
    if (target.monarchHostility >= 25) return -95;
    if (target.monarchHostility <= -40) return 65;
    return -25;
  }

  if (actor.role === 'rebel') {
    if (target.role === 'monarch') return -100;
    if (target.monarchHostility >= 30) return 80;
    if (target.monarchHostility <= -30) return -80;
    return -20;
  }

  if (alive.length === 2 && target.role === 'monarch') {
    return -100;
  }
  if (target.role === 'monarch') {
    return monarch.hp <= 2 ? 75 : -10;
  }
  if (target.monarchHostility >= 30) {
    return -85;
  }
  return -55;
}

function cardKeepPriority(card: CardInstance, player: PlayerState): number {
  switch (card.name) {
    case 'tao':
      return 100;
    case 'wuxie':
      return 86;
    case 'shan':
      return 80;
    case 'wuzhong':
      return 78;
    case 'jiu':
      return player.hp <= 2 ? 76 : 58;
    case 'fire_sha':
    case 'thunder_sha':
      return 66;
    case 'sha':
      return 62;
    case 'shunshou':
    case 'guohe':
      return 68;
    case 'lebusishu':
    case 'bingliang':
      return 64;
    case 'nanman':
    case 'wanjian':
    case 'juedou':
      return 60;
    default:
      return 45;
  }
}

function pickBestEnemy(
  state: GameState,
  actor: PlayerState,
  candidateIds: string[]
): PlayerState | null {
  const enemies = candidateIds
    .map((id) => getPlayer(state, id))
    .filter((t) => evaluateRelation(state, actor, t) < -10);

  if (enemies.length === 0) return null;

  enemies.sort((a, b) => {
    const relA = evaluateRelation(state, actor, a);
    const relB = evaluateRelation(state, actor, b);
    const scoreA =
      -relA +
      (5 - a.hp) * 14 +
      (a.role === 'monarch' && actor.role === 'rebel' ? 35 : 0);
    const scoreB =
      -relB +
      (5 - b.hp) * 14 +
      (b.role === 'monarch' && actor.role === 'rebel' ? 35 : 0);
    return scoreB - scoreA;
  });

  return enemies[0];
}

export function computeAiAction(state: GameState): GameAction {
  const prompt = state.prompt;
  if (!prompt) {
    throw new Error('computeAiAction called with no active prompt');
  }

  const actor = getPlayer(state, prompt.playerId);

  // 1. GUANXING_ARRANGE
  if (prompt.type === 'GUANXING_ARRANGE') {
    const cards = [...prompt.cards];
    const lastJudge = actor.judges[actor.judges.length - 1];
    const topIds: string[] = [];
    const bottomIds: string[] = [];

    if (
      (lastJudge?.asDelayedTrick ?? lastJudge?.name) === 'lebusishu'
    ) {
      const heartIdx = cards.findIndex((c) => c.suit === 'heart');
      if (heartIdx !== -1) {
        topIds.push(cards.splice(heartIdx, 1)[0].id);
      }
    } else if (
      (lastJudge?.asDelayedTrick ?? lastJudge?.name) === 'bingliang'
    ) {
      const clubIdx = cards.findIndex((c) => c.suit === 'club');
      if (clubIdx !== -1) {
        topIds.push(cards.splice(clubIdx, 1)[0].id);
      }
    }

    cards.sort(
      (a, b) => cardKeepPriority(b, actor) - cardKeepPriority(a, actor)
    );
    for (const c of cards) {
      if (topIds.length < 3) {
        topIds.push(c.id);
      } else {
        bottomIds.push(c.id);
      }
    }

    return {
      type: 'SUBMIT_GUANXING',
      playerId: actor.id,
      topCardIds: topIds,
      bottomCardIds: bottomIds,
    };
  }

  // 2. ASK_REDIRECT (Da Qiao Liuli / Xiao Qiao Tianxiang)
  if (prompt.type === 'ASK_REDIRECT') {
    const enemy = pickBestEnemy(state, actor, prompt.validTargetIds);
    if (!enemy || prompt.validCardIds.length === 0) {
      return {
        type: 'SUBMIT_REDIRECT',
        playerId: actor.id,
        cardId: null,
        targetId: null,
      };
    }
    const candidateCards = actor.hand
      .filter((c) => prompt.validCardIds.includes(c.id))
      .sort((a, b) => cardKeepPriority(a, actor) - cardKeepPriority(b, actor));
    if (candidateCards.length === 0) {
      return {
        type: 'SUBMIT_REDIRECT',
        playerId: actor.id,
        cardId: null,
        targetId: null,
      };
    }
    return {
      type: 'SUBMIT_REDIRECT',
      playerId: actor.id,
      cardId: candidateCards[0].id,
      targetId: enemy.id,
    };
  }

  // 3. ASK_RESPONSE_CARD
  if (prompt.type === 'ASK_RESPONSE_CARD') {
    if (prompt.allowHujia) {
      return {
        type: 'RESPOND_CARD',
        playerId: actor.id,
        cardId: null,
        useHujia: true,
      };
    }
    if (prompt.allowEightTrigrams) {
      return {
        type: 'RESPOND_CARD',
        playerId: actor.id,
        cardId: null,
        useEightTrigrams: true,
      };
    }

    const usable = actor.hand.filter(
      (c) => canRespondWithCard(actor, c, prompt.needed, state).valid
    );
    if (usable.length === 0) {
      return { type: 'RESPOND_CARD', playerId: actor.id, cardId: null };
    }

    if (prompt.needed === 'wuxie') {
      const top = state.stack[state.stack.length - 1];
      if (!top || top.type !== 'ASK_WUXIE') {
        return { type: 'RESPOND_CARD', playerId: actor.id, cardId: null };
      }
      const target = getPlayer(state, top.targetId);
      const rel = evaluateRelation(state, actor, target);
      const isBeneficialTrick =
        top.trickName === 'wuzhong' || top.trickName === 'taoyuan';

      const shouldPlay = isBeneficialTrick
        ? top.currentlyNegated
          ? rel >= 50
          : rel <= -55
        : top.currentlyNegated
          ? rel <= -65
          : rel >= 45;

      return {
        type: 'RESPOND_CARD',
        playerId: actor.id,
        cardId: shouldPlay ? usable[0].id : null,
      };
    }

    if (prompt.needed === 'tao' || prompt.needed === 'tao_or_jiu') {
      const dying = prompt.targetId ? getPlayer(state, prompt.targetId) : actor;
      const rel = evaluateRelation(state, actor, dying);
      if (rel >= 40) {
        const jiu = usable.find((c) => c.name === 'jiu');
        // Hua Tuo prefers spending non-Tao red cards via Jijiu first!
        const nonTaoRed = usable.find((c) => c.name !== 'tao' && c.name !== 'jiu');
        return {
          type: 'RESPOND_CARD',
          playerId: actor.id,
          cardId: (jiu ?? nonTaoRed ?? usable[0]).id,
        };
      }
      return { type: 'RESPOND_CARD', playerId: actor.id, cardId: null };
    }

    if (prompt.needed === 'shan') {
      if (prompt.targetId && prompt.targetId !== actor.id) {
        const target = getPlayer(state, prompt.targetId);
        if (evaluateRelation(state, actor, target) < 40) {
          return { type: 'RESPOND_CARD', playerId: actor.id, cardId: null };
        }
      }
      // Zhen Ji prefers discarding low-priority black cards via Qingguo before pure Shan
      const sorted = [...usable].sort(
        (a, b) => cardKeepPriority(a, actor) - cardKeepPriority(b, actor)
      );
      return {
        type: 'RESPOND_CARD',
        playerId: actor.id,
        cardId: sorted[0].id,
      };
    }

    if (prompt.needed === 'sha') {
      if (
        prompt.sourceId === actor.id &&
        prompt.targetId &&
        evaluateRelation(state, actor, getPlayer(state, prompt.targetId)) > 20
      ) {
        return { type: 'RESPOND_CARD', playerId: actor.id, cardId: null };
      }
      const pureSha = usable.find((c) => isShaCard(c.name));
      return {
        type: 'RESPOND_CARD',
        playerId: actor.id,
        cardId: (pureSha ?? usable[0]).id,
      };
    }
  }

  // 4. PICK_TARGET_CARD
  if (prompt.type === 'PICK_TARGET_CARD') {
    const target = getPlayer(state, prompt.targetId);
    const rel = evaluateRelation(state, actor, target);

    if (rel >= 40) {
      const judgeOpt = prompt.options.find((o) => o.zone === 'judge');
      if (judgeOpt) {
        return {
          type: 'SUBMIT_TARGET_CARD',
          playerId: actor.id,
          zone: 'judge',
          cardId: judgeOpt.cardId,
        };
      }
    }

    // In a duel, removing the defensive mount can make a stranded attack usable.
    const mount = prompt.options.find(o => o.zone === 'equip' && o.slot === 'plusHorse');
    if (mount && state.players.filter(p => p.alive).length === 2 &&
        !isInAttackRange(state, actor.id, target.id)) {
      return { type: 'SUBMIT_TARGET_CARD', playerId: actor.id, zone: 'equip', cardId: mount.cardId };
    }
    const armorOpt = prompt.options.find(
      (o) =>
        o.zone === 'equip' &&
        o.slot === 'armor' &&
        !(
          target.equips.armor?.name === 'silver_lion' &&
          target.hp < target.maxHp
        )
    );
    if (armorOpt) {
      return {
        type: 'SUBMIT_TARGET_CARD',
        playerId: actor.id,
        zone: 'equip',
        cardId: armorOpt.cardId,
      };
    }
    const horseOrWeapon = prompt.options.find(
      (o) =>
        o.zone === 'equip' &&
        (o.slot === 'plusHorse' ||
          o.slot === 'weapon' ||
          o.slot === 'minusHorse')
    );
    if (horseOrWeapon) {
      return {
        type: 'SUBMIT_TARGET_CARD',
        playerId: actor.id,
        zone: 'equip',
        cardId: horseOrWeapon.cardId,
      };
    }
    const handOpt =
      prompt.options.find((o) => o.zone === 'hand') ?? prompt.options[0];
    return {
      type: 'SUBMIT_TARGET_CARD',
      playerId: actor.id,
      zone: handOpt.zone,
      cardId: handOpt.cardId,
    };
  }

  // 5. DISCARD_CARDS
  if (prompt.type === 'DISCARD_CARDS') {
    const sorted = [...actor.hand].sort(
      (a, b) => cardKeepPriority(a, actor) - cardKeepPriority(b, actor)
    );
    return {
      type: 'SUBMIT_DISCARD',
      playerId: actor.id,
      cardIds: sorted.slice(0, prompt.count).map((c) => c.id),
    };
  }

  // 6. FANJIAN_PICK_SUIT
  if (prompt.type === 'FANJIAN_PICK_SUIT') {
    const suits: Suit[] = ['heart', 'diamond', 'spade', 'club'];
    const pick = suits[(state.eventSeq + actor.seat) % suits.length];
    return {
      type: 'SUBMIT_FANJIAN_SUIT',
      playerId: actor.id,
      suit: pick,
    };
  }

  // 7. YIJI_GIVE
  if (prompt.type === 'YIJI_GIVE') {
    const allies = getOtherAlivePlayersInOrder(state, actor.id).filter(
      (p) => evaluateRelation(state, actor, p) >= 60
    );
    if (allies.length > 0 && actor.hand.length >= 3) {
      allies.sort((a, b) => a.hp - b.hp);
      return {
        type: 'SUBMIT_YIJI',
        playerId: actor.id,
        targetId: allies[0].id,
        cardIds: actor.hand
          .slice(0, Math.min(2, prompt.maxCards))
          .map((c) => c.id),
      };
    }
    return {
      type: 'SUBMIT_YIJI',
      playerId: actor.id,
      targetId: null,
      cardIds: [],
    };
  }

  // 8. PLAY_PHASE
  const wuzhong = actor.hand.find((c) => c.name === 'wuzhong');
  if (wuzhong) {
    return { type: 'USE_CARD', playerId: actor.id, cardId: wuzhong.id };
  }

  const opponents = getOtherAlivePlayersInOrder(state, actor.id);
  const rival = opponents.length === 1 ? opponents[0] : undefined;
  const duelDistance = rival ? getDistance(state, actor.id, rival.id) : 1;
  const shielded = rival?.equips.armor?.name === 'renwang_shield';
  const canHit = (c: CardInstance, weapon = actor.equips.weapon?.name) =>
    !shielded || weapon === 'qinggang_sword' || isRedSuit(effectiveSuit(actor, c));
  for (const card of actor.hand) {
    const meta = CARD_META[card.name];
    if (meta.category === 'equip' && meta.equipSlot) {
      const current = actor.equips[meta.equipSlot];
      if (rival && meta.equipSlot === 'weapon' && !actor.unlimitedRangeThisTurn &&
          (meta.weaponRange ?? 1) < duelDistance) continue;
      const wantsSwap =
        !current ||
        (rival && meta.equipSlot === 'weapon' && !isInAttackRange(state, actor.id, rival.id)) ||
        hasHero(actor, 'sunshangxiang') ||
        (current.name === 'silver_lion' && actor.hp < actor.maxHp) ||
        (meta.equipSlot === 'weapon' &&
          card.name === 'zhuge_crossbow' &&
          actor.hand.filter((c) => isShaCard(c.name) && canHit(c, card.name)).length >= 2);
      if (wantsSwap) {
        return { type: 'USE_CARD', playerId: actor.id, cardId: card.id };
      }
    }
  }

  // Hua Tuo Qingnang heal self or injured ally
  if (
    hasHero(actor, 'huatuo') &&
    !actor.qingnangUsed &&
    actor.hand.length >= 1
  ) {
    const injuredAllies = getAlivePlayersInOrder(state, actor.id).filter(
      (p) => p.hp < p.maxHp && evaluateRelation(state, actor, p) >= 45
    );
    if (injuredAllies.length > 0) {
      injuredAllies.sort((a, b) => a.hp - b.hp);
      // In a duel, spend a spare defense or a recovery card before a usable attack.
      const priority = (card: CardInstance) => {
        if (rival) {
          const spareDefense = (card.name === 'shan' || card.name === 'wuxie') &&
            actor.hand.some(c => c !== card && c.name === card.name);
          if (spareDefense || card.name === 'tao') return 50;
        }
        return cardKeepPriority(card, actor);
      };
      const sortedHand = [...actor.hand].sort((a, b) => priority(a) - priority(b));
      return {
        type: 'USE_SKILL',
        playerId: actor.id,
        skillId: 'qingnang',
        cardIds: [sortedHand[0].id],
        targetIds: [injuredAllies[0].id],
      };
    }
  }

  if (actor.hp < actor.maxHp) {
    const tao = actor.hand.find((c) => c.name === 'tao');
    if (tao) {
      return { type: 'USE_CARD', playerId: actor.id, cardId: tao.id };
    }
  }

  // Sun Quan Zhiheng: cycle low-value cards (or full hand if all low value for +1 bonus!)
  if (
    hasHero(actor, 'sunquan') &&
    !actor.zhihengUsed &&
    actor.hand.length >= 1
  ) {
    // In a duel keep a viable attack and its wine. Cycle surplus recovery instead
    // of repeatedly exchanging every ordinary Sha before the attack step.
    const strike = rival && actor.hand.find((c) => isShaCard(c.name) && canHit(c) &&
      getLegalTargetsForCard(state, actor.id, c).playable);
    const kept = new Set<CardInstance['name']>();
    const expendable = actor.hand.filter((c) => {
      if (rival) {
        if (c.name === 'tao' || c.name === 'shan' || c.name === 'wuxie') {
          if (kept.has(c.name)) return true;
          kept.add(c.name);
          return false;
        }
        if (strike && (c === strike || c.name === 'jiu' ||
            (isShaCard(c.name) && actor.equips.weapon?.name === 'zhuge_crossbow'))) return false;
        if (['lebusishu', 'bingliang', 'wanjian', 'nanman', 'juedou'].includes(c.name) &&
            getLegalTargetsForCard(state, actor.id, c).playable) return false;
      }
      return cardKeepPriority(c, actor) <= 65;
    });
    if (expendable.length >= 1) {
      return {
        type: 'USE_SKILL',
        playerId: actor.id,
        skillId: 'zhiheng',
        cardIds: expendable.map((c) => c.id),
        targetIds: [],
      };
    }
  }

  // Rescue ally's delayed trick
  for (const trickName of ['shunshou', 'guohe'] as const) {
    const card = actor.hand.find((c) => c.name === trickName);
    if (!card) continue;
    const legal = getLegalTargetsForCard(state, actor.id, card);
    if (!legal.playable) continue;
    const allyInTrouble = legal.validTargetIds
      .map((id) => getPlayer(state, id))
      .find(
        (p) => evaluateRelation(state, actor, p) >= 50 && p.judges.length > 0
      );
    if (allyInTrouble) {
      return {
        type: 'USE_CARD',
        playerId: actor.id,
        cardId: card.id,
        targetIds: [allyInTrouble.id],
      };
    }
  }

  // Sun Shangxiang Jieyin
  if (
    hasHero(actor, 'sunshangxiang') &&
    !actor.jieyinUsed &&
    actor.hand.length >= 2
  ) {
    const others = getOtherAlivePlayersInOrder(state, actor.id).filter(
      (p) => p.hp < p.maxHp && evaluateRelation(state, actor, p) >= 45
    );
    if (others.length > 0 && (actor.hp < actor.maxHp || actor.hand.length >= 4)) {
      const sortedHand = [...actor.hand].sort(
        (a, b) => cardKeepPriority(a, actor) - cardKeepPriority(b, actor)
      );
      return {
        type: 'USE_SKILL',
        playerId: actor.id,
        skillId: 'jieyin',
        cardIds: [sortedHand[0].id, sortedHand[1].id],
        targetIds: [others[0].id],
      };
    }
  }

  // Guan Yinping Xueji
  if (
    hasHero(actor, 'guanyinping') &&
    !actor.xuejiUsed &&
    actor.hand.length >= 1
  ) {
    const redCards = actor.hand
      .filter((c) => isRedSuit(effectiveSuit(actor, c)) && c.name !== 'tao')
      .sort((a, b) => cardKeepPriority(a, actor) - cardKeepPriority(b, actor));
    const inRangeEnemies = getOtherAlivePlayersInOrder(state, actor.id).filter(
      (p) =>
        isInAttackRange(state, actor.id, p.id) &&
        evaluateRelation(state, actor, p) < -15
    );
    if (redCards.length > 0 && inRangeEnemies.length > 0) {
      const maxT = Math.max(1, actor.maxHp - actor.hp);
      return {
        type: 'USE_SKILL',
        playerId: actor.id,
        skillId: 'xueji',
        cardIds: [redCards[0].id],
        targetIds: inRangeEnemies.slice(0, maxT).map((e) => e.id),
      };
    }
  }

  // Diaochan Lijian
  if (
    hasHero(actor, 'diaochan') &&
    !actor.lijianUsed &&
    actor.hand.length >= 1
  ) {
    const enemies = getOtherAlivePlayersInOrder(state, actor.id).filter(
      (p) => evaluateRelation(state, actor, p) < -15
    );
    if (enemies.length >= 2) {
      const dst = enemies.find((e) => !hasKongchengImmunity(e));
      const src = enemies.find((e) => e.id !== dst?.id);
      if (dst && src) {
        const sortedHand = [...actor.hand].sort(
          (a, b) => cardKeepPriority(a, actor) - cardKeepPriority(b, actor)
        );
        return {
          type: 'USE_SKILL',
          playerId: actor.id,
          skillId: 'lijian',
          cardIds: [sortedHand[0].id],
          targetIds: [src.id, dst.id],
        };
      }
    }
  }

  // Zhou Yu Fanjian
  if (
    hasHero(actor, 'zhouyu') &&
    !actor.fanjianUsed &&
    actor.hand.length >= 2
  ) {
    const others = getOtherAlivePlayersInOrder(state, actor.id).map((p) => p.id);
    const enemy = pickBestEnemy(state, actor, others);
    if (enemy) {
      const sortedHand = [...actor.hand].sort(
        (a, b) => cardKeepPriority(a, actor) - cardKeepPriority(b, actor)
      );
      return {
        type: 'USE_SKILL',
        playerId: actor.id,
        skillId: 'fanjian',
        cardIds: [sortedHand[0].id],
        targetIds: [enemy.id],
      };
    }
  }

  // Shunshou / Guohe on enemies
  for (const trickName of ['shunshou', 'guohe'] as const) {
    const card = actor.hand.find((c) => c.name === trickName);
    if (!card) continue;
    const legal = getLegalTargetsForCard(state, actor.id, card);
    const enemy = pickBestEnemy(state, actor, legal.validTargetIds);
    if (enemy) {
      return {
        type: 'USE_CARD',
        playerId: actor.id,
        cardId: card.id,
        targetIds: [enemy.id],
      };
    }
  }

  // AOE Tricks
  for (const aoeName of ['nanman', 'wanjian'] as const) {
    const card = actor.hand.find((c) => c.name === aoeName);
    if (!card) continue;
    const others = getOtherAlivePlayersInOrder(state, actor.id);
    const monarchEndangered = others.some(
      (p) =>
        p.role === 'monarch' &&
        p.hp <= 1 &&
        (actor.role === 'loyalist' || (actor.role === 'renegade' && !rival))
    );
    const enemyCount = others.filter(
      (p) => evaluateRelation(state, actor, p) < -15
    ).length;
    if (!monarchEndangered && enemyCount >= 1) {
      return { type: 'USE_CARD', playerId: actor.id, cardId: card.id };
    }
  }

  const taoyuan = actor.hand.find((c) => c.name === 'taoyuan');
  if (taoyuan) {
    let netBenefit = 0;
    for (const p of state.players) {
      if (p.alive && p.hp < p.maxHp) {
        netBenefit += evaluateRelation(state, actor, p) >= 30 ? 1 : -1;
      }
    }
    if (netBenefit >= 1) {
      return { type: 'USE_CARD', playerId: actor.id, cardId: taoyuan.id };
    }
  }

  const juedou = actor.hand.find((c) => c.name === 'juedou');
  if (juedou) {
    const myShas = actor.hand.filter(
      (c) => canRespondWithCard(actor, c, 'sha', state).valid
    ).length;
    if (myShas >= 1 || rival?.hand.length === 0) {
      const legal = getLegalTargetsForCard(state, actor.id, juedou);
      const enemy = pickBestEnemy(state, actor, legal.validTargetIds);
      if (enemy) {
        return {
          type: 'USE_CARD',
          playerId: actor.id,
          cardId: juedou.id,
          targetIds: [enemy.id],
        };
      }
    }
  }

  // Delayed control tricks + Da Qiao Guose (Diamond -> Lebusishu)
  for (const ctrlName of ['lebusishu', 'bingliang'] as const) {
    const card = actor.hand.find((c) => c.name === ctrlName);
    if (!card) continue;
    const legal = getLegalTargetsForCard(state, actor.id, card);
    const enemy = pickBestEnemy(state, actor, legal.validTargetIds);
    if (enemy) {
      return {
        type: 'USE_CARD',
        playerId: actor.id,
        cardId: card.id,
        targetIds: [enemy.id],
      };
    }
  }

  if (hasHero(actor, 'daqiao')) {
    const diamondCard = actor.hand
      .filter((c) => effectiveSuit(actor, c) === 'diamond' && c.name !== 'tao')
      .sort((a, b) => cardKeepPriority(a, actor) - cardKeepPriority(b, actor))[0];
    if (diamondCard) {
      const legal = getLegalTargetsForCard(
        state,
        actor.id,
        diamondCard,
        'lebusishu'
      );
      const enemy = pickBestEnemy(state, actor, legal.validTargetIds);
      if (enemy) {
        return {
          type: 'USE_CARD',
          playerId: actor.id,
          cardId: diamondCard.id,
          targetIds: [enemy.id],
          asCardName: 'lebusishu',
        };
      }
    }
  }

  const shaCandidate =
    actor.hand.find((c) => isShaCard(c.name) && canHit(c)) ??
    (hasHero(actor, 'zhaoyun') &&
    actor.hand.filter((c) => c.name === 'shan').length >= 2
      ? actor.hand.find((c) => c.name === 'shan' && canHit(c))
      : undefined);

  if (shaCandidate) {
    const asName = isShaCard(shaCandidate.name) ? undefined : 'sha';
    const legal = getLegalTargetsForCard(state, actor.id, shaCandidate, asName);
    if (legal.playable) {
      const enemy = pickBestEnemy(state, actor, legal.validTargetIds);
      if (enemy) {
        const jiu = actor.hand.find((c) => c.name === 'jiu');
        if (jiu && !actor.jiuUsedThisTurn && !actor.jiuActive) {
          return { type: 'USE_CARD', playerId: actor.id, cardId: jiu.id };
        }
        return {
          type: 'USE_CARD',
          playerId: actor.id,
          cardId: shaCandidate.id,
          targetIds: [enemy.id],
          asCardName: asName,
        };
      }
    }
  }

  return { type: 'END_PLAY_PHASE', playerId: actor.id };
}
