import { isRedSuit, isShaCard } from './cards';
import {
  conversionsFor, effectiveDelayedName, forcedTargets, getDistance, getLegalTargetsForCard, getOtherAlivePlayersInOrder,
  getPlayer, hasHero, playableCards,
} from './rules';
import { dreamRank, skyFor, skyOwner, transferAmount } from './mythState';
import { cardKeepPriority, evaluateRelation, pickBestEnemy } from './strategy';
import { renegadePlan } from './counsel';
import { areaWorth, reservePeach } from './tactics';
import { techniques, techniqueAction } from './techniques';
import type { CardInstance, ChoicePrompt, GameAction, GameState, PlayerState as Player } from './types';

export function chooseCards(state: GameState, p: Player, prompt: ChoicePrompt): GameAction {
  const other = prompt.targetId ? getPlayer(state, prompt.targetId) : null;
  const friend = other && evaluateRelation(state, p, other) > 0;
  const keep = (card: CardInstance) => cardKeepPriority(card, p);
  const cards = [...prompt.cards].sort((a, b) => keep(a) - keep(b));
  let pass = false;
  switch (prompt.reason) {
    case 'purge':{
      const priority=(c:CardInstance)=>effectiveDelayedName(c)==='lebusishu'?3:effectiveDelayedName(c)==='bingliang'?2:1;
      cards.sort((a,b)=>priority(b)-priority(a));
      pass=priority(cards[0])===1 && p.hp>=3;
      break;
    }
    case 'purgeCost':
      pass=(p.hp<=2&&keep(cards[1])>=80) || (p.hand.length<=2 && prompt.revealed && effectiveDelayedName(prompt.revealed)==='bingliang')===true;
      break;
    case 'mirror':
      // Prefer a cheap offering to empowering a hostile seat with a kill.
      pass = p.shield > 0 || (p.hp > 2 && keep(cards[0]) >= 78);
      break;
    case 'strings':
      pass = !!friend && (p.shield > 0 || (p.hp >= 3 && (other!.hp === 1 || keep(cards[0]) >= 80)));
      break;
    case 'embers':
      pass = p.hp > 2 && !p.chained && p.equips.armor?.name !== 'rattan' && keep(cards[0]) >= 80;
      break;
    case 'abyss':
      pass = p.maxHp >= 3 && p.hp < p.maxHp && keep(cards[1]) >= 76;
      break;
    case 'duel':
      cards.sort((a, b) => b.rank - a.rank || keep(a) - keep(b));
      break;
    case 'wugu':
      cards.sort((a, b) => keep(b) - keep(a));
      break;
    case 'reveal':
      // Avoid diamonds and hearts when there are safer public alternatives.
      cards.sort((a, b) => Number(isRedSuit(a.suit)) - Number(isRedSuit(b.suit)));
      break;
    case 'burn':
      pass = !!friend || (cards[0].name === 'tao' && p.hp <= 2 && other?.hp !== 1);
      break;
    case 'swords':
      pass = !!friend || keep(cards[0]) >= 72;
      break;
    case 'ice':
      pass = !other || !!friend || other.hp < 3 || other.hand.length < 2 || !other.equips.armor;
      break;
    case 'axe':
      pass = !!friend || (other?.hp !== 1 && keep(cards[1]) >= 80);
      break;
  }
  return { type: 'CHOOSE', playerId: p.id, ids: pass ? [] : cards.slice(0, prompt.count).map(c => c.id) };
}

