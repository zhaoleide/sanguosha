import { bossBook, type Raid } from './bosses';
import { HEROES } from './heroes';
import { raidFor } from './scenario';
import {
  drawCards,
  emitDefense,
  emitLog,
  emitVfx,
  getHeroName,
  getOtherAlivePlayersInOrder,
  getPlayer,
  healPlayer,
  nextEventId,
  type EngineStepContext as Context,
} from './rules';
import type { DamageElement, PlayerState as Player } from './types';

function mark(raid: Raid, p: Player) {
  switch (bossBook[raid.boss].aim) {
    case 'weak':
      return -p.hp;
    case 'armed':
      return Object.values(p.equips).filter(Boolean).length;
    case 'rich':
      return p.hand.length;
    default:
      return p.hp;
  }
}

// Announce after any damage, dying and counterattack frames have resolved.
// Never replace a fallen target with one who received no warning.
export function foretell(ctx: Context, delayed = false) {
  const s = ctx.state,
    raid = raidFor(s);
  if (!raid) return;
  const boss = s.players[raid.seat];
  if (!boss.alive) return;
  const power = bossBook[raid.boss];
  const party = getOtherAlivePlayersInOrder(s, boss.id).filter((p) => p.role !== boss.role);
  const chosen = party
    .sort((a, b) => mark(raid, b) - mark(raid, a))
    .slice(0, power.aim === 'all' ? party.length : power.aim === 'pair' ? 2 : 1);
  raid.due = s.round + (delayed ? 2 : 1);
  raid.broken = 0;
  raid.needed = raid.stage === 1 ? 2 : 3;
  raid.targets = chosen.map((p) => p.id);
  emitLog(
    ctx,
    '首领蓄势【' +
      power.name +
      '】锁定' +
      chosen.map(getHeroName).join('、') +
      '，在第 ' +
      raid.due +
      ' 轮准备阶段前打掉 ' +
      raid.needed +
      ' 点体力可打断。',
    'danger'
  );
}

export function besieged(ctx: Context, target: Player, amount: number, source: Player | null) {
  const raid = raidFor(ctx.state);
  if (!raid || target.seat !== raid.seat) return;
  if (source && source.role !== target.role && raid.broken < raid.needed) {
    raid.broken = Math.min(raid.needed, raid.broken + amount);
    if (raid.broken >= raid.needed) {
      emitDefense(ctx, target.id, 'guard');
      emitLog(ctx, '破势！【' + bossBook[raid.boss].name + '】已被打断。', 'highlight');
    }
  }
  if (raid.stage === 1 && target.hp <= Math.floor(target.maxHp / 2) && target.hp > 0) {
    raid.stage = 2;
    target.shield++;
    drawCards(ctx, target, 2);
    emitLog(
      ctx,
      '狂澜 · ' + getHeroName(target) + '进入第二阶段，获得 1 层盾并摸两张牌。下次蓄势起需 3 点伤害打断。',
      'danger'
    );
  }
}

export function resolveBoss(ctx: Context, p: Player, skip = false) {
  const s = ctx.state,
    raid = raidFor(s);
  if (!raid || p.seat !== raid.seat) return;
  if (!skip && raid.stage === 2) p.extraShaAllowance++;
  if (raid.due > s.round) return;
  if (skip) {
    emitLog(ctx, '首领跳过回合，本次蓄势散去。');
    foretell(ctx);
    return;
  }

  const power = bossBook[raid.boss];
  const victims = raid.targets
    .map((id) => getPlayer(s, id))
    .filter((t) => t.alive && (raid.boss !== 'mo_xiaoqiao' || (!t.myth.rested && !t.faceDown)));
  const delayed =
    (raid.boss === 'mo_xiaoqiao' || raid.boss === 'mo_diaochan') &&
    raid.broken < raid.needed &&
    victims.length > 0;
  s.stack.push({ type: 'BOSS_FORETELL', delayed });
  if (raid.broken >= raid.needed || !victims.length) {
    emitLog(ctx, '【' + power.name + '】未能施展。', 'highlight');
    return;
  }
  const [first] = victims;
  const skill = HEROES[p.heroId].skills.find((skill) => skill.id === power.skill)!;
  ctx.events.push({
    id: nextEventId(ctx),
    type: 'SKILL_CUTIN',
    actorId: p.id,
    heroId: p.heroId,
    skillId: power.skill,
    skillName: power.name,
    quote: skill.quote,
    major: true,
    targetIds: victims.map((t) => t.id),
  });
  emitLog(ctx, '首领发动【' + power.name + '】！' + victims.map(getHeroName).join('、') + '迎战。', 'danger');
  for (const t of victims) emitVfx(ctx, p.id, t.id, power.style, true);
  const hit = (
    victim: Player,
    amount = 1,
    element: DamageElement = 'normal',
    isHpLoss = false,
    ignoreArmor = false
  ) => {
    s.stack.push({
      type: 'RESOLVE_DAMAGE',
      sourceId: p.id,
      targetId: victim.id,
      amount,
      element,
      isHpLoss,
      ignoreArmor,
    });
  };
  switch (raid.boss) {
    case 'shen_diaochan':
      p.shield++;
      hit(first, 1, 'normal', true);
      break;
    case 'mo_diaochan':
      for (const t of victims.reverse()) hit(t);
      break;
    case 'shen_zhaoyun':
      for (const t of victims.reverse()) hit(t, 1, 'thunder');
      break;
    case 'mo_zhaoyun':
      hit(first, raid.stage === 2 ? 2 : 1);
      break;
    case 'shen_lubu':
      hit(first, 2, 'normal', false, true);
      break;
    case 'mo_lubu':
      for (const t of victims.reverse()) hit(t, 1, 'fire');
      break;
    case 'shen_zhugeliang':
      hit(first, 2, 'thunder');
      break;
    case 'mo_zhugeliang':
      if (first.hand.length) {
        p.hand.push(...first.hand.splice(Math.floor(ctx.rng() * first.hand.length), 1));
        emitLog(ctx, getHeroName(first) + '被牵走一张手牌。');
      }
      hit(first);
      break;
    case 'shen_zhenji':
      healPlayer(ctx, p, 1, '沧溟');
      hit(first, 1, 'normal', true);
      break;
    case 'mo_zhenji':
      for (const t of victims) t.chained = true;
      hit(first, 1, 'thunder');
      break;
    case 'shen_xiaoqiao':
      drawCards(ctx, p, 2);
      hit(first, 1, 'fire');
      break;
    case 'mo_xiaoqiao':
      first.faceDown = true;
      first.myth.sleepOwner = p.id;
      break;
  }
}
