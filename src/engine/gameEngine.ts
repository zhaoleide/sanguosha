import {
  buildDeck, CARD_META, isBlackSuit, isRedSuit, isShaCard,
  SUIT_LABEL,
} from './cards';
import {
  FACTION_META, HEROES,
} from './heroes';
import {
  CardInstance, EquipSlot, DeckEdition,
  SeatCount, Difficulty, GameAction, GameEvent, GameState, HeroId,
  PlayerState, ResolutionFrame, RoleId,
} from './types';
import {
  EngineStepContext, nextEventId, emitLog, emitShowcase, emitDefense,
  emitCutin, emitVfx, hasHero, effectiveSuit,
  effectiveDelayedName, pushToDiscard, cardLabel, getPlayer, getHeroName,
  getAlivePlayersInOrder, getOtherAlivePlayersInOrder, isInAttackRange, hasAnyRegionCard, hasKongchengImmunity,
  getHandLimit, getLegalTargetsForCard, canRespondWithCard, drawOneFromDeck, drawCards,
  drawAfterTianxiang, flipJudgeCard, healPlayer, onLoseEquippedCard, removeEquipSlot,
  checkShangshiAll, adjustHostility, maybeTriggerLongdanChongzhen, maybeTriggerJizhi, handlePlayerDeath,
  pushTrickWithWuxie, buildTargetZoneOptions, playableCards, conversionsFor, takeCard,
  maxTargets, forcedTargets,
} from './rules';
import { resolveLandlord, grantRelief } from './landlord';
import { blessing } from './journey';
import { expeditionDamage, march, provisionArmy, startingCards } from './relics';
import { foretell, besieged, resolveBoss } from './siege';
import { opening,seating,seatLife,raidFor,type ScenarioSetup } from './scenario';
import { blockedBy } from './combatGuide';
import { prepareMyths, rewindMoon, interceptStrings, shareWound } from './mythHooks';
import { resolveMyth } from './mythFrames';
import { initialPowers, beginTurn, bonusDraw, finishTurn, onConvert, onDodge,
  onPlay, modifyDamage, spreadDamage, rescueSelf, onLoss } from './powers';
import { asAttack, attack, axeCost, confirmAttack, hitOf, offerIce, showSpear, spearCards } from './attacks';
import { lightning, resolveCampaign, useCampaignTrick, refuseAttack } from './campaign';
import { choose } from './choices';
import { useTechnique } from './useTechnique';
export * from './rules';

export interface NewGameConfig {
  humanHeroId: HeroId;
  seatCount?: SeatCount;
  difficulty?: Difficulty;
  scenario?: ScenarioSetup;
  edition?: DeckEdition;
  preferredRole?: RoleId | 'random';
  rng?: () => number;
}

export function createGame(config: NewGameConfig): {
  state: GameState;
  events: GameEvent[];
} {
  const rng = config.rng ?? Math.random;
  const {seats:plan,scenario}=seating(config,rng);
  const seats=plan.length;
  const edition=config.edition??(scenario||seats===8?'expanded':'classic');
  const players: PlayerState[] = [];
  for(let seat=0;seat<seats;seat++){
    const isHuman=seat===0;
    const {role,heroId}=plan[seat];
    const maxHp=seatLife(scenario,seat,heroId,role);

    players.push({
      id: `p_${seat}`,
      seat,
      isHuman,
      role,
      roleRevealed: !!scenario || role === 'monarch',
      guessedRole: 'unknown',
      heroId,
      hp: maxHp,
      maxHp,
      alive: true,
      skillsLost: false,
      hand: [],
      equips: {
        weapon: null,
        armor: null,
        plusHorse: null,
        minusHorse: null,
        treasure: null,
      },
      judges: [],
      stored: [], stars: [], turnUses: {}, myth: {},
      chained: false, faceDown: false, silenced: false, awakened: false,
      limitedUsed: false, shield: 0, rage: 0,
      shaUsedCount: 0,
      extraShaAllowance: 0,
      unlimitedRangeThisTurn: false,
      guowuTriggeredThisTurn: false,
      jiuActive: false,
      jiuUsedThisTurn: false,
      jieyinUsed: false,
      fanjianUsed: false,
      lijianUsed: false,
      zhihengUsed: false,
      qingnangUsed: false,
      xuejiUsed: false,
      longdanDrawsThisTurn: 0,
      skipDrawPhase: false,
      skipPlayPhase: false,
      monarchHostility: role === 'monarch' ? -100 : 0,
    });
  }

  const monarchIdx = players.findIndex((p) => p.role === 'monarch');
  const deck = buildDeck(rng, edition);

  const state: GameState = {
    scenario,
    difficulty: config.difficulty ?? 'standard',
    edition,
    round: 1,
    turnIndex: monarchIdx,
    phase: 'prepare',
    players,
    drawPile: deck,
    discardPile: [],
    stack: [
      {
        type: 'TURN_FLOW',
        playerId: players[monarchIdx].id,
        phase: 'prepare',
      },
    ],
    prompt: null,
    logs: [],
    recentShowcase: [],
    winner: null,
    eventSeq: 0,
  };

  const ctx: EngineStepContext = { state, events: [], rng };
  provisionArmy(ctx);
  for (const p of state.players) {
    drawCards(ctx,p,startingCards(ctx,p));
  }
  for (const p of state.players) initialPowers(ctx, p);
  const monarch = state.players[monarchIdx];
  emitLog(
    ctx,
    scenario ? opening(state) : `牌局开启！主公为 ${getHeroName(monarch)}（${FACTION_META[HEROES[monarch.heroId].faction].label}），其余${seats - 1}席暗置身份，各摸四张起始手牌。`,
    'highlight'
  );

  if (raidFor(state)) foretell(ctx);
  advanceEngine(ctx);
  return { state: ctx.state, events: ctx.events };
}

// Both Sha and the arrow volley ask Wei allies one at a time. The responder
// decides whether to spend a card, including cards converted via Qingguo.
function askHujia(state: GameState, frame: Extract<ResolutionFrame, { type: 'RESOLVE_SHA' | 'RESOLVE_AOE_STEP' }>): boolean {
  while (frame.hujiaCandidates.length) {
    const helper = getPlayer(state, frame.hujiaCandidates[0]);
    if (!helper.alive) {
      frame.hujiaCandidates.shift();
      continue;
    }
    state.prompt = {
      type: 'ASK_RESPONSE_CARD', playerId: helper.id, needed: 'shan',
      sourceId: frame.sourceId, targetId: frame.targetId,
      promptText: `${getHeroName(getPlayer(state, frame.targetId))} 发动【护驾】，是否代为打出一张【闪】？`,
    };
    return true;
  }
  return false;
}