export function planTechnique(state: GameState, p: Player, duelStrike?: CardInstance): GameAction | undefined {
  const rel = (t: Player) => evaluateRelation(state, p, t);
  const threat = (t: Player) => -rel(t) + (t.hp <= 2 ? 8 : 0);
  const others = getOtherAlivePlayersInOrder(state, p.id);
  const keep = (c: CardInstance) => cardKeepPriority(c, p);
  let best: GameAction | undefined;
  let bestScore = 0;
  const peach = reservePeach(state,p) ? playableCards(p).find(c=>c.name==='tao') : undefined;
  for (const { id, choices } of techniques(state, p)) {
    for (const choice of choices) {
      const { targets, cards } = choice;
      const [a, b] = targets;
      const [c, d] = cards;
      // A direct heal or handing the peach to the wounded ally still protects them.
      if (peach && cards.includes(peach) &&
          !(a && a!==p && a.hp<=1 && rel(a)>=50 && ['rende','fenhui','chaoyang','huimin'].includes(id))) continue;
      const cost = cards.reduce((sum, card) => sum + keep(card), 0) / 8;
      let score = 0;
      if (others.length===1 && id==='lingxi' && !p.chained && !p.judges.length && !p.myth.emberOwner &&
          (c===duelStrike || c.name==='jiu' || c.name==='juedou' || c.name==='wanjian' || c.name==='tao'))continue;
      if (others.length === 1 && (id === 'hucheng' || id === 'tuxi')) {
        // A wounded Xingcai gets this shield at the end of the turn anyway.
        if (id === 'hucheng' && p.hp < p.maxHp) continue;
        if (duelStrike && (c === duelStrike || c.name === 'jiu' ||
            (isShaCard(c.name) && p.equips.weapon?.name === 'zhuge_crossbow'))) continue;
        if (others[0].shield && ['jiu', 'juedou', 'nanman', 'wanjian', 'huogong'].includes(c.name)) continue;
      }
      switch (id) {
        case 'wooden_ox':
          if (!a && p.hand.length > p.hp && !p.hand.some(t => isShaCard(t.name))) score = 4 + keep(c) / 100;
          if (a && rel(a) > 40 && a.hand.length <= 1 && p.hand.length > 2) score = rel(a) / 4 - cost;
          break;
        case 'serpent_spear':
          if (!p.hand.some(t => isShaCard(t.name)) && a.equips.armor?.name !== 'rattan') score = threat(a) - cost;
          break;
        case 'rende':
          if (p.role==='renegade' && (renegadePlan(state,p)==='cleanup' || others.length<=2))break;
          if (rel(a) > 20 && p.hand.length > cards.length)
            score = rel(a) / 3 - cost + (cards.length >= 2 && p.hp < p.maxHp ? 30 : 0);
          break;
        case 'hucheng': case 'huimin':
          score = rel(a) - cost + Math.max(0, (3 - a.hp) * 6);
          break;
        case 'fenhui':
          if (rel(a) > 0 && (!a.shield || (!p.limitedUsed && p.myth.moon !== 2)))
            score = rel(a) + (a !== p ? 28 : 0) - cost - a.hp * 14 - (a.shield ? 45 : 0);
          break;
        case 'chaoyang':
          if (rel(a) > 0 && (a.hp < a.maxHp || !a.myth.wingOwner))
            score = rel(a) - cost + (a.maxHp - a.hp) * 24 + (isShaCard(c.name) ? 18 : 0);
          break;
        case 'guimou':
          if (keep(c) < 60 && p.hand.length > 1) score = 10 - cost;
          break;
        case 'tuxi': case 'duopo': case 'liubi': case 'xuanchao':
          if (id === 'liubi' && p.hp > 2 && !targets.some(t => t.hp === 1)) break;
          if (id === 'duopo' && p.hp <= 2 && !targets.some(t => t.hp <= 1)) break;
          if (targets.every(t => rel(t) < 0))
            score = targets.reduce((n, t) => n + threat(t) + (t.hp === 1 ? 25 : 0), 0) - cost;
          break;
        case 'tianzheng':
          if (targets.every(t => rel(t) < 0)) {
            // Three swings rotate in seat order. Avoid wasting the second
            // and third hits on a seat likely to fall to the first.
            score = 100;
            for (let i = 0; i < 3; i++) {
              const t = targets[i % targets.length];
              if (i < targets.length || t.hp > Math.floor(i / targets.length))
                score += threat(t) + (i < targets.length && t.equips.armor ? 32 : 0);
            }
          }
          break;
        case 'qijin':
          if (rel(a) < 0 && (a.equips.armor?.name !== 'renwang_shield' || p.equips.weapon?.name === 'qinggang_sword'))
            score = threat(a) + (a.chained ? 18 : 0) - cost;
          break;
        case 'suoming':
          if (rel(a) < 0 || p.turnUses.huntDue) score = 125 - cost - (isShaCard(c.name) ? 15 : 0);
          break;
        case 'quhu': case 'dieyu': {
          const rank = id === 'dieyu' ? dreamRank(c) : c.rank;
          if (rank >= (p.hp <= 1 ? 12 : 9) && rel(a) < 0)
            score = threat(a) + rank * 5 - cost - (id === 'dieyu' ? a.hand.length * 3 : 0);
          break;
        }
        case 'anxu':
          if (rel(a) < 0 && rel(b) > 0) score = threat(a) + rel(b);
          break;
        case 'zenyan': case 'zhendu':
          score = threat(a) - cost;
          break;
        case 'qingcheng':
          score = (a.faceDown ? rel(a) : threat(a)) - cost;
          break;
        case 'luanji':
          if (state.difficulty==='expert'&&!areaWorth(state,p,'wanjian'))break;
          if (!others.some(t => rel(t) > 30 && t.hp <= 1))
            score = others.reduce((s, t) => s - rel(t), 0) - cost;
          break;
        case 'fulei':
          score = (a.chained ? rel(a) : -rel(a)) - cost;
          break;
        case 'nilin':
          if (p.hp >= 3 || (p.hp === 2 && p.hand.length < 2)) score = 16;
          break;
        case 'bengshan':
          if (p.hp > 1) score = others.filter(t => getDistance(state, p.id, t.id) === 1)
            .reduce((s, t) => s + threat(t), 0) - cost;
          break;
        case 'xingpan':
          score = keep(c) - keep(d) - 5;
          break;
        case 'gaitian': {
          const sky = skyFor(c, d);
          const burn = p.hand.some(card => card.name === 'sha' || card.name === 'fire_sha' || card.name === 'huogong');
          const canStrike = p.turnUses.dealtDamage || p.stars.some(s => s !== c && s !== d && !isRedSuit(s.suit));
          if (sky === 'wind' && burn) score = 115 - cost;
          if (sky === 'storm' && canStrike && p.hp > 1 && others.filter(t => rel(t) < 0).length >= 2)
            score = 94 - cost;
          if (sky === 'mist' && !burn && p.hp <= 2 && p.stars.length > 2 && others.length > 1)
            score = 100 - cost;
          break;
        }
        case 'xingluo':
          score = (isRedSuit(c.suit) ? rel(a) : threat(a)) - cost + (a.hp === 1 ? 20 : 0);
          break;
        case 'kuilei':
          if (rel(a) < 0 && (rel(b) < 0 || (p === b && others.length === 1)))
            score = threat(a) + (p === b ? 0 : threat(b)) - cost;
          break;
        case 'yichao':
          if (rel(a) < 0 && rel(b) > 0)
            score = threat(a) + rel(b) + transferAmount(p, a, b) * 48;
          break;
        case 'lingxi':
          if (targets.every(t => rel(t) > 0))
            score = targets.reduce((n, t) => n + rel(t) + (t.chained || t.myth.emberOwner || t.judges.length ? 60 : 0), 0) - cost;
          break;
      }
      if (score > bestScore) {
        best = techniqueAction(p, id, choice);
        bestScore = score;
      }
    }
  }
  return best;
}

