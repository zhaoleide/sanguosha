import { isRedSuit } from './cards';
import { attack, mixedColors, showSpear } from './attacks';
import {
  adjustHostility, drawCards, emitCutin, emitLog, emitShowcase, emitVfx, getDistance, getHeroName,
  getOtherAlivePlayersInOrder, healPlayer, onLoseEquippedCard, pushToDiscard, takeCard,
  type EngineStepContext as Context,
} from './rules';
import { randomHand } from './powers';
import { cleanse, gatherTide, holdMirror } from './mythHooks';
import { chargeVerses, skyFor, skyNames, skyVerses, spearCount, transferAmount, unchain } from './mythState';
import { selectionFor } from './techniques';
import type { PlayerState as Player, TechniqueAction } from './types';
import { HEROES } from './heroes';

export function useTechnique(ctx: Context, p: Player, action: TechniqueAction) {
  const choice = selectionFor(ctx, p, action);
  if (!choice) return false;
  const { skillId: id } = action;
  const { state } = ctx;
  const { cards, targets } = choice;
  const [target, second] = targets;
  const [card, other] = cards;
  const name = getHeroName(p);
  const title = HEROES[p.heroId].skills.find(s => s.id === id)?.name;
  state.prompt = null;
  if (id !== 'serpent_spear' && id !== 'qijin') p.turnUses[id] = true;
  if (title) {
    const line = id === 'gaitian' ? skyVerses[skyFor(card, other)]
      : id === 'qijin' ? chargeVerses[spearCount(p) + 1]
      : id === 'fenhui' && target === p ? '月镜啊，记下此刻的我。'
      : id === 'duopo' && !second ? '这面镜中，便只剩你我了。'
      : undefined;
    emitCutin(ctx, p, id, true, line, targets.map(t => t.id));
    emitLog(ctx, name + '发动【' + title + '】' + (targets.length ? ' → ' + targets.map(getHeroName).join('、') : '') + '。', 'highlight');
  }
  const attackTarget = (t: Player) => adjustHostility(state, p.id, t.id, 'attack');
  const support = (t: Player) => {
    adjustHostility(state, p.id, t.id, 'help');
    emitVfx(ctx, p.id, t.id, 'gift');
  };
  const lose = (t: Player) => state.stack.push({
    type: 'RESOLVE_DAMAGE', targetId: t.id, sourceId: p === t ? null : p.id, isHpLoss: true, amount: 1, element: 'normal',
  });
  const blast = (t: Player, element: 'fire' | 'thunder') => {
    attackTarget(t);
    emitVfx(ctx, p.id, t.id, element);
    state.stack.push({ type: 'RESOLVE_DAMAGE', amount: 1, element, targetId: t.id, sourceId: p.id });
  };
  const discard = () => pushToDiscard(state, ...cards.map(c => takeCard(p, c.id)));
  switch (id) {
    case 'wooden_ox': {
      p.stored.push(takeCard(p, card.id));
      emitLog(ctx, name + '将一张手牌放入【木牛流马】。');
      if (target) {
        const ox = p.equips.treasure!;
        p.equips.treasure = null;
        target.equips.treasure = ox;
        target.stored = p.stored.splice(0);
        onLoseEquippedCard(ctx, p, ox);
        emitLog(ctx, '【木牛流马】与储牌一同移交给' + getHeroName(target) + '。', 'highlight');
        support(target);
      }
      break;
    }
    case 'serpent_spear':
      discard();
      showSpear(ctx, p, card, other);
      attack(ctx, p, card, 'sha', [target.id], { colorless: mixedColors(p, card, other) });
      break;
    case 'rende':
    case 'fenhui':
    case 'chaoyang':
      if (target === p) discard();
      else {
        target.hand.push(...cards.map(c => takeCard(p, c.id)));
        support(target);
      }
      if (id === 'rende' && cards.length >= 2) healPlayer(ctx, p, 1, '【仁德】');
      if (id === 'fenhui') holdMirror(ctx, p, target);
      if (id === 'chaoyang') {
        target.myth.wingOwner = p.id;
        emitLog(ctx, '凤羽落在' + getHeroName(target) + '肩头，下一次出杀将引来火凤。', 'heal');
        healPlayer(ctx, target, 1, '【朝阳】');
        drawCards(ctx, p, 1);
      }
      break;
    case 'hucheng':
      discard();
      support(target);
      target.shield = 1;
      if (!isRedSuit(card.suit)) drawCards(ctx, p, 1);
      break;
    case 'guimou':
      drawCards(ctx, p, 1);
      state.drawPile.unshift(takeCard(p, card.id));
      break;
    case 'duopo': {
      const pair = [target.id, (second ?? p).id];
      state.stack.push({ type: 'BLOOD_PACT', sourceId: p.id, pair, refused: [], cursor: 0 });
      targets.forEach(attackTarget);
      lose(p);
      break;
    }
    case 'tuxi':
      discard();
      for (const t of targets) {
        randomHand(ctx, t, p);
        attackTarget(t);
      }
      break;
    case 'quhu':
    case 'dieyu':
      attackTarget(target);
      state.stack.push({ type: 'COMPARE', sourceId: p.id, targetId: target.id, offeredId: card.id, skillId: id });
      break;
    case 'huimin':
      discard();
      support(target);
      healPlayer(ctx, target, 1, '【惠民】');
      drawCards(ctx, p, 1);
      break;
    case 'anxu':
      randomHand(ctx, target, second);
      attackTarget(target);
      support(second);
      drawCards(ctx, p, 1);
      break;
    case 'zenyan':
      discard();
      attackTarget(target);
      target.silenced = true;
      emitVfx(ctx, p.id, target.id, 'trick');
      break;
    case 'luanji': {
      discard();
      const victims = getOtherAlivePlayersInOrder(state, p.id);
      emitShowcase(ctx, p, card, '乱击', 'wanjian');
      for (const t of victims) emitVfx(ctx, p.id, t.id, 'arrows');
      state.stack.push({ type: 'RESOLVE_AOE', trickName: 'wanjian', trickCard: card,
        sourceId: p.id, targets: victims.map(t => t.id), cursor: 0 });
      break;
    }
    case 'fulei':
      discard();
      if (target.chained) unchain(target);
      else target.chained = true;
      emitVfx(ctx, p.id, target.id, 'thunder');
      drawCards(ctx, p, 1);
      break;
    case 'zhendu':
      discard();
      attackTarget(target);
      state.stack.push({ type: 'BONUS_DRAW', targetId: target.id, amount: 1 });
      lose(target);
      break;
    case 'qingcheng':
      discard();
      if (!target.faceDown) attackTarget(target);
      else support(target);
      target.faceDown = !target.faceDown;
      if (!target.faceDown) delete target.myth.sleepOwner;
      emitVfx(ctx, p.id, target.id, 'petals');
      break;
    case 'qijin':
    case 'suoming':
      discard();
      attack(ctx, p, card, id === 'qijin' ? 'thunder_sha' : 'sha', [target.id], { free: true });
      break;
    case 'nilin':
      lose(p);
      drawCards(ctx, p, 2);
      p.extraShaAllowance++;
      break;
    case 'liubi':
      p.rage -= 3;
      for (const t of [...targets].reverse()) blast(t, 'thunder');
      break;
    case 'tianzheng':
      p.rage = 0;
      p.myth.halberdSpent = true;
      targets.forEach(attackTarget);
      for (let i = 2; i >= 0; i--) {
        state.stack.push({ type: 'SKY_STRIKE', sourceId: p.id, targetId: targets[i % targets.length].id, strike: i + 1 });
      }
      break;
    case 'bengshan':
      discard();
      lose(p);
      for (const t of getOtherAlivePlayersInOrder(state, p.id).reverse()) {
        if (getDistance(state, p.id, t.id) === 1) {
          t.myth.emberOwner = p.id;
          blast(t, 'fire');
        }
      }
      break;
    case 'gaitian': {
      const sky = p.myth.sky = skyFor(card, other);
      for (const star of cards) {
        pushToDiscard(state, p.stars.splice(p.stars.indexOf(star), 1)[0]);
        emitShowcase(ctx, p, star, skyNames[sky], star.name, 'deck');
      }
      const rules = { wind: '普杀化火，直击火伤增加1点', storm: '结束时未造成伤害者遭雷击',
        mist: '每人抵消一次非雷伤害' };
      emitLog(ctx, '七星易位，天象转为【' + skyNames[sky] + '】，' + rules[sky] + '，至神诸葛亮下回合开始。', 'highlight');
      for (const t of state.players) {
        if (!t.alive) continue;
        if (sky === 'mist') t.myth.mist = true;
        emitVfx(ctx, p.id, t.id, 'constellation');
      }
      break;
    }
    case 'xingpan':
      p.stars[p.stars.indexOf(card)] = takeCard(p, other.id);
      p.hand.push(card);
      break;
    case 'xingluo':
      pushToDiscard(state, p.stars.splice(p.stars.indexOf(card), 1)[0]);
      emitShowcase(ctx, p, card, '星落', card.name, 'deck');
      if (isRedSuit(card.suit)) {
        support(target);
        healPlayer(ctx, target, 1, '【星落】');
      } else blast(target, 'thunder');
      break;
    case 'kuilei':
      discard();
      target.myth.puppetOwner = p.id;
      emitVfx(ctx, p.id, target.id, 'strings');
      attackTarget(target);
      state.stack.push({ type: 'FORCE_SHA', sourceId: p.id, targetId: target.id, victimId: second.id, effect: 'kuilei' });
      break;
    case 'lingxi':
      discard();
      for (const t of targets) {
        gatherTide(ctx, p, cleanse(ctx, t));
        support(t);
        drawCards(ctx, t, 1);
      }
      break;
    case 'yichao': {
      const amount = transferAmount(p, target, second);
      p.myth.tide = (p.myth.tide ?? 0) - amount;
      attackTarget(target);
      support(second);
      emitVfx(ctx, target.id, second.id, 'tide');
      emitLog(ctx, '洛水倒流，' + amount + '点体力从' + getHeroName(target) + '流向' + getHeroName(second) + '。', 'heal');
      healPlayer(ctx, second, amount, '【移潮】');
      state.stack.push({ type: 'RESOLVE_DAMAGE', sourceId: p === target ? null : p.id, targetId: target.id,
        amount, element: 'normal', isHpLoss: true });
      break;
    }
    case 'xuanchao':
      discard();
      for (const t of targets) {
        attackTarget(t);
        t.chained = true;
        t.myth.abyssOwner = p.id;
        emitVfx(ctx, p.id, t.id, 'abyss');
      }
      break;
  }
  return true;
}