function advanceEngine(ctx: EngineStepContext): void {
  let safety = 0;
  while (!ctx.state.prompt && !ctx.state.winner && ctx.state.stack.length > 0) {
    safety += 1;
    if (safety > 800) {
      throw new Error('Engine resolution stack exceeded safety threshold');
    }

    checkShangshiAll(ctx);

    const top = ctx.state.stack[ctx.state.stack.length - 1];
    if (!top) break;

    switch (top.type) {
      case 'BOSS_FORETELL':
        ctx.state.stack.pop();
        foretell(ctx,top.delayed);
        break;
      case 'LAND_RELIEF':
      case 'LAND_PURGE':
        resolveLandlord(ctx,top);
        break;
      case 'BLOOD_PACT':
      case 'LINK_MIRRORS':
      case 'SKY_STRIKE':
      case 'MYTH_OFFER':
      case 'DRAGON_RETURN':
      case 'PHOENIX':
        resolveMyth(ctx, top);
        break;

      case 'FEAST':
      case 'TRICK_PART':
      case 'FORCE_SHA':
      case 'COMPARE':
      case 'BURN':
      case 'AXE':
      case 'AFTER_HIT':
      case 'BONUS_DRAW':
        resolveCampaign(ctx, top);
        break;

      case 'TURN_FLOW': {
        const player = getPlayer(ctx.state, top.playerId);
        if (!player.alive) {
          ctx.state.stack.pop();
          pushNextAliveTurn(ctx);
          break;
        }
        ctx.state.phase = top.phase;

        if (top.phase === 'prepare') {
          resetPlayFlags(player);

          emitLog(
            ctx,
            `第 ${ctx.state.round} 轮 · ${getHeroName(player)} 的回合`,
            'normal'
          );

          top.phase = 'judge';

          if (!beginTurn(ctx, player)) {
            resolveBoss(ctx,player,true);
            ctx.state.stack.pop();
            if (ctx.state.dreamSeat !== undefined) {
              const dreamer = ctx.state.players[ctx.state.turnIndex];
              resetPlayFlags(dreamer);
              ctx.state.stack.push({ type: 'TURN_FLOW', playerId: dreamer.id, phase: 'play' });
            } else pushNextAliveTurn(ctx);
            break;
          }
          march(ctx,player);
          resolveBoss(ctx,player);
          prepareMyths(ctx, player);

          // Zhen Ji Luoshen
          if (hasHero(player, 'zhenji')) {
            emitCutin(ctx, player, 'luoshen', true);
            const gained: CardInstance[] = [];
            for (let step = 0; step < 20; step++) {
              const card = drawOneFromDeck(ctx);
              if (!card) break;
              const efSuit = effectiveSuit(player, card);
              if (isBlackSuit(efSuit)) {
                player.hand.push(card);
                gained.push(card);
                emitShowcase(ctx, player, card, '洛神得黑牌', card.name, 'deck');
              } else {
                emitShowcase(ctx, player, card, '洛神遇红止', card.name, 'deck');
                pushToDiscard(ctx.state, card);
                break;
              }
            }
            emitLog(
              ctx,
              gained.length > 0
                ? `${getHeroName(player)} 发动【洛神】，连获 ${gained.length} 张黑牌（${gained.map(cardLabel).join('、')}）！`
                : `${getHeroName(player)} 发动【洛神】，首判遇红未获牌。`,
              gained.length > 0 ? 'highlight' : 'normal'
            );
          }

          // Zhuge Liang Guanxing
          if (hasHero(player, 'zhugeliang')) {
            const aliveCount = ctx.state.players.filter((p) => p.alive).length;
            const peekCount = Math.min(5, aliveCount);
            const peekCards: CardInstance[] = [];
            for (let i = 0; i < peekCount; i++) {
              const c = drawOneFromDeck(ctx);
              if (c) peekCards.push(c);
            }
            if (peekCards.length > 0) {
              emitCutin(ctx, player, 'guanxing', true);
              ctx.state.stack.push({
                type: 'GUANXING_PROMPT',
                playerId: player.id,
                cards: peekCards,
              });
            }
          }
          if(ctx.state.scenario?.kind==='landlord' && player.role==='monarch'){
            player.extraShaAllowance++;
            if(player.hand.length>=2 && player.judges.length)
              ctx.state.stack.push({type:'LAND_PURGE',playerId:player.id});
          }
          break;
        }

        if (top.phase === 'judge') {
          if (player.judges.length > 0) {
            const trick = player.judges.pop()!;
            const effName = effectiveDelayedName(trick);
            pushTrickWithWuxie(
              ctx.state,
              trick,
              effName,
              player.id,
              player.id,
              {
                type: 'RESOLVE_DELAYED_JUDGE',
                playerId: player.id,
                trickCard: trick,
              }
            );
            break;
          }
          top.phase = 'draw';
          break;
        }

        if (top.phase === 'draw') {
          if (player.skipDrawPhase) {
            emitLog(ctx, `${getHeroName(player)} 跳过了摸牌阶段。`, 'normal');
            top.phase = 'play';
            break;
          }
          let drawCount = 2 + bonusDraw(ctx, player);
          if(ctx.state.scenario?.kind==='journey' && player.seat===0 &&
              ctx.state.players.filter(p=>p.alive).length>=3) {
            drawCount++;
            emitLog(ctx,'远征 · 援粮，以少战多额外摸一张牌。','highlight');
          }
          const insight=blessing(ctx.state,player,'insight');
          if(insight){
            drawCount+=insight;
            emitLog(ctx,'远征 · 明策，额外摸 '+insight+' 张牌。','highlight');
          }
          if(raidFor(ctx.state)?.seat===player.seat){
            drawCount++;
            emitLog(ctx,'首领统军，额外摸一张牌。','highlight');
          }
          if(ctx.state.scenario?.kind==='landlord' && player.role==='monarch'){
            drawCount++;
            emitLog(ctx,'地主【跋扈】多摸一张牌，本回合可多出一张杀。','highlight');
          }
          if (hasHero(player, 'zhouyu')) {
            drawCount += 1;
            emitCutin(ctx, player, 'yingzi', false);
            emitLog(
              ctx,
              `${getHeroName(player)} 发动【英姿】，额外摸一张牌。`,
              'highlight'
            );
          } else if (hasHero(player, 'lvlingqi') && player.hp < player.maxHp) {
            drawCount += 1;
            emitCutin(ctx, player, 'shenwei', false);
            emitLog(
              ctx,
              `${getHeroName(player)} 触发【神威】，额外摸一张牌且本回合手牌上限+2。`,
              'highlight'
            );
          } else if (drawCount === 2) {
            emitLog(ctx, `${getHeroName(player)} 摸了两张牌。`, 'normal');
          }
          drawCards(ctx, player, drawCount);
          top.phase = 'play';
          break;
        }

        if (top.phase === 'play') {
          if (player.skipPlayPhase) {
            emitLog(ctx, `${getHeroName(player)} 跳过了出牌阶段。`, 'normal');
            top.phase = 'discard';
            break;
          }

          // Lv Lingqi Guowu at start of Play Phase
          if (hasHero(player, 'lvlingqi') && !player.guowuTriggeredThisTurn) {
            player.guowuTriggeredThisTurn = true;
            const suits = new Set(
              player.hand.map((c) => effectiveSuit(player, c))
            );
            const cnt = suits.size;
            if (cnt >= 2) {
              const bonuses: string[] = ['摸1张牌'];
              drawCards(ctx, player, 1);
              if (cnt >= 3) {
                player.unlimitedRangeThisTurn = true;
                bonuses.push('攻击无视距离');
              }
              if (cnt >= 4) {
                player.extraShaAllowance += 1;
                bonuses.push('可多出1张【杀】');
              }
              emitCutin(ctx, player, 'guowu', cnt >= 3);
              emitLog(
                ctx,
                `${getHeroName(player)} 手握 ${cnt} 种花色发动【帼武】：${bonuses.join('、')}！`,
                'highlight'
              );
            }
          }

          ctx.state.prompt = {
            type: 'PLAY_PHASE',
            playerId: player.id,
          };
          break;
        }

        if (top.phase === 'discard') {
          player.jiuActive = false;
          if (ctx.state.dreamSeat !== undefined) {
            ctx.state.stack.pop();
            pushNextAliveTurn(ctx);
            break;
          }
          const limit = getHandLimit(player, ctx.state);
          const excess = player.hand.length - limit;
          if (excess > 0) {
            ctx.state.prompt = {
              type: 'DISCARD_CARDS',
              playerId: player.id,
              count: excess,
              promptText: `弃牌阶段：请弃置 ${excess} 张手牌（当前手牌上限 ${limit}）`,
            };
            break;
          }
          top.phase = 'finish';
          break;
        }

        if (top.phase === 'finish') {
          if (!player.turnUses.finished) {
            player.turnUses.finished = true;
            finishTurn(ctx, player);
            if (ctx.state.stack.at(-1) !== top) break;
          }
          if (player.alive && hasHero(player, 'diaochan')) {
            const count = player.hand.length === 0 ? 2 : 1;
            drawCards(ctx, player, count);
            emitCutin(ctx, player, 'biyue', false);
            emitLog(
              ctx,
              `${getHeroName(player)} 发动【闭月】，摸 ${count} 张牌。`,
              'highlight'
            );
          }
          if (
            player.alive &&
            hasHero(player, 'wangyi') &&
            player.hp < player.maxHp
          ) {
            const lost = player.maxHp - player.hp;
            drawCards(ctx, player, lost);
            emitCutin(ctx, player, 'miji', true);
            emitLog(
              ctx,
              `${getHeroName(player)} 发动【秘计】，摸 ${lost} 张牌！`,
              'highlight'
            );
          }
          ctx.state.stack.pop();
          pushNextAliveTurn(ctx);
          break;
        }
        break;
      }

      case 'GUANXING_PROMPT': {
        ctx.state.prompt = {
          type: 'GUANXING_ARRANGE',
          playerId: top.playerId,
          cards: top.cards,
          promptText: '【观星】请调配置于牌堆顶（先摸/先判定）与牌堆底的牌序',
        };
        break;
      }

      case 'ASK_WUXIE': {
        while (top.cursor < top.askOrder.length) {
          const candidate = getPlayer(ctx.state, top.askOrder[top.cursor]);
          if (
            candidate.alive &&
            playableCards(candidate).some((c) => c.name === 'wuxie')
          ) {
            break;
          }
          top.cursor += 1;
        }

        if (top.cursor >= top.askOrder.length) {
          ctx.state.stack.pop();
          if (top.currentlyNegated) {
            const target = getPlayer(ctx.state, top.targetId);
            emitDefense(ctx, target.id, 'counter');
            if (top.onResolvedFrame.type === 'RESOLVE_DELAYED_JUDGE') {
              if (top.trickName === 'shandian') lightning(ctx, target, top.onResolvedFrame.trickCard, true);
              else pushToDiscard(ctx.state, top.onResolvedFrame.trickCard);
            }
            emitLog(
              ctx,
              `【${CARD_META[top.trickName].title}】对 ${getHeroName(target)} 的效果被【无懈可击】抵消！`,
              'highlight'
            );
          } else {
            ctx.state.stack.push(top.onResolvedFrame);
          }
          break;
        }

        const responderId = top.askOrder[top.cursor];
        const target = getPlayer(ctx.state, top.targetId);
        const stateDesc = top.currentlyNegated
          ? '已被抵消（可反无懈恢复生效）'
          : '即将生效';
        ctx.state.prompt = {
          type: 'ASK_RESPONSE_CARD',
          playerId: responderId,
          needed: 'wuxie',
          sourceId: top.sourceId,
          targetId: top.targetId,
          promptText: `【${CARD_META[top.trickName].title}】对 ${getHeroName(target)} ${stateDesc}，是否打出【无懈可击】？`,
        };
        break;
      }

      case 'RESOLVE_DELAYED_JUDGE': {
        ctx.state.stack.pop();
        const player = getPlayer(ctx.state, top.playerId);
        const effName = effectiveDelayedName(top.trickCard);
        if (effName === 'shandian') {
          lightning(ctx, player, top.trickCard);
          break;
        }
        pushToDiscard(ctx.state, top.trickCard);
        if (!player.alive) break;

        if (effName === 'lebusishu') {
          const { passed } = flipJudgeCard(
            ctx,
            player,
            '乐不思蜀',
            (_c, efSuit) => efSuit !== 'heart'
          );
          if (passed) {
            player.skipPlayPhase = true;
            emitLog(
              ctx,
              `判定非红桃，${getHeroName(player)} 中了【乐不思蜀】，本回合跳过出牌阶段！`,
              'danger'
            );
          } else {
            emitLog(
              ctx,
              `天佑红桃！${getHeroName(player)} 的【乐不思蜀】失效。`,
              'heal'
            );
          }
        } else if (effName === 'bingliang') {
          const { passed } = flipJudgeCard(
            ctx,
            player,
            '兵粮寸断',
            (_c, efSuit) => efSuit !== 'club'
          );
          if (passed) {
            player.skipDrawPhase = true;
            emitLog(
              ctx,
              `判定非梅花，${getHeroName(player)} 中了【兵粮寸断】，本回合跳过摸牌阶段！`,
              'danger'
            );
          } else {
            emitLog(
              ctx,
              `喜逢梅花！${getHeroName(player)} 的【兵粮寸断】失效。`,
              'heal'
            );
          }
        }
        break;
      }

      case 'RESOLVE_SINGLE_TRICK': {
        ctx.state.stack.pop();
        const source = getPlayer(ctx.state, top.sourceId);
        const target = getPlayer(ctx.state, top.targetId);
        if (!target.alive) break;

        if (top.trickName === 'wuzhong') {
          drawCards(ctx, target, 2);
          emitLog(
            ctx,
            `${getHeroName(target)} 通过【无中生有】摸了两张牌。`,
            'highlight'
          );
        } else if (top.trickName === 'guohe') {
          if (hasAnyRegionCard(target)) {
            ctx.state.stack.push({
              type: 'ZONE_PICK',
              actorId: source.id,
              targetId: target.id,
              mode: 'discard',
              reasonTitle: '过河拆桥', fromTrick: true,
            });
          }
        } else if (top.trickName === 'shunshou') {
          if (hasAnyRegionCard(target)) {
            ctx.state.stack.push({
              type: 'ZONE_PICK',
              actorId: source.id,
              targetId: target.id,
              mode: 'steal',
              reasonTitle: '顺手牵羊', fromTrick: true,
            });
          }
        } else if (top.trickName === 'juedou') {
          const shasNeeded = hasHero(source, 'lubu') ? 2 : 1;
          if (hasHero(source, 'lubu')) {
            emitCutin(ctx, source, 'wushuang', true);
          }
          ctx.state.stack.push({
            type: 'RESOLVE_JUEDOU_STEP',
            sourceId: source.id,
            targetId: target.id,
            responderId: target.id,
            otherId: source.id,
            shasNeeded,
            shasProvided: 0,
            trickCard: top.trickCard,
          });
        }
        break;
      }

      case 'ZONE_PICK': {
        const actor = getPlayer(ctx.state, top.actorId);
        const target = getPlayer(ctx.state, top.targetId);
        if (!actor.alive || !target.alive) {
          ctx.state.stack.pop();
          break;
        }
        const options = buildTargetZoneOptions(
          target,
          top.mode === 'discard_horse'
        ).filter(o => top.mode !== 'ice' || o.zone !== 'judge');
        if (options.length === 0) {
          ctx.state.stack.pop();
          break;
        }
        const actionVerb = top.mode === 'steal' ? '获取' : '弃置';
        ctx.state.prompt = {
          type: 'PICK_TARGET_CARD',
          playerId: actor.id,
          targetId: target.id,
          options,
          promptText: `【${top.reasonTitle}】请选择要${actionVerb} ${getHeroName(target)} 的一张牌`,
        };
        break;
      }

      case 'RESOLVE_JUEDOU_STEP': {
        const responder = getPlayer(ctx.state, top.responderId);
        const other = getPlayer(ctx.state, top.otherId);
        if (!responder.alive || !other.alive) {
          ctx.state.stack.pop();
          break;
        }
        if (top.shasProvided >= top.shasNeeded) {
          const nextNeeded = hasHero(responder, 'lubu') ? 2 : 1;
          if (hasHero(responder, 'lubu')) {
            emitCutin(ctx, responder, 'wushuang', false);
          }
          top.responderId = other.id;
          top.otherId = responder.id;
          top.shasNeeded = nextNeeded;
          top.shasProvided = 0;
          break;
        }
        const remain = top.shasNeeded - top.shasProvided;
        ctx.state.prompt = {
          type: 'ASK_RESPONSE_CARD',
          playerId: responder.id,
          needed: 'sha',
          sourceId: other.id,
          targetId: responder.id,
          promptText: `【决斗】与 ${getHeroName(other)} 交锋中，请打出一张【杀】（还需 ${remain} 张），否则受 1 点伤害`,
        };
        break;
      }

      case 'RESOLVE_AOE': {
        if (top.cursor >= top.targets.length) {
          ctx.state.stack.pop();
          // Zhurong Juxiang captures Nanman card after resolution!
          if (top.trickName === 'nanman') {
            const zhurong = ctx.state.players.find(
              (p) =>
                p.alive &&
                hasHero(p, 'zhurong') &&
                p.id !== top.sourceId
            );
            if (zhurong) {
              const dIdx = ctx.state.discardPile.findIndex(
                (c) => c.id === top.trickCard.id
              );
              if (dIdx !== -1) {
                const [captured] = ctx.state.discardPile.splice(dIdx, 1);
                zhurong.hand.push(captured);
                emitCutin(ctx, zhurong, 'juxiang', true);
                emitLog(
                  ctx,
                  `${getHeroName(zhurong)} 发动【巨象】，将 ${cardLabel(captured)} 收归己用！`,
                  'highlight'
                );
              }
            }
          }
          break;
        }
        const targetId = top.targets[top.cursor];
        top.cursor += 1;
        const target = getPlayer(ctx.state, targetId);
        if (!target.alive) break;
        if (top.trickName !== 'taoyuan' && target.equips.armor?.name === 'rattan') {
          emitDefense(ctx, target.id, 'guard');
          emitLog(ctx, getHeroName(target) + '的【藤甲】抵挡了【' + CARD_META[top.trickName].title + '】。');
          break;
        }
        if (top.trickName === 'taoyuan' && target.hp >= target.maxHp) {
          break;
        }
        if (top.trickName === 'nanman' && hasHero(target, 'zhurong')) {
          emitCutin(ctx, target, 'juxiang', false);
          emitLog(
            ctx,
            `${getHeroName(target)} 触发【巨象】，免受【南蛮入侵】波及！`,
            'highlight'
          );
          break;
        }
        pushTrickWithWuxie(
          ctx.state,
          top.trickCard,
          top.trickName,
          top.sourceId,
          targetId,
          {
            type: 'RESOLVE_AOE_STEP',
            triedEightTrigrams: false,
            triedHujia: false,
            hujiaCandidates: [],
            trickCard: top.trickCard,
            trickName: top.trickName,
            sourceId: top.sourceId,
            targetId,
          }
        );
        break;
      }

      case 'RESOLVE_AOE_STEP': {
        const source = getPlayer(ctx.state, top.sourceId);
        const target = getPlayer(ctx.state, top.targetId);
        if (!target.alive) {
          ctx.state.stack.pop();
          break;
        }
        if (top.trickName === 'taoyuan') {
          ctx.state.stack.pop();
          emitVfx(ctx, source.id, target.id, 'heal');
          healPlayer(ctx, target, 1, '【桃园结义】');
          break;
        }
        if (top.trickName === 'nanman') {
          ctx.state.prompt = {
            type: 'ASK_RESPONSE_CARD',
            playerId: target.id,
            needed: 'sha',
            sourceId: source.id,
            targetId: target.id,
            promptText: `${getHeroName(source)} 发动【南蛮入侵】，请打出一张【杀】，否则受 1 点伤害`,
          };
          break;
        }
        if (top.trickName === 'wanjian') {
          if (askHujia(ctx.state, top)) break;
          const canBagua = !top.triedEightTrigrams && target.equips.armor?.name === 'eight_trigrams';
          const canHujia =
            !top.triedHujia &&
            target.role === 'monarch' &&
            hasHero(target, 'caocao') &&
            getOtherAlivePlayersInOrder(ctx.state, target.id).some(
              (p) => HEROES[p.heroId].faction === 'wei'
            );
          ctx.state.prompt = {
            type: 'ASK_RESPONSE_CARD',
            playerId: target.id,
            needed: 'shan',
            sourceId: source.id,
            targetId: target.id,
            allowEightTrigrams: canBagua,
            allowHujia: canHujia,
            promptText: `${getHeroName(source)} 发动【万箭齐发】，请打出一张【闪】，否则受 1 点伤害`,
          };
          break;
        }
        break;
      }

      case 'RESOLVE_SHA': {
        const source = getPlayer(ctx.state, top.sourceId);
        const target = getPlayer(ctx.state, top.targetId);
        if (!target.alive) {
          ctx.state.stack.pop();
          break;
        }

        // Da Qiao Liuli redirect check before armor / Shan
        if (
          !top.triedLiuli &&
          hasHero(target, 'daqiao') &&
          target.hand.length > 0
        ) {
          top.triedLiuli = true;
          const validRedirects = getOtherAlivePlayersInOrder(
            ctx.state,
            target.id
          )
            .filter(
              (o) =>
                o.id !== source.id &&
                isInAttackRange(ctx.state, target.id, o.id) &&
                !hasKongchengImmunity(o)
            )
            .map((o) => o.id);
          if (validRedirects.length > 0) {
            ctx.state.stack.push({
              type: 'LIULI_ASK',
              daqiaoId: target.id,
              attackerId: source.id,
              validRedirectTargets: validRedirects,
            });
            break;
          }
        }

        confirmAttack(ctx, top, source, target);
        if (ctx.state.prompt) break;
        const armor = blockedBy(source, target, top);
        if (armor) {
          ctx.state.stack.pop();
          emitDefense(ctx, target.id, 'guard');
          emitLog(ctx, getHeroName(target) + '的【' + armor + '】抵挡了' +
            (armor === '藤甲' ? '普通杀' : '黑色' + cardLabel(top.shaCard!)) + '。');
          break;
        }

        if (top.unavoidable) {
          ctx.state.stack.pop();
          ctx.state.stack.push(hitOf(top));
          break;
        }
        if (top.shansProvided >= top.shansNeeded) {
          ctx.state.stack.pop();
          emitDefense(ctx, target.id, 'dodge');
          emitLog(
            ctx,
            `${getHeroName(target)} 成功闪避了 ${getHeroName(source)} 的【${CARD_META[top.virtualName].title}】！`,
            'normal'
          );

          if (source.alive && source.equips.weapon?.name === 'stone_axe' && axeCost(source).length >= 2) {
            ctx.state.stack.push({ type: 'AXE', sourceId: source.id, targetId: target.id, hit: hitOf(top) });
          }
          onDodge(ctx, target, source);
          // Guan Yinping Huxiao
          if (source.alive && hasHero(source, 'guanyinping')) {
            source.extraShaAllowance += 1;
            emitCutin(ctx, source, 'huxiao', false);
            emitLog(
              ctx,
              `${getHeroName(source)} 触发【虎啸】，本回合可额外再出一张【杀】！`,
              'highlight'
            );
          }

          if (
            source.alive &&
            target.alive &&
            source.equips.weapon?.name === 'green_dragon_blade' &&
            !hasKongchengImmunity(target) &&
            playableCards(source).some(
              (c) => canRespondWithCard(source, c, 'sha', ctx.state).valid
            )
          ) {
            ctx.state.stack.push({
              type: 'GREEN_DRAGON_CHASE',
              sourceId: source.id,
              targetId: target.id,
            });
          }
          break;
        }

        if (askHujia(ctx.state, top)) break;

        const canBagua =
          !top.ignoreArmor &&
          !top.triedEightTrigrams &&
          target.equips.armor?.name === 'eight_trigrams';
        const canHujia =
          !top.triedHujia &&
          target.role === 'monarch' &&
          hasHero(target, 'caocao') &&
          getOtherAlivePlayersInOrder(ctx.state, target.id).some(
            (p) => HEROES[p.heroId].faction === 'wei'
          );
        const remain = top.shansNeeded - top.shansProvided;
        ctx.state.prompt = {
          type: 'ASK_RESPONSE_CARD',
          playerId: target.id,
          needed: 'shan',
          sourceId: source.id,
          targetId: target.id,
          allowEightTrigrams: canBagua,
          allowHujia: canHujia,
          promptText: `${getHeroName(source)} 对你使用【${CARD_META[top.virtualName].title}】，请打出【闪】（还需 ${remain} 张）`,
        };
        break;
      }

      case 'LIULI_ASK': {
        const daqiao = getPlayer(ctx.state, top.daqiaoId);
        if (!daqiao.alive || daqiao.hand.length === 0) {
          ctx.state.stack.pop();
          break;
        }
        ctx.state.prompt = {
          type: 'ASK_REDIRECT',
          playerId: daqiao.id,
          skillId: 'liuli',
          validTargetIds: top.validRedirectTargets,
          validCardIds: daqiao.hand.map((c) => c.id),
          promptText: '【流离】可弃置一张手牌，将此【杀】转移给你攻击范围内的另一名角色',
        };
        break;
      }

      case 'TIANXIANG_ASK': {
        const xiaoqiao = getPlayer(ctx.state, top.xiaoqiaoId);
        const heartIds = xiaoqiao.hand
          .filter((c) => effectiveSuit(xiaoqiao, c) === 'heart')
          .map((c) => c.id);
        const others = getOtherAlivePlayersInOrder(
          ctx.state,
          xiaoqiao.id
        ).map((p) => p.id);
        if (!xiaoqiao.alive || heartIds.length === 0 || others.length === 0) {
          ctx.state.stack.pop();
          break;
        }
        ctx.state.prompt = {
          type: 'ASK_REDIRECT',
          playerId: xiaoqiao.id,
          skillId: 'tianxiang',
          validTargetIds: others,
          validCardIds: heartIds,
          promptText: '【天香】可弃置一张红桃手牌（黑桃视同红桃），将此次伤害转移给另一名角色',
        };
        break;
      }

      case 'GREEN_DRAGON_CHASE': {
        const source = getPlayer(ctx.state, top.sourceId);
        const target = getPlayer(ctx.state, top.targetId);
        if (!source.alive || !target.alive || hasKongchengImmunity(target)) {
          ctx.state.stack.pop();
          break;
        }
        ctx.state.prompt = {
          type: 'ASK_RESPONSE_CARD',
          playerId: source.id,
          needed: 'sha',
          sourceId: source.id,
          targetId: target.id,
          promptText: `【青龙偃月刀】青龙追魂！是否对 ${getHeroName(target)} 继续追击一张【杀】？`,
        };
        break;
      }

      case 'RESOLVE_DAMAGE': {
        const target = getPlayer(ctx.state, top.targetId);
        if (!target.alive || top.amount <= 0) {
          ctx.state.stack.pop();
          break;
        }

        const source = top.sourceId
          ? getPlayer(ctx.state, top.sourceId)
          : null;
        const isHpLoss =
          Boolean(top.isHpLoss) ||
          Boolean(source && hasHero(source, 'zhangchunhua'));

        if (!isHpLoss && offerIce(ctx.state, top, source, target)) break;
        if (!isHpLoss && interceptStrings(ctx, target, top)) break;

        // Xiao Qiao Tianxiang before taking actual damage
        if (!isHpLoss && !top.triedTianxiang && hasHero(target, 'xiaoqiao')) {
          top.triedTianxiang = true;
          const heartIds = target.hand.filter(
            (c) => effectiveSuit(target, c) === 'heart'
          );
          const others = getOtherAlivePlayersInOrder(ctx.state, target.id);
          if (heartIds.length > 0 && others.length > 0) {
            ctx.state.stack.push({
              type: 'TIANXIANG_ASK',
              xiaoqiaoId: target.id,
              sourceId: top.sourceId,
              amount: top.amount,
              element: top.element,
              causeCard: top.causeCard,
            });
            break;
          }
        }

        ctx.state.stack.pop();

        const dmg = modifyDamage(ctx, top, source, target);
        if (dmg <= 0) break;

        if (isHpLoss && source && hasHero(source, 'zhangchunhua')) {
          emitCutin(ctx, source, 'jueqing', false);
        }

        if (!isHpLoss && rewindMoon(ctx, target, dmg)) break;
        target.hp -= dmg;
        ctx.events.push({
          id: nextEventId(ctx),
          type: 'DAMAGE',
          ...(top.charged && { charged: true }),
          isHpLoss,
          sourceId: top.sourceId,
          targetId: target.id,
          amount: dmg,
          element: top.element,
        });

        if (isHpLoss) {
          emitLog(
            ctx,
            `${getHeroName(target)} 流失了 ${dmg} 点体力（体力 ${target.hp}/${target.maxHp}）！`,
            'danger'
          );
        } else {
          const srcText = source ? getHeroName(source) : '无来源';
          const elemLabel =
            top.element === 'fire'
              ? '火焰'
              : top.element === 'thunder'
                ? '雷电'
                : '普通';
          emitLog(
            ctx,
            `${getHeroName(target)} 受到来自 ${srcText} 的 ${dmg} 点${elemLabel}伤害（体力 ${target.hp}/${target.maxHp}）！`,
            'danger'
          );
        }

        besieged(ctx,target,dmg,source);
        if (isHpLoss) onLoss(ctx, target);
        else {
          if (source) source.turnUses.dealtDamage = true;
          spreadDamage(ctx, target, top, dmg);
          shareWound(ctx, target);
          ctx.state.stack.push({ type: 'AFTER_HIT', sourceId: top.sourceId, targetId: target.id,
            amount: dmg, isSha: !!top.isShaHit, element: top.element });
        }
        rescueSelf(ctx, target, source);
        expeditionDamage(ctx, isHpLoss ? null : source, target);

        // Bonus draws from Xueji / Tianxiang if target survives (or after rescue)
        if (!isHpLoss) {
          ctx.state.stack.push({
            type: 'AFTER_DAMAGE_TRIGGERS',
            sourceId: top.sourceId,
            targetId: target.id,
            amount: dmg,
            causeCard: top.causeCard,
            isShaHit: top.isShaHit,
            step: top.isShaHit ? 'kylin' : 'jianxiong',
            yijiRemainingPoints: hasHero(target, 'guojia') ? dmg : 0,
          });
        }

        if (top.tianxiangBonusDraw && target.hp > 0) drawAfterTianxiang(ctx, target);
        if (top.xuejiBonusDraw && target.hp > 0) {
          drawCards(ctx, target, 1);
        }

        if (target.hp <= 0) {
          const askAnchor =
            ctx.state.players[ctx.state.turnIndex]?.id ?? target.id;
          const askOrder = getAlivePlayersInOrder(ctx.state, askAnchor).map(
            (p) => p.id
          );
          emitLog(
            ctx,
            `⚠️ ${getHeroName(target)} 陷入濒死状态（需 ${1 - target.hp} 次桃/酒救援）！`,
            'danger'
          );
          ctx.state.stack.push({
            type: 'DYING_RESCUE',
            dyingPlayerId: target.id,
            tianxiangBonusDraw: top.tianxiangBonusDraw,
            killerId: isHpLoss && !top.sourceId ? null : top.sourceId,
            askOrder,
            cursor: 0,
          });
        }
        break;
      }

      case 'DYING_RESCUE': {
        const dying = getPlayer(ctx.state, top.dyingPlayerId);
        if (!dying.alive || dying.hp > 0) {
          ctx.state.stack.pop();
          if (top.tianxiangBonusDraw) drawAfterTianxiang(ctx, dying);
          break;
        }

        while (top.cursor < top.askOrder.length) {
          const savior = getPlayer(ctx.state, top.askOrder[top.cursor]);
          const needed = savior.id === dying.id ? 'tao_or_jiu' : 'tao';
          if (
            savior.alive &&
            playableCards(savior).some(
              (c) => canRespondWithCard(savior, c, needed, ctx.state).valid
            )
          ) {
            break;
          }
          top.cursor += 1;
        }

        if (top.cursor >= top.askOrder.length) {
          ctx.state.stack.pop();
          handlePlayerDeath(ctx, dying, top.killerId);
          break;
        }

        const saviorId = top.askOrder[top.cursor];
        const isSelf = saviorId === dying.id;
        ctx.state.prompt = {
          type: 'ASK_RESPONSE_CARD',
          playerId: saviorId,
          needed: isSelf ? 'tao_or_jiu' : 'tao',
          targetId: dying.id,
          promptText: isSelf
            ? `你处于濒死状态（体力 ${dying.hp}），请使用【桃】或【酒】自救！`
            : `${getHeroName(dying)} 处于濒死状态（体力 ${dying.hp}），是否使用【桃】救援？`,
        };
        break;
      }

      case 'AFTER_DAMAGE_TRIGGERS': {
        const target = getPlayer(ctx.state, top.targetId);
        const source = top.sourceId
          ? getPlayer(ctx.state, top.sourceId)
          : null;

        if (top.step === 'kylin') {
          top.step = 'lieren';
          if (
            source &&
            source.alive &&
            target.alive &&
            source.equips.weapon?.name === 'kylin_bow' &&
            (target.equips.plusHorse || target.equips.minusHorse)
          ) {
            ctx.state.stack.push({
              type: 'ZONE_PICK',
              actorId: source.id,
              targetId: target.id,
              mode: 'discard_horse',
              reasonTitle: '麒麟弓',
            });
            break;
          }
        }

        if (top.step === 'lieren') {
          top.step = 'jianxiong';
          if (
            top.isShaHit &&
            source &&
            source.alive &&
            target.alive &&
            hasHero(source, 'zhurong') &&
            hasAnyRegionCard(target)
          ) {
            emitCutin(ctx, source, 'lieren', true);
            ctx.state.stack.push({
              type: 'ZONE_PICK',
              actorId: source.id,
              targetId: target.id,
              mode: 'steal',
              reasonTitle: '烈刃',
            });
            break;
          }
        }

        if (top.step === 'jianxiong') {
          top.step = 'zhenlie';
          if (target.alive && hasHero(target, 'caocao')) {
            emitCutin(ctx, target, 'jianxiong', true);
            let gainedDesc = '';
            if (top.causeCard) {
              const idx = ctx.state.discardPile.findIndex(
                (c) => c.id === top.causeCard!.id
              );
              if (idx !== -1) {
                const [picked] = ctx.state.discardPile.splice(idx, 1);
                target.hand.push(picked);
                gainedDesc = `收缴了 ${cardLabel(picked)} 并`;
              }
            }
            drawCards(ctx, target, 1);
            emitLog(
              ctx,
              `${getHeroName(target)} 发动【奸雄】，${gainedDesc}摸一张牌！`,
              'highlight'
            );
          }
        }

        if (top.step === 'zhenlie') {
          top.step = 'beige';
          if (
            target.alive &&
            hasHero(target, 'wangyi') &&
            source &&
            source.alive &&
            source.id !== target.id &&
            hasAnyRegionCard(source)
          ) {
            emitCutin(ctx, target, 'zhenlie', true);
            ctx.state.stack.push({
              type: 'ZONE_PICK',
              actorId: target.id,
              targetId: source.id,
              mode: 'discard',
              reasonTitle: '贞烈',
            });
            break;
          }
        }

        if (top.step === 'beige') {
          top.step = 'yiji';
          if (target.alive && hasHero(target, 'caiwenji')) {
            emitCutin(ctx, target, 'beige', true);
            const { efSuit } = flipJudgeCard(
              ctx,
              target,
              '悲歌',
              () => true
            );
            if (efSuit === 'heart') {
              healPlayer(ctx, target, 1, '【悲歌·红桃】');
            } else if (efSuit === 'diamond') {
              drawCards(ctx, target, 2);
              emitLog(
                ctx,
                `${getHeroName(target)} 触发【悲歌·方片】，摸两张牌！`,
                'highlight'
              );
            } else if (efSuit === 'club' && source && source.alive && source.hand.length > 0) {
              const cnt = Math.min(2, source.hand.length);
              const lost = source.hand.splice(0, cnt);
              pushToDiscard(ctx.state, ...lost);
              emitLog(
                ctx,
                `【悲歌·梅花】余音震慑，${getHeroName(source)} 被迫弃置 ${cnt} 张手牌！`,
                'highlight'
              );
            } else if (efSuit === 'spade' && source && source.alive) {
              ctx.state.stack.push({
                type: 'RESOLVE_DAMAGE',
                sourceId: null,
                targetId: source.id,
                amount: 1,
                element: 'normal',
                isHpLoss: true,
              });
              break;
            }
          }
        }

        if (top.step === 'yiji') {
          if (
            target.alive &&
            hasHero(target, 'guojia') &&
            top.yijiRemainingPoints > 0
          ) {
            top.yijiRemainingPoints -= 1;
            drawCards(ctx, target, 2);
            emitCutin(ctx, target, 'yiji', true);
            emitLog(
              ctx,
              `${getHeroName(target)} 发动【遗计】，摸两张牌并可分配至多两张手牌。`,
              'highlight'
            );
            const others = getOtherAlivePlayersInOrder(ctx.state, target.id);
            if (others.length > 0 && target.hand.length > 0) {
              ctx.state.stack.push({
                type: 'YIJI_DISTRIBUTE',
                playerId: target.id,
                remainingGive: Math.min(2, target.hand.length),
              });
              break;
            }
          }
          ctx.state.stack.pop();
          break;
        }
        break;
      }

      case 'YIJI_DISTRIBUTE': {
        const player = getPlayer(ctx.state, top.playerId);
        if (!player.alive || player.hand.length === 0 || top.remainingGive <= 0) {
          ctx.state.stack.pop();
          break;
        }
        ctx.state.prompt = {
          type: 'YIJI_GIVE',
          playerId: player.id,
          maxCards: Math.min(top.remainingGive, player.hand.length),
          promptText: `【遗计】可选择至多 ${Math.min(top.remainingGive, player.hand.length)} 张手牌交给一名其他角色（或留给自己）`,
        };
        break;
      }

      case 'FANJIAN_GUESS': {
        const target = getPlayer(ctx.state, top.targetId);
        const source = getPlayer(ctx.state, top.sourceId);
        if (!target.alive || !source.alive) {
          ctx.state.stack.pop();
          break;
        }
        ctx.state.prompt = {
          type: 'FANJIAN_PICK_SUIT',
          playerId: target.id,
          sourceId: source.id,
          promptText: `${getHeroName(source)} 对你发动【反间】，请猜测其所藏手牌的花色！`,
        };
        break;
      }
    }
  }
  checkShangshiAll(ctx);
}