export function playExpansion(state: GameState, p: Player, late: boolean): GameAction | undefined {
  const cards = playableCards(p);
  const rel = (t: Player) => evaluateRelation(state, p, t);
  const use = (card: CardInstance, targetIds: string[] = [], asCardName?: CardInstance['name']): GameAction =>
    ({ type: 'USE_CARD', playerId: p.id, cardId: card.id, targetIds, asCardName });
  const strike = (t: Player) => t.equips.armor?.name === 'rattan' || t.chained || skyOwner(state, 'wind');
  for (const c of cards) {
    const legal = getLegalTargetsForCard(state, p.id, c);
    if (legal.playable && !late) {
      if (c.name === 'wugu') return use(c);
      if (c.name === 'shandian' && (p.hp >= 3 || hasHero(p, 'xiaoqiao') || p.equips.armor?.name === 'silver_lion')) return use(c);
      if (c.name === 'jiedao') {
        for (const holder of legal.validTargetIds) {
          const victim = pickBestEnemy(state, p, forcedTargets(state, holder));
          if (victim && rel(getPlayer(state, holder)) < 0) return use(c, [holder, victim.id]);
        }
      }
      if (c.name === 'tiesuo') {
        const targets = state.players.filter(t => t.alive && (t.chained ? rel(t) > 0 : rel(t) < 0));
        const links = targets.sort((a, b) => Number(b.chained) - Number(a.chained)).slice(0, 2);
        return use(c, links.length > 1 || links[0]?.chained ? links.map(t => t.id) : []);
      }
      if (c.name === 'huogong' && p.hand.length > 1) {
        const target = pickBestEnemy(state, p, legal.validTargetIds);
        if (target) return use(c, [target.id]);
      }
    }
    if (c.name === 'tao' && p.hp < p.maxHp) continue;
    for (const option of conversionsFor(p, c)) {
      if (option.skill === 'guose' || option.skill === 'longdan') continue;
      const name = option.name;
      if (isShaCard(name) || name === 'jiu' || c.name === 'tao') continue;
      if (!late && option.skill !== 'fan' && option.skill !== 'qixi' &&
          !(option.skill === 'nishui' && !isShaCard(c.name) && p.hand.length >= 3)) continue;
      const converted = getLegalTargetsForCard(state, p.id, c, name);
      if (!converted.playable) continue;

      const enemy = pickBestEnemy(state, p, converted.validTargetIds);
      if (!enemy) continue;
      if (name === 'huogong' && p.hand.length <= 1) continue;
      if (name === 'fire_sha' && !strike(enemy) && p.chained) continue;
      if (name === 'sha' && enemy.equips.armor?.name === 'rattan' && !hasHero(p, 'guanyu')) continue;
      return use(c, [enemy.id], name);
    }
  }
}