function resetPlayFlags(player: PlayerState) {
  player.shaUsedCount = 0;
  player.extraShaAllowance = 0;
  player.unlimitedRangeThisTurn = false;
  player.guowuTriggeredThisTurn = false;
  player.jiuActive = false;
  player.jiuUsedThisTurn = false;
  player.jieyinUsed = false;
  player.fanjianUsed = false;
  player.lijianUsed = false;
  player.zhihengUsed = false;
  player.qingnangUsed = false;
  player.xuejiUsed = false;
  player.longdanDrawsThisTurn = 0;
  player.skipDrawPhase = false;
  player.skipPlayPhase = false;
}

function pushNextAliveTurn(ctx: EngineStepContext): void {
  if (ctx.state.dreamSeat !== undefined) {
    ctx.state.turnIndex = ctx.state.dreamSeat;
    delete ctx.state.dreamSeat;
    emitLog(ctx, '长夜已尽，窃取的出牌阶段结束。', 'highlight');
  }
  const n = ctx.state.players.length;
  let nextIdx = (ctx.state.turnIndex + 1) % n;
  let steps = 0;
  while (!ctx.state.players[nextIdx].alive && steps < n) {
    nextIdx = (nextIdx + 1) % n;
    steps += 1;
  }
  // A round starts at the monarch, who can occupy any seat.
  if (ctx.state.players[nextIdx].role === 'monarch') {
    ctx.state.round += 1;
  }
  ctx.state.turnIndex = nextIdx;
  ctx.state.stack.push({
    type: 'TURN_FLOW',
    playerId: ctx.state.players[nextIdx].id,
    phase: 'prepare',
  });
}

// Resolution frames can nest, but piles, hands and log entries are flat.
// Keep the last snapshot isolated without serializing the entire history per click.
function copyForStep(prev: GameState): GameState {
  const copyCard = (card: CardInstance) => ({ ...card });
  const copySlot = (card: CardInstance | null) => card && copyCard(card);
  return {
    ...prev,
    players: prev.players.map((p) => ({
      ...p,
      hand: p.hand.map(copyCard),
      stored: p.stored.map(copyCard),
      stars: p.stars.map(copyCard),
      turnUses: { ...p.turnUses },
      myth: { ...p.myth },
      judges: p.judges.map(copyCard),
      equips: {
        weapon: copySlot(p.equips.weapon),
        armor: copySlot(p.equips.armor),
        plusHorse: copySlot(p.equips.plusHorse),
        minusHorse: copySlot(p.equips.minusHorse),
        treasure: copySlot(p.equips.treasure ?? null),
      },
    })),
    drawPile: prev.drawPile.map(copyCard),
    discardPile: prev.discardPile.map(copyCard),
    logs: prev.logs.map((entry) => ({ ...entry })),
    recentShowcase: prev.recentShowcase.map((item) => ({ ...item, card: copyCard(item.card) })),
    ...structuredClone({ scenario:prev.scenario, stack: prev.stack, prompt: prev.prompt, winner: prev.winner }),
  };
}

export function applyAction(
  prevState: GameState,
  action: GameAction,
  rng: () => number = Math.random
): { state: GameState; events: GameEvent[] } {
  const state = copyForStep(prevState);
  const ctx: EngineStepContext = { state, events: [], rng };

  if (state.winner || !state.prompt) {
    return { state, events: [] };
  }

  const prompt = state.prompt;
  if (prompt.playerId !== action.playerId) {
    return { state, events: [] };
  }

  const actor = getPlayer(state, action.playerId);

  if(action.type==='ACCEPT_RELIEF' && prompt.type==='FARMER_RELIEF'){
    grantRelief(ctx,actor,action.benefit);
    if(!state.prompt)advanceEngine(ctx);
    return {state,events:ctx.events};
  }

  if (action.type === 'USE_TECHNIQUE' || action.type === 'CHOOSE') {
    const accepted = action.type === 'USE_TECHNIQUE'
      ? useTechnique(ctx, actor, action)
      : prompt.type === 'CHOOSE_CARDS' && choose(ctx, actor, prompt, action.ids);
    if (accepted) advanceEngine(ctx);
    return { state, events: ctx.events };
  }

  // Validate the entire selection before moving a single card. An invalid
  // second ID must not leave a hand partially consumed or reorder its cards.
  if ('cardIds' in action) {
    const canUseEquip = action.type === 'USE_SKILL' && action.skillId === 'lijian';
    if (new Set(action.cardIds).size !== action.cardIds.length ||
        action.cardIds.some(id => !actor.hand.some(c => c.id === id) &&
          !(canUseEquip && Object.values(actor.equips).some(c => c?.id === id)))) {
      return { state, events: [] };
    }
  }
  if (action.type === 'USE_SKILL' && (
    new Set(action.targetIds).size !== action.targetIds.length ||
    action.targetIds.some(id => !state.players.some(p => p.id === id && p.alive))
  )) return { state, events: [] };

  // 1. PLAY_PHASE Actions
  if (prompt.type === 'PLAY_PHASE') {
    if (action.type === 'END_PLAY_PHASE') {
      state.prompt = null;
      const top = state.stack[state.stack.length - 1];
      if (top && top.type === 'TURN_FLOW') {
        top.phase = 'discard';
      }
      advanceEngine(ctx);
      return { state: ctx.state, events: ctx.events };
    }

    if (action.type === 'USE_SKILL') {
      // Sun Quan Zhiheng
      if (
        action.skillId === 'zhiheng' &&
        hasHero(actor, 'sunquan') &&
        !actor.zhihengUsed &&
        action.cardIds.length >= 1
      ) {
        const discarded: CardInstance[] = [];
        for (const cid of action.cardIds) {
          const idx = actor.hand.findIndex((c) => c.id === cid);
          if (idx !== -1) {
            discarded.push(actor.hand.splice(idx, 1)[0]);
          }
        }
        if (discarded.length === 0) return { state, events: [] };
        const emptiedHand = actor.hand.length === 0;
        pushToDiscard(state, ...discarded);
        actor.zhihengUsed = true;
        state.prompt = null;
        const drawTotal = discarded.length + (emptiedHand ? 1 : 0);
        drawCards(ctx, actor, drawTotal);
        emitCutin(ctx, actor, 'zhiheng', true);
        emitLog(
          ctx,
          `${getHeroName(actor)} 发动【制衡】，弃置 ${discarded.length} 张牌并换摸 ${drawTotal} 张新牌！`,
          'highlight'
        );
        advanceEngine(ctx);
        return { state: ctx.state, events: ctx.events };
      }

      // Hua Tuo Qingnang
      if (
        action.skillId === 'qingnang' &&
        hasHero(actor, 'huatuo') &&
        !actor.qingnangUsed &&
        action.cardIds.length === 1 &&
        action.targetIds.length === 1
      ) {
        const target = getPlayer(state, action.targetIds[0]);
        const cIdx = actor.hand.findIndex((c) => c.id === action.cardIds[0]);
        if (cIdx === -1 || !target.alive || target.hp >= target.maxHp) {
          return { state, events: [] };
        }
        const [discarded] = actor.hand.splice(cIdx, 1);
        pushToDiscard(state, discarded);
        actor.qingnangUsed = true;
        state.prompt = null;
        adjustHostility(state, actor.id, target.id, 'help');
        emitCutin(ctx, actor, 'qingnang', true);
        emitVfx(ctx, actor.id, target.id, 'heal');
        healPlayer(ctx, target, 1, '【青囊】');
        advanceEngine(ctx);
        return { state: ctx.state, events: ctx.events };
      }

      // Guan Yinping Xueji
      if (
        action.skillId === 'xueji' &&
        hasHero(actor, 'guanyinping') &&
        !actor.xuejiUsed &&
        action.cardIds.length === 1 &&
        action.targetIds.length >= 1
      ) {
        const cIdx = actor.hand.findIndex((c) => c.id === action.cardIds[0]);
        if (cIdx === -1) return { state, events: [] };
        const card = actor.hand[cIdx];
        if (!isRedSuit(effectiveSuit(actor, card))) {
          return { state, events: [] };
        }
        const maxTargets = Math.max(1, actor.maxHp - actor.hp);
        if (action.targetIds.length > maxTargets ||
            action.targetIds.some(id => !isInAttackRange(state, actor.id, id))) {
          return { state, events: [] };
        }
        const validTargets = action.targetIds.map(id => getPlayer(state, id));

        actor.hand.splice(cIdx, 1);
        pushToDiscard(state, card);
        actor.xuejiUsed = true;
        state.prompt = null;
        emitCutin(ctx, actor, 'xueji', true);
        emitLog(
          ctx,
          `${getHeroName(actor)} 弃置 ${cardLabel(card)} 发动【血祭】，红莲烈火席卷 ${validTargets.map(getHeroName).join('、')}！`,
          'danger'
        );

        for (let i = validTargets.length - 1; i >= 0; i--) {
          const t = validTargets[i];
          adjustHostility(state, actor.id, t.id, 'attack');
          emitVfx(ctx, actor.id, t.id, 'fire');
          state.stack.push({
            type: 'RESOLVE_DAMAGE',
            sourceId: actor.id,
            targetId: t.id,
            amount: 1,
            element: 'fire',
            xuejiBonusDraw: true,
          });
        }
        advanceEngine(ctx);
        return { state: ctx.state, events: ctx.events };
      }

      // Sun Shangxiang Jieyin
      if (
        action.skillId === 'jieyin' &&
        hasHero(actor, 'sunshangxiang') &&
        !actor.jieyinUsed &&
        action.cardIds.length === 2 &&
        action.targetIds.length === 1
      ) {
        const target = getPlayer(state, action.targetIds[0]);
        const c1Idx = actor.hand.findIndex((c) => c.id === action.cardIds[0]);
        if (
          c1Idx === -1 ||
          !target.alive ||
          target.id === actor.id ||
          target.hp >= target.maxHp
        ) {
          return { state, events: [] };
        }
        const [c1] = actor.hand.splice(c1Idx, 1);
        const c2Idx = actor.hand.findIndex((c) => c.id === action.cardIds[1]);
        if (c2Idx === -1) {
          actor.hand.push(c1);
          return { state, events: [] };
        }
        const [c2] = actor.hand.splice(c2Idx, 1);
        pushToDiscard(state, c1, c2);
        actor.jieyinUsed = true;
        state.prompt = null;

        adjustHostility(state, actor.id, target.id, 'help');
        emitCutin(ctx, actor, 'jieyin', true);
        emitVfx(ctx, actor.id, target.id, 'heal');
        emitLog(
          ctx,
          `${getHeroName(actor)} 弃置两张手牌对 ${getHeroName(target)} 发动【结姻】！`,
          'heal'
        );
        healPlayer(ctx, target, 1, '【结姻】');
        healPlayer(ctx, actor, 1, '【结姻】');
        advanceEngine(ctx);
        return { state: ctx.state, events: ctx.events };
      }

      // Zhou Yu Fanjian
      if (
        action.skillId === 'fanjian' &&
        hasHero(actor, 'zhouyu') &&
        !actor.fanjianUsed &&
        action.cardIds.length === 1 &&
        action.targetIds.length === 1
      ) {
        const target = getPlayer(state, action.targetIds[0]);
        const hasCard = actor.hand.some((c) => c.id === action.cardIds[0]);
        if (!hasCard || !target.alive || target.id === actor.id) {
          return { state, events: [] };
        }
        actor.fanjianUsed = true;
        state.prompt = null;
        adjustHostility(state, actor.id, target.id, 'attack');
        emitCutin(ctx, actor, 'fanjian', true);
        emitVfx(ctx, actor.id, target.id, 'trick');
        emitLog(
          ctx,
          `${getHeroName(actor)} 对 ${getHeroName(target)} 发动【反间】！`,
          'highlight'
        );
        state.stack.push({
          type: 'FANJIAN_GUESS',
          sourceId: actor.id,
          targetId: target.id,
          cardId: action.cardIds[0],
        });
        advanceEngine(ctx);
        return { state: ctx.state, events: ctx.events };
      }

      // Diaochan Lijian
      if (
        action.skillId === 'lijian' &&
        hasHero(actor, 'diaochan') &&
        !actor.lijianUsed &&
        action.cardIds.length === 1 &&
        action.targetIds.length === 2
      ) {
        const [duelSrcId, duelDstId] = action.targetIds;
        if (
          duelSrcId === duelDstId ||
          duelSrcId === actor.id ||
          duelDstId === actor.id
        ) {
          return { state, events: [] };
        }
        const duelSrc = getPlayer(state, duelSrcId);
        const duelDst = getPlayer(state, duelDstId);
        if (!duelSrc.alive || !duelDst.alive || hasKongchengImmunity(duelDst)) {
          return { state, events: [] };
        }

        let discarded: CardInstance | null = null;
        let fromEquip = false;
        const hIdx = actor.hand.findIndex((c) => c.id === action.cardIds[0]);
        if (hIdx !== -1) {
          [discarded] = actor.hand.splice(hIdx, 1);
        } else {
          const slots: EquipSlot[] = [
            'weapon',
            'armor',
            'plusHorse',
            'minusHorse',
            'treasure',
          ];
          for (const s of slots) {
            if (actor.equips[s]?.id === action.cardIds[0]) {
              discarded = removeEquipSlot(actor, s);
              fromEquip = true;
              break;
            }
          }
        }
        if (!discarded) return { state, events: [] };
        pushToDiscard(state, discarded);
        if (fromEquip) onLoseEquippedCard(ctx, actor, discarded);

        actor.lijianUsed = true;
        state.prompt = null;
        adjustHostility(state, actor.id, duelDst.id, 'attack');
        emitCutin(ctx, actor, 'lijian', true);
        emitVfx(ctx, duelSrc.id, duelDst.id, 'duel');
        emitLog(
          ctx,
          `${getHeroName(actor)} 弃置 ${cardLabel(discarded)} 发动【离间】，令 ${getHeroName(duelSrc)} 对 ${getHeroName(duelDst)} 发起【决斗】！`,
          'highlight'
        );

        const virtualTrick: CardInstance = {
          id: `virt_lijian_${state.eventSeq}`,
          name: 'juedou',
          suit: discarded.suit,
          rank: discarded.rank,
        };
        pushTrickWithWuxie(
          state,
          virtualTrick,
          'juedou',
          duelSrc.id,
          duelDst.id,
          {
            type: 'RESOLVE_SINGLE_TRICK',
            trickCard: virtualTrick,
            trickName: 'juedou',
            sourceId: duelSrc.id,
            targetId: duelDst.id,
          }
        );
        advanceEngine(ctx);
        return { state: ctx.state, events: ctx.events };
      }
      return { state, events: [] };
    }

    if (action.type === 'USE_CARD') {
      const card = playableCards(actor).find(c => c.id === action.cardId);
      if (!card) return { state, events: [] };
      const effectiveName = action.asCardName ?? card.name;
      const check = getLegalTargetsForCard(state, actor.id, card, effectiveName);
      const ids = action.targetIds ?? [];
      if (!check.playable || new Set(ids).size !== ids.length ||
          ids.length > maxTargets(actor, card, effectiveName)) return { state, events: [] };
      if (effectiveName === 'jiedao') {
        if (ids.length !== 2 || !check.validTargetIds.includes(ids[0]) ||
            !forcedTargets(state, ids[0]).includes(ids[1])) return { state, events: [] };
      } else if ((check.requiresTarget && !ids.length && effectiveName !== 'tiesuo') ||
                 ids.some(id => !check.validTargetIds.includes(id))) return { state, events: [] };

      const targetId = effectiveName === 'shandian' ? actor.id : ids[0];
      takeCard(actor, card.id);
      state.prompt = null;
      if (effectiveName === 'tiesuo' && !ids.length) {
        pushToDiscard(state, card);
        drawCards(ctx, actor, 1);
        emitShowcase(ctx, actor, card, '重铸', 'tiesuo', 'hand');
        emitLog(ctx, getHeroName(actor) + '重铸【铁索连环】，摸一张牌。');
        advanceEngine(ctx);
        return { state, events: ctx.events };
      }
      if (!isShaCard(effectiveName)) onPlay(ctx, actor, effectiveName, card);

      if (effectiveName !== card.name) {
        if (hasHero(actor, 'zhaoyun') && effectiveName === 'sha') {
          maybeTriggerLongdanChongzhen(ctx, actor, '化闪为杀');
        } else if (hasHero(actor, 'daqiao') && effectiveName === 'lebusishu') {
          emitCutin(ctx, actor, 'guose', true);
          emitLog(
            ctx,
            `${getHeroName(actor)} 发动【国色】，以方片牌化为【乐不思蜀】！`,
            'highlight'
          );
        } else {
          const conversion = conversionsFor(actor, card).find(o => o.name === effectiveName);
          if (conversion) onConvert(ctx, actor, conversion.skill);
        }
      }

      if (CARD_META[effectiveName].category === 'equip') {
        const slot = CARD_META[effectiveName].equipSlot!;
        const oldEquip = actor.equips[slot];
        actor.equips[slot] = card;
        emitShowcase(ctx, actor, card, '装备披挂');
        emitLog(
          ctx,
          `${getHeroName(actor)} 装备了 ${cardLabel(card)}。`,
          'normal'
        );
        if (oldEquip) {
          pushToDiscard(state, oldEquip);
          onLoseEquippedCard(ctx, actor, oldEquip);
        }
        advanceEngine(ctx);
        return { state: ctx.state, events: ctx.events };
      }

      if (CARD_META[effectiveName].category === 'delayed_trick' && targetId) {
        const target = getPlayer(state, targetId);
        if (effectiveName === 'lebusishu' && card.name !== 'lebusishu') {
          card.asDelayedTrick = 'lebusishu';
        }
        target.judges.push(card);
        adjustHostility(state, actor.id, target.id, 'attack');
        emitShowcase(
          ctx,
          actor,
          card,
          `${CARD_META[effectiveName].title} → ${getHeroName(target)}`, effectiveName
        );
        emitVfx(ctx, actor.id, target.id, 'trick');
        emitLog(
          ctx,
          `${getHeroName(actor)} 对 ${getHeroName(target)} 置入延时锦囊 ${cardLabel(card)}。`,
          'highlight'
        );
        advanceEngine(ctx);
        return { state: ctx.state, events: ctx.events };
      }

      pushToDiscard(state, card);

      // Huang Yueying Jizhi on non-delayed trick
      if (CARD_META[effectiveName].category === 'trick') {
        maybeTriggerJizhi(ctx, actor, CARD_META[effectiveName].title);
      }

      if (isShaCard(effectiveName) && targetId) {
        const ordered = getOtherAlivePlayersInOrder(state, actor.id).filter(p => ids.includes(p.id)).map(p => p.id);
        attack(ctx, actor, card, effectiveName, ordered);
        advanceEngine(ctx);
        return { state, events: ctx.events };
      }

      if (effectiveName === 'huogong' || effectiveName === 'wugu' ||
          effectiveName === 'tiesuo' || effectiveName === 'jiedao') {
        useCampaignTrick(ctx, actor, card, effectiveName, ids);
        advanceEngine(ctx);
        return { state, events: ctx.events };
      }

      if (effectiveName === 'tao') {
        emitShowcase(ctx, actor, card, '饮桃回春');
        healPlayer(ctx, actor, 1, '使用【桃】');
        advanceEngine(ctx);
        return { state: ctx.state, events: ctx.events };
      }

      if (effectiveName === 'jiu') {
        actor.jiuActive = true;
        actor.jiuUsedThisTurn = true;
        emitShowcase(ctx, actor, card, '壮怀饮酒');
        emitLog(
          ctx,
          `${getHeroName(actor)} 痛饮一杯【酒】，下一张【杀】伤害 +1！`,
          'highlight'
        );
        advanceEngine(ctx);
        return { state: ctx.state, events: ctx.events };
      }

      if (effectiveName === 'wuzhong') {
        emitShowcase(ctx, actor, card, '无中生有');
        emitLog(
          ctx,
          `${getHeroName(actor)} 使用了锦囊【无中生有】。`,
          'highlight'
        );
        pushTrickWithWuxie(state, card, 'wuzhong', actor.id, actor.id, {
          type: 'RESOLVE_SINGLE_TRICK',
          trickCard: card,
          trickName: 'wuzhong',
          sourceId: actor.id,
          targetId: actor.id,
        });
        advanceEngine(ctx);
        return { state: ctx.state, events: ctx.events };
      }

      if (
        (effectiveName === 'guohe' ||
          effectiveName === 'shunshou' ||
          effectiveName === 'juedou') &&
        targetId
      ) {
        const target = getPlayer(state, targetId);
        if (effectiveName === 'juedou') adjustHostility(state, actor.id, target.id, 'attack');
        emitShowcase(
          ctx,
          actor,
          card,
          `${CARD_META[effectiveName].title} → ${getHeroName(target)}`, effectiveName
        );
        emitVfx(
          ctx,
          actor.id,
          target.id,
          effectiveName === 'shunshou'
            ? 'steal'
            : effectiveName === 'juedou'
              ? 'duel'
              : 'trick'
        );
        emitLog(
          ctx,
          `${getHeroName(actor)} 对 ${getHeroName(target)} 使用了锦囊【${CARD_META[effectiveName].title}】！`,
          'highlight'
        );
        pushTrickWithWuxie(state, card, effectiveName, actor.id, target.id, {
          type: 'RESOLVE_SINGLE_TRICK',
          trickCard: card,
          trickName: effectiveName,
          sourceId: actor.id,
          targetId: target.id,
        });
        advanceEngine(ctx);
        return { state: ctx.state, events: ctx.events };
      }

      if (
        effectiveName === 'nanman' ||
        effectiveName === 'wanjian' ||
        effectiveName === 'taoyuan'
      ) {
        const targets =
          effectiveName === 'taoyuan'
            ? getAlivePlayersInOrder(state, actor.id).map((p) => p.id)
            : getOtherAlivePlayersInOrder(state, actor.id).map((p) => p.id);

        emitShowcase(ctx, actor, card, CARD_META[effectiveName].title);
        for (const tid of targets) {
          const immune = effectiveName === 'nanman' && hasHero(getPlayer(state, tid), 'zhurong');
          if (tid !== actor.id && effectiveName !== 'taoyuan' && !immune) {
            emitVfx(
              ctx,
              actor.id,
              tid,
              effectiveName === 'wanjian' ? 'arrows' : 'stampede'
            );
          }
        }
        emitLog(
          ctx,
          `${getHeroName(actor)} 发动群体锦囊【${CARD_META[effectiveName].title}】！`,
          'highlight'
        );
        state.stack.push({
          type: 'RESOLVE_AOE',
          trickCard: card,
          trickName: effectiveName,
          sourceId: actor.id,
          targets,
          cursor: 0,
        });
        advanceEngine(ctx);
        return { state: ctx.state, events: ctx.events };
      }
    }
  }

  // 2. ASK_REDIRECT (Da Qiao Liuli / Xiao Qiao Tianxiang)
  if (prompt.type === 'ASK_REDIRECT' && action.type === 'SUBMIT_REDIRECT') {
    const top = state.stack[state.stack.length - 1];
    if (!top) return { state, events: [] };

    if (!action.cardId || !action.targetId) {
      state.prompt = null;
      state.stack.pop();
      advanceEngine(ctx);
      return { state: ctx.state, events: ctx.events };
    }

    if (
      !prompt.validCardIds.includes(action.cardId) ||
      !prompt.validTargetIds.includes(action.targetId)
    ) {
      return { state, events: [] };
    }

    const cIdx = actor.hand.findIndex((c) => c.id === action.cardId);
    if (cIdx === -1) return { state, events: [] };
    const [discarded] = actor.hand.splice(cIdx, 1);
    pushToDiscard(state, discarded);
    const redirectTarget = getPlayer(state, action.targetId);

    state.prompt = null;
    state.stack.pop();

    if (top.type === 'LIULI_ASK') {
      const shaFrame = state.stack[state.stack.length - 1];
      if (shaFrame && shaFrame.type === 'RESOLVE_SHA') {
        shaFrame.targetId = redirectTarget.id;
        shaFrame.triedEightTrigrams = false;
        shaFrame.triedHujia = false;
        shaFrame.triedLiuli = true;
      }
      adjustHostility(state, actor.id, redirectTarget.id, 'attack');
      emitCutin(ctx, actor, 'liuli', true);
      emitVfx(ctx, actor.id, redirectTarget.id, 'redirect');
      emitLog(
        ctx,
        `${getHeroName(actor)} 弃置 ${cardLabel(discarded)} 发动【流离】，将此【杀】转移给 ${getHeroName(redirectTarget)}！`,
        'highlight'
      );
    } else if (top.type === 'TIANXIANG_ASK') {
      // Pop the underlying RESOLVE_DAMAGE targeting Xiao Qiao and replace with redirected damage
      const dmgFrame = state.stack[state.stack.length - 1];
      if (dmgFrame && dmgFrame.type === 'RESOLVE_DAMAGE') {
        state.stack.pop();
      }
      adjustHostility(state, actor.id, redirectTarget.id, 'attack');
      emitCutin(ctx, actor, 'tianxiang', true);
      emitVfx(ctx, actor.id, redirectTarget.id, 'petals');
      emitLog(
        ctx,
        `${getHeroName(actor)} 弃置 ${cardLabel(discarded)} 发动【天香】，将伤害转移给 ${getHeroName(redirectTarget)}！`,
        'highlight'
      );
      state.stack.push({
        type: 'RESOLVE_DAMAGE',
        sourceId: top.sourceId,
        targetId: redirectTarget.id,
        amount: top.amount,
        element: top.element,
        causeCard: top.causeCard,
        propagated: dmgFrame?.type === 'RESOLVE_DAMAGE' && dmgFrame.propagated,
        tianxiangBonusDraw: true,
      });
    }

    advanceEngine(ctx);
    return { state: ctx.state, events: ctx.events };
  }

  // 3. ASK_RESPONSE_CARD
  if (prompt.type === 'ASK_RESPONSE_CARD' && action.type === 'RESPOND_CARD') {
    const top = state.stack[state.stack.length - 1];
    if (!top) return { state, events: [] };

    if (action.useEightTrigrams && prompt.allowEightTrigrams) {
      state.prompt = null;
      if (top.type === 'RESOLVE_SHA' || top.type === 'RESOLVE_AOE_STEP') {
        top.triedEightTrigrams = true;
      }
      const { passed } = flipJudgeCard(ctx, actor, '八卦阵', (_c, efSuit) =>
        isRedSuit(efSuit)
      );
      if (passed) {
        emitLog(
          ctx,
          `【八卦阵】红光护体！视为 ${getHeroName(actor)} 打出了一张【闪】！`,
          'heal'
        );
        if (top.type === 'RESOLVE_SHA') {
          top.shansProvided += 1;
        } else if (top.type === 'RESOLVE_AOE_STEP') {
          state.stack.pop();
          emitDefense(ctx, actor.id, 'guard');
        }
      } else {
        emitLog(ctx, `【八卦阵】判定为黑色，未能化解攻势。`, 'normal');
      }
      advanceEngine(ctx);
      return { state: ctx.state, events: ctx.events };
    }

    if (action.useHujia && prompt.allowHujia) {
      state.prompt = null;
      emitCutin(ctx, actor, 'hujia', true);
      const weiHelpers = getOtherAlivePlayersInOrder(state, actor.id)
        .filter((p) => HEROES[p.heroId].faction === 'wei')
        .map((p) => p.id);

      if (top.type === 'RESOLVE_SHA' || top.type === 'RESOLVE_AOE_STEP') {
        top.triedHujia = true;
        top.hujiaCandidates = weiHelpers;
      }
      advanceEngine(ctx);
      return { state: ctx.state, events: ctx.events };
    }

    if (action.withCardId && (!action.cardId || prompt.needed !== 'sha')) return { state, events: [] };
    if (action.cardId) {
      const card = playableCards(actor).find(c => c.id === action.cardId);
      if (!card) return { state, events: [] };
      const spear = action.withCardId ? spearCards(actor, card.id, action.withCardId) : undefined;
      if (action.withCardId && !spear) return { state, events: [] };
      const check = spear ? { valid: true, conversionSkill: undefined } :
        canRespondWithCard(actor, card, prompt.needed, state);
      if (!check.valid) return { state, events: [] };
      pushToDiscard(state, takeCard(actor, card.id));
      if (spear) {
        pushToDiscard(state, takeCard(actor, spear.second.id));
        showSpear(ctx, actor, card, spear.second);
      }
      state.prompt = null;

      if (check.conversionSkill === 'longdan') {
        maybeTriggerLongdanChongzhen(
          ctx,
          actor,
          prompt.needed === 'shan' ? '化杀为闪' : '化闪为杀'
        );
      } else if (check.conversionSkill === 'qingguo') {
        emitCutin(ctx, actor, 'qingguo', false);
        emitLog(
          ctx,
          `${getHeroName(actor)} 发动【倾国】，将黑牌 ${cardLabel(card)} 化为【闪】！`,
          'highlight'
        );
      } else if (check.conversionSkill === 'jijiu') {
        emitCutin(ctx, actor, 'jijiu', true);
        emitLog(
          ctx,
          `${getHeroName(actor)} 发动【急救】，以红牌 ${cardLabel(card)} 化为【桃】施救！`,
          'heal'
        );
      } else if (check.conversionSkill) onConvert(ctx, actor, check.conversionSkill);

      if (top.type === 'ASK_WUXIE') {
        maybeTriggerJizhi(ctx, actor, '无懈可击');
        top.currentlyNegated = !top.currentlyNegated;
        top.askOrder = getAlivePlayersInOrder(state, actor.id)
          .filter((p) => playableCards(p).some((c) => c.name === 'wuxie'))
          .map((p) => p.id);
        top.cursor = 0;

        if (top.trickName === 'wuzhong' || top.trickName === 'taoyuan' || top.trickName === 'wugu') {
          adjustHostility(
            state,
            actor.id,
            top.targetId,
            top.currentlyNegated ? 'attack' : 'help'
          );
        } else {
          adjustHostility(
            state,
            actor.id,
            top.targetId,
            top.currentlyNegated ? 'help' : 'attack'
          );
        }

        emitShowcase(ctx, actor, card, '无懈可击');
        emitLog(
          ctx,
          `${getHeroName(actor)} 打出 ${cardLabel(card)}！`,
          'highlight'
        );
      } else if (top.type === 'RESOLVE_SHA') {
        if (
          top.hujiaCandidates.length > 0 &&
          actor.id === top.hujiaCandidates[0]
        ) {
          top.hujiaCandidates = [];
          top.shansProvided += 1;
          adjustHostility(state, actor.id, top.targetId, 'help');
          emitShowcase(ctx, actor, card, '护驾出闪', 'shan');
          emitLog(
            ctx,
            `${getHeroName(actor)} 响应【护驾】，替${getHeroName(getPlayer(state, top.targetId))}打出 ${cardLabel(card)}！`,
            'heal'
          );
        } else {
          top.shansProvided += 1;
          const remaining = top.shansNeeded - top.shansProvided;
          emitShowcase(ctx, actor, card, remaining > 0 ? '出闪' : '闪避', 'shan');
          emitLog(ctx, `${getHeroName(actor)} 打出 ${cardLabel(card)}` +
            (remaining > 0 ? `，还需 ${remaining} 张【闪】。` : '。'));
        }
      } else if (top.type === 'GREEN_DRAGON_CHASE' || top.type === 'FORCE_SHA') {
        state.stack.pop();
        const targetId = top.type === 'FORCE_SHA' ? top.victimId : top.targetId;
        if (top.type === 'GREEN_DRAGON_CHASE') emitLog(ctx, getHeroName(actor) + '发动【青龙偃月刀】追杀！', 'danger');
        attack(ctx, actor, card, spear ? 'sha' : asAttack(card, check.conversionSkill), [targetId],
          { forced: true, colorless: spear?.mixed });
      } else if (top.type === 'RESOLVE_AOE_STEP') {
        state.stack.pop();
        const helper = actor.id !== top.targetId;
        if (helper) adjustHostility(state, actor.id, top.targetId, 'help');
        emitDefense(ctx, top.targetId, top.trickName === 'nanman' ? 'guard' : 'dodge');
        emitShowcase(
          ctx,
          actor,
          card,
          helper ? '护驾出闪' : top.trickName === 'nanman' ? '出杀迎击' : '飞身闪避',
          top.trickName === 'nanman' ? (isShaCard(card.name) ? card.name : 'sha') : 'shan'
        );
        emitLog(
          ctx,
          `${getHeroName(actor)} 打出 ${cardLabel(card)} 化解了【${CARD_META[top.trickName].title}】。`,
          'normal'
        );
      } else if (top.type === 'RESOLVE_JUEDOU_STEP') {
        top.shasProvided += 1;
        emitVfx(ctx, actor.id, top.otherId, 'duel');
        emitShowcase(ctx, actor, card, '决斗拼杀', isShaCard(card.name) ? card.name : 'sha');
        emitLog(
          ctx,
          `${getHeroName(actor)} 在【决斗】中打出 ${cardLabel(card)}！`,
          'highlight'
        );
      } else if (top.type === 'DYING_RESCUE') {
        const dying = getPlayer(state, top.dyingPlayerId);
        adjustHostility(state, actor.id, dying.id, 'help');
        // Sun Quan Monarch Jiuyuan bonus (+2 heal when rescued by another Wu hero)
        const isJiuyuan =
          actor.id !== dying.id &&
          dying.role === 'monarch' &&
          hasHero(dying, 'sunquan') &&
          HEROES[actor.heroId].faction === 'wu';
        const recoverAmt = Math.min(
          isJiuyuan ? 2 : 1,
          dying.maxHp - dying.hp
        );
        if (isJiuyuan) {
          emitCutin(ctx, dying, 'jiuyuan', false);
        }
        emitShowcase(
          ctx,
          actor,
          card,
          actor.id === dying.id ? '临危自救' : `救援 ${getHeroName(dying)}`,
          check.conversionSkill === 'jijiu' ? 'tao' : check.conversionSkill === 'jiuchi' ? 'jiu' : card.name
        );
        emitVfx(ctx, actor.id, dying.id, 'heal');
        dying.hp += recoverAmt;
        ctx.events.push({
          id: nextEventId(ctx),
          type: 'HEAL',
          targetId: dying.id,
          amount: recoverAmt,
        });
        emitLog(
          ctx,
          `${getHeroName(actor)} 使用 ${cardLabel(card)} 救治 ${getHeroName(dying)}${isJiuyuan ? '（触发【救援】额外+1）' : ''}，体力升至 ${dying.hp}！`,
          'heal'
        );
      }

      advanceEngine(ctx);
      return { state: ctx.state, events: ctx.events };
    }

    // Declined
    state.prompt = null;
    if (top.type === 'ASK_WUXIE') {
      top.cursor += 1;
    } else if (top.type === 'RESOLVE_SHA') {
      if (
        top.hujiaCandidates.length > 0 &&
        actor.id === top.hujiaCandidates[0]
      ) {
        top.hujiaCandidates.shift();
      } else {
        state.stack.pop();
        state.stack.push(hitOf(top));
      }
    } else if (top.type === 'FORCE_SHA') {
      state.stack.pop();
      refuseAttack(ctx, top);
    } else if (top.type === 'GREEN_DRAGON_CHASE') {
      state.stack.pop();
    } else if (top.type === 'RESOLVE_AOE_STEP' && top.hujiaCandidates[0] === actor.id) {
      top.hujiaCandidates.shift();
    } else if (top.type === 'RESOLVE_AOE_STEP') {
      state.stack.pop();
      state.stack.push({
        type: 'RESOLVE_DAMAGE',
        sourceId: top.sourceId,
        targetId: top.targetId,
        amount: 1,
        element: 'normal',
        causeCard: top.trickCard,
      });
    } else if (top.type === 'RESOLVE_JUEDOU_STEP') {
      state.stack.pop();
      state.stack.push({
        type: 'RESOLVE_DAMAGE',
        sourceId: top.otherId,
        targetId: top.responderId,
        amount: 1,
        element: 'normal',
        causeCard: top.trickCard,
      });
    } else if (top.type === 'DYING_RESCUE') {
      top.cursor += 1;
    }

    advanceEngine(ctx);
    return { state: ctx.state, events: ctx.events };
  }

  // 4. DISCARD_CARDS
  if (prompt.type === 'DISCARD_CARDS' && action.type === 'SUBMIT_DISCARD') {
    if (action.cardIds.length !== prompt.count) return { state, events: [] };
    const picked: CardInstance[] = [];
    for (const cid of action.cardIds) {
      const idx = actor.hand.findIndex((c) => c.id === cid);
      if (idx === -1) return { state, events: [] };
      picked.push(actor.hand.splice(idx, 1)[0]);
    }
    pushToDiscard(state, ...picked);
    state.prompt = null;
    emitLog(
      ctx,
      `${getHeroName(actor)} 弃置了 ${picked.map(cardLabel).join('、')}。`,
      'normal'
    );
    const top = state.stack[state.stack.length - 1];
    if (top && top.type === 'TURN_FLOW') {
      top.phase = 'finish';
    }
    advanceEngine(ctx);
    return { state: ctx.state, events: ctx.events };
  }

  // 5. PICK_TARGET_CARD
  if (
    prompt.type === 'PICK_TARGET_CARD' &&
    action.type === 'SUBMIT_TARGET_CARD'
  ) {
    const top = state.stack[state.stack.length - 1];
    if (!top || top.type !== 'ZONE_PICK') return { state, events: [] };
    if (!prompt.options.some(o => o.zone === action.zone && o.cardId === action.cardId)) {
      return { state, events: [] };
    }
    const target = getPlayer(state, top.targetId);

    let extracted: CardInstance | null = null;
    let wasEquip = false;

    if (action.zone === 'hand' && target.hand.length > 0) {
      const randIdx = Math.floor(rng() * target.hand.length);
      [extracted] = target.hand.splice(randIdx, 1);
    } else if (action.zone === 'equip') {
      const slots: EquipSlot[] = ['weapon', 'armor', 'plusHorse', 'minusHorse', 'treasure'];
      for (const s of slots) {
        if (target.equips[s]?.id === action.cardId) {
          extracted = removeEquipSlot(target, s);
          wasEquip = true;
          break;
        }
      }
    } else if (action.zone === 'judge') {
      const jIdx = target.judges.findIndex((c) => c.id === action.cardId);
      if (jIdx !== -1) {
        [extracted] = target.judges.splice(jIdx, 1);
      }
    }

    if (!extracted) return { state, events: [] };
    if (top.fromTrick) adjustHostility(state, actor.id, target.id, action.zone === 'judge' ? 'help' : 'attack');
    delete extracted.asDelayedTrick;
    state.prompt = null;
    state.stack.pop();

    if (top.mode === 'steal') {
      actor.hand.push(extracted);
      const received = action.zone === 'hand' && !actor.isHuman && !target.isHuman
        ? '一张手牌' : cardLabel(extracted);
      emitLog(
        ctx,
        `${getHeroName(actor)} 通过【${top.reasonTitle}】获得了 ${getHeroName(target)} 的 ${received}！`,
        'highlight'
      );
    } else {
      pushToDiscard(state, extracted);
      emitLog(
        ctx,
        `${getHeroName(actor)} 通过【${top.reasonTitle}】弃置了 ${getHeroName(target)} 的 ${cardLabel(extracted)}！`,
        'highlight'
      );
    }

    if (wasEquip) {
      onLoseEquippedCard(ctx, target, extracted);
    }

    advanceEngine(ctx);
    return { state: ctx.state, events: ctx.events };
  }

  // 6. GUANXING_ARRANGE
  if (
    prompt.type === 'GUANXING_ARRANGE' &&
    action.type === 'SUBMIT_GUANXING'
  ) {
    const top = state.stack[state.stack.length - 1];
    if (!top || top.type !== 'GUANXING_PROMPT') return { state, events: [] };

    const poolMap = new Map(top.cards.map((c) => [c.id, c]));
    const topCards: CardInstance[] = [];
    const bottomCards: CardInstance[] = [];
    for (const id of action.topCardIds) {
      const c = poolMap.get(id);
      if (c) {
        topCards.push(c);
        poolMap.delete(id);
      }
    }
    for (const id of action.bottomCardIds) {
      const c = poolMap.get(id);
      if (c) {
        bottomCards.push(c);
        poolMap.delete(id);
      }
    }
    for (const c of poolMap.values()) {
      topCards.push(c);
    }

    state.drawPile = [...topCards, ...state.drawPile, ...bottomCards];
    state.prompt = null;
    state.stack.pop();
    emitLog(
      ctx,
      `${getHeroName(actor)} 完成【观星】：${topCards.length} 张置顶，${bottomCards.length} 张置底。`,
      'highlight'
    );
    advanceEngine(ctx);
    return { state: ctx.state, events: ctx.events };
  }

  // 7. FANJIAN_PICK_SUIT
  if (
    prompt.type === 'FANJIAN_PICK_SUIT' &&
    action.type === 'SUBMIT_FANJIAN_SUIT'
  ) {
    const top = state.stack[state.stack.length - 1];
    if (!top || top.type !== 'FANJIAN_GUESS') return { state, events: [] };
    const source = getPlayer(state, top.sourceId);
    const target = getPlayer(state, top.targetId);
    const cIdx = source.hand.findIndex((c) => c.id === top.cardId);
    state.prompt = null;
    state.stack.pop();

    if (cIdx === -1) {
      advanceEngine(ctx);
      return { state: ctx.state, events: ctx.events };
    }
    const [revealed] = source.hand.splice(cIdx, 1);
    target.hand.push(revealed);
    emitShowcase(
      ctx,
      source,
      revealed,
      `反间揭晓 · ${SUIT_LABEL[revealed.suit]}`, revealed.name, 'hand'
    );

    const guessedRight = revealed.suit === action.suit;
    if (guessedRight) {
      emitLog(
        ctx,
        `${getHeroName(target)} 猜中【反间】花色（${SUIT_LABEL[action.suit]}），安然收下 ${cardLabel(revealed)}！`,
        'heal'
      );
    } else {
      emitLog(
        ctx,
        `${getHeroName(target)} 猜${SUIT_LABEL[action.suit]}失算（实为 ${cardLabel(revealed)}），受 1 点反间伤害！`,
        'danger'
      );
      state.stack.push({
        type: 'RESOLVE_DAMAGE',
        sourceId: source.id,
        targetId: target.id,
        amount: 1,
        element: 'normal',
      });
    }

    advanceEngine(ctx);
    return { state: ctx.state, events: ctx.events };
  }

  // 8. YIJI_GIVE
  if (prompt.type === 'YIJI_GIVE' && action.type === 'SUBMIT_YIJI') {
    const top = state.stack[state.stack.length - 1];
    if (!top || top.type !== 'YIJI_DISTRIBUTE') return { state, events: [] };
    if (action.cardIds.length > prompt.maxCards ||
        (action.targetId === null) !== (action.cardIds.length === 0) ||
        (action.targetId !== null && !state.players.some(p =>
          p.alive && p.id !== actor.id && p.id === action.targetId))) return { state, events: [] };

    state.prompt = null;
    state.stack.pop();

    if (action.targetId) {
      const recipient = getPlayer(state, action.targetId);
      const given = action.cardIds.map(id =>
        actor.hand.splice(actor.hand.findIndex(c => c.id === id), 1)[0]);
      recipient.hand.push(...given);
      adjustHostility(state, actor.id, recipient.id, 'help');
      emitVfx(ctx, actor.id, recipient.id, 'gift');
      emitLog(ctx, `${getHeroName(actor)} 通过【遗计】将 ${given.length} 张手牌赠予 ${getHeroName(recipient)}。`, 'heal');
    }

    advanceEngine(ctx);
    return { state: ctx.state, events: ctx.events };
  }

  return { state, events: [] };
}
