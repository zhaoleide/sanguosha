import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, FastForward, Layers, ScrollText } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { CARD_META, isRedSuit, isShaCard } from '../engine/cards';
import {
  canPlayMoreSha, canRespondWithCard, effectiveSuit, getDistance, getHeroName, getLegalTargetsForCard,
  getHandLimit, getPlayer, hasHero, maxTargets, playableCards, hasKongchengImmunity, isInAttackRange,
} from '../engine/gameEngine';
import { techniqueAction, techniques } from '../engine/techniques';
import { canPassAutomatically, playForecast } from '../engine/combatGuide';
import { useBattleControls, type DragPlay } from './useBattleControls';
import { conversionPickers, MovePicker, selectTargets, spearResponse, techniquePicker, type Picker } from './CampaignActions';
import { HEROES } from '../engine/heroes';
import type { ActiveSkillId, CardInstance, CardName, GameAction, GameEvent, GameState, PlayerState } from '../engine/types';
import { useCardMotion } from '../vfx/useCardMotion';
import { RealmCanvas } from '../vfx/RealmCanvas';
import { VfxCanvas } from '../vfx/VfxCanvas';
import { skyNames, skyOwner } from '../engine/mythState';
import { omens, weatherRules } from './MythGuide';
import { Captions } from './VoiceShelf';
import { sideName, raidFor } from '../engine/scenario';
import { Mission } from './ModeInfo';
import { HeroSeatCard } from './HeroSeatCard';
import { PlayedCards } from './PlayedCards';
import { PlayingCard } from './PlayingCard';
import { TargetGuide } from './TargetGuide';
import { selectCutin } from '../vfx/cutins';
import { SkillCutinOverlay } from './SkillCutinOverlay';
import type { Preferences } from './Settings';
import { usePanel } from './Shared';

interface Props {
  state: GameState;
  events: GameEvent[];
  prefs: Preferences;
  onDispatch: (action: GameAction) => void;
  onCycleGuessRole: (id: string) => void;
  fast: boolean;
  onFast: () => void;
}
type ConversionMode = 'longdan' | 'guose' | null;
const phases = { prepare: '准备', judge: '判定', draw: '摸牌', play: '出牌', discard: '弃牌', finish: '结束' };

export function BattleTableScreen({ state, events, prefs, onDispatch: dispatch, onCycleGuessRole, fast, onFast }: Props) {
  const open = usePanel();
  const hand = useRef<HTMLDivElement>(null);
  const { table, capture } = useCardMotion(state.players, events, prefs.speed, prefs.reduced || fast);
  const [chainMode, setChainMode] = useState(false);
  function onDispatch(action: GameAction) {
    if (action.type === 'USE_TECHNIQUE' && action.skillId === 'qijin') setChainMode(true);
    capture(action);
    dispatch(action);
  }
  const [picker, setPicker] = useState<Picker | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [conversionMode, setConversionMode] = useState<ConversionMode>(null);
  const [activeSkill, setActiveSkill] = useState<ActiveSkillId | null>(null);
  const [skillCardIds, setSkillCardIds] = useState<string[]>([]);
  const [skillTargetIds, setSkillTargetIds] = useState<string[]>([]);
  const [discardIds, setDiscardIds] = useState<string[]>([]);
  const [redirectCardId, setRedirectCardId] = useState<string | null>(null);
  const [redirectTargetId, setRedirectTargetId] = useState<string | null>(null);

  const human = state.players[0];
  const humanHero = HEROES[human.heroId];
  const playable = useMemo(() => playableCards(human), [human]);
  const currentTurnPlayer = state.players[state.turnIndex] ?? human;

  const prompt = state.prompt;
  const isHumanPrompt = Boolean(prompt && prompt.playerId === human.id);

  // Reset transient selection whenever prompt identity or eventSeq moves forward
  useEffect(() => {
    setPicker(null);
    setSelectedCardId(null);
    setConversionMode(null);
    setActiveSkill(null);
    setSkillCardIds([]);
    setSkillTargetIds([]);
    setDiscardIds([]);
    if (
      prompt &&
      prompt.playerId === human.id &&
      prompt.type === 'ASK_REDIRECT' &&
      prompt.validCardIds.length === 1
    ) {
      setRedirectCardId(prompt.validCardIds[0]);
    } else {
      setRedirectCardId(null);
    }
    setRedirectTargetId(null);
  }, [state.eventSeq, prompt, human.id]);

  // Surface the first possible response even when it is beyond the phone's
  // visible hand. Never move the strip while selecting individual cards.
  useLayoutEffect(() => {
    const strip = hand.current;
    if (!strip || !isHumanPrompt) return;
    const filter = conversionMode || activeSkill === 'xueji' ||
      prompt?.type === 'ASK_RESPONSE_CARD' || prompt?.type === 'ASK_REDIRECT';
    const card = filter && strip.querySelector<HTMLElement>('[data-disabled="false"]');
    strip.scrollLeft = card && card.offsetLeft + card.offsetWidth > strip.clientWidth - 24
      ? card.offsetLeft - (strip.clientWidth - card.offsetWidth) / 2 : 0;
  }, [prompt, isHumanPrompt, conversionMode, activeSkill]);

  const humanEquipCards = Object.values(human.equips).filter((c): c is CardInstance => !!c);

  const otherAlivePlayers = useMemo(
    () => state.players.filter((p) => p.alive && p.id !== human.id),
    [state.players, human.id]
  );

  // Active & Conversion Skill Availability in PLAY_PHASE
  const isHumanPlayPhase = isHumanPrompt && prompt?.type === 'PLAY_PHASE';

  const available = useMemo(() => techniques(state, human), [state, human]);
  const chain = chainMode && available.find(t => t.id === 'qijin') || undefined;
  useEffect(() => {
    if (chainMode && (!currentTurnPlayer.isHuman || (isHumanPlayPhase && !chain))) setChainMode(false);
  }, [chain, chainMode, currentTurnPlayer, isHumanPlayPhase]);
  const conversions = useMemo(() => isHumanPlayPhase ? conversionPickers(state) : new Map<string, Picker>(),
    [state, isHumanPlayPhase]);
  const canToggleLongdan =
    isHumanPlayPhase &&
    hasHero(human, 'zhaoyun') &&
    canPlayMoreSha(human) &&
    playable.some(
      (c) =>
        c.name === 'shan' &&
        getLegalTargetsForCard(state, human.id, c, 'sha').playable
    );

  const canToggleGuose =
    isHumanPlayPhase &&
    hasHero(human, 'daqiao') &&
    playable.some(
      (c) =>
        effectiveSuit(human, c) === 'diamond' &&
        getLegalTargetsForCard(state, human.id, c, 'lebusishu').playable
    );

  const activeSkillConfigs = useMemo(() => {
    const list: Array<{
      id: ActiveSkillId;
      name: string;
      used: boolean;
      enabled: boolean;
      hint: string;
    }> = [];

    if (hasHero(human, 'sunquan')) {
      list.push({
        id: 'zhiheng',
        name: '制衡',
        used: human.zhihengUsed,
        enabled:
          isHumanPlayPhase && !human.zhihengUsed && human.hand.length >= 1,
        hint: '弃任意张手牌摸等量牌（全弃多摸1张）',
      });
    }

    if (hasHero(human, 'huatuo')) {
      const anyInjured = state.players.some((p) => p.alive && p.hp < p.maxHp);
      list.push({
        id: 'qingnang',
        name: '青囊',
        used: human.qingnangUsed,
        enabled:
          isHumanPlayPhase &&
          !human.qingnangUsed &&
          human.hand.length >= 1 &&
          anyInjured,
        hint: '弃1张手牌令任意受伤角色回1血',
      });
    }

    if (hasHero(human, 'guanyinping')) {
      const hasRed = human.hand.some((c) =>
        isRedSuit(effectiveSuit(human, c))
      );
      const hasInRange = otherAlivePlayers.some((p) =>
        isInAttackRange(state, human.id, p.id)
      );
      list.push({
        id: 'xueji',
        name: '血祭',
        used: human.xuejiUsed,
        enabled:
          isHumanPlayPhase && !human.xuejiUsed && hasRed && hasInRange,
        hint: `弃1张红牌对至多 ${Math.max(1, human.maxHp - human.hp)} 名范围内角色造火伤`,
      });
    }

    if (hasHero(human, 'sunshangxiang')) {
      const injuredOthers = otherAlivePlayers.some((p) => p.hp < p.maxHp);
      list.push({
        id: 'jieyin',
        name: '结姻',
        used: human.jieyinUsed,
        enabled:
          isHumanPlayPhase &&
          !human.jieyinUsed &&
          human.hand.length >= 2 &&
          injuredOthers,
        hint: '弃2张手牌与一名受伤其他角色各回1血',
      });
    }

    if (hasHero(human, 'zhouyu')) {
      list.push({
        id: 'fanjian',
        name: '反间',
        used: human.fanjianUsed,
        enabled:
          isHumanPlayPhase &&
          !human.fanjianUsed &&
          human.hand.length >= 1 &&
          otherAlivePlayers.length >= 1,
        hint: '选1张手牌令目标猜花色，猜错造1点伤害',
      });
    }

    if (hasHero(human, 'diaochan')) {
      const hasAnyOwnCard =
        human.hand.length > 0 || humanEquipCards.length > 0;
      const validDstExists = otherAlivePlayers.some(
        (p) => !hasKongchengImmunity(p)
      );
      list.push({
        id: 'lijian',
        name: '离间',
        used: human.lijianUsed,
        enabled:
          isHumanPlayPhase &&
          !human.lijianUsed &&
          hasAnyOwnCard &&
          otherAlivePlayers.length >= 2 &&
          validDstExists,
        hint: '弃1张手牌或装备，令两名角色视为决斗',
      });
    }

    return list;
  }, [
    human,
    humanEquipCards.length,
    isHumanPlayPhase,
    otherAlivePlayers,
    state,
  ]);

  // Compute targetable player IDs for current mode
  const conversionAsCardName: CardName | undefined =
    conversionMode === 'longdan'
      ? 'sha'
      : conversionMode === 'guose'
        ? 'lebusishu'
        : undefined;

  const selectedHandCard = useMemo(
    () => playable.find((c) => c.id === selectedCardId) ?? null,
    [playable, selectedCardId]
  );

  const validTargetIds = useMemo<string[]>(() => {
    if (!isHumanPrompt || !prompt) return [];

    if (prompt.type === 'ASK_REDIRECT') {
      return prompt.validTargetIds;
    }

    if (prompt.type !== 'PLAY_PHASE') return [];

    if (activeSkill) {
      if (activeSkill === 'zhiheng') return [];
      if (activeSkill === 'qingnang') {
        return state.players
          .filter((p) => p.alive && p.hp < p.maxHp)
          .map((p) => p.id);
      }
      if (activeSkill === 'xueji') {
        return otherAlivePlayers
          .filter((p) => isInAttackRange(state, human.id, p.id))
          .map((p) => p.id);
      }
      if (activeSkill === 'jieyin') {
        return otherAlivePlayers
          .filter((p) => p.hp < p.maxHp)
          .map((p) => p.id);
      }
      if (activeSkill === 'fanjian') {
        return otherAlivePlayers.map((p) => p.id);
      }
      if (activeSkill === 'lijian') {
        if (skillTargetIds.length === 0) {
          // 1st target (duel initiator): any other alive player such that at least one other valid duel receiver remains
          return otherAlivePlayers
            .filter((cand) =>
              otherAlivePlayers.some(
                (other) =>
                  other.id !== cand.id && !hasKongchengImmunity(other)
              )
            )
            .map((p) => p.id);
        }
        if (skillTargetIds.length === 1) {
          // 2nd target (duel receiver): cannot be same as 1st, cannot have Kongcheng immunity
          return otherAlivePlayers
            .filter(
              (p) =>
                p.id !== skillTargetIds[0] && !hasKongchengImmunity(p)
            )
            .map((p) => p.id);
        }
        // When 2 targets already chosen, allow clicking any of them to toggle off
        return [...skillTargetIds];
      }
      return [];
    }

    if (chain && selectedHandCard) return chain.choices.filter(c => c.cards[0] === selectedHandCard).map(c => c.targets[0].id);
    if (selectedHandCard) {
      const check = getLegalTargetsForCard(
        state,
        human.id,
        selectedHandCard,
        conversionAsCardName
      );
      return check.playable && check.requiresTarget
        ? check.validTargetIds
        : [];
    }

    return [];
  }, [
    activeSkill,
    chain,
    conversionAsCardName,
    human.id,
    isHumanPrompt,
    otherAlivePlayers,
    prompt,
    selectedHandCard,
    skillTargetIds,
    state,
  ]);

  const highlightedSelectedTargets = useMemo<string[]>(() => {
    if (prompt?.type === 'ASK_REDIRECT' && redirectTargetId) {
      return [redirectTargetId];
    }
    if (activeSkill) {
      return skillTargetIds;
    }
    return [];
  }, [activeSkill, prompt?.type, redirectTargetId, skillTargetIds]);

  const canConfirmActiveSkill = useMemo(() => {
    if (!activeSkill || !isHumanPlayPhase) return false;
    switch (activeSkill) {
      case 'zhiheng':
        return skillCardIds.length >= 1;
      case 'qingnang':
        return skillCardIds.length === 1 && skillTargetIds.length === 1;
      case 'xueji': {
        const maxT = Math.max(1, human.maxHp - human.hp);
        return (
          skillCardIds.length === 1 &&
          skillTargetIds.length >= 1 &&
          skillTargetIds.length <= maxT
        );
      }
      case 'jieyin':
        return skillCardIds.length === 2 && skillTargetIds.length === 1;
      case 'fanjian':
        return skillCardIds.length === 1 && skillTargetIds.length === 1;
      case 'lijian':
        return skillCardIds.length === 1 && skillTargetIds.length === 2;
      default:
        return false;
    }
  }, [
    activeSkill,
    human.hp,
    human.maxHp,
    isHumanPlayPhase,
    skillCardIds.length,
    skillTargetIds.length,
  ]);

  // Handlers
  const handleActivateSkillPanel = (skillId: ActiveSkillId) => {
    soundEngine.playCardSnap();
    if (activeSkill === skillId) {
      setActiveSkill(null);
      setSkillCardIds([]);
      setSkillTargetIds([]);
      return;
    }
    setSelectedCardId(null);
    setConversionMode(null);
    setActiveSkill(skillId);
    setSkillTargetIds([]);

    // Auto-preselect card when unambiguous (single eligible card)
    if (
      (skillId === 'qingnang' || skillId === 'fanjian') &&
      human.hand.length === 1
    ) {
      setSkillCardIds([human.hand[0].id]);
    } else if (skillId === 'xueji') {
      const reds = human.hand.filter((c) =>
        isRedSuit(effectiveSuit(human, c))
      );
      setSkillCardIds(reds.length === 1 ? [reds[0].id] : []);
    } else if (
      skillId === 'lijian' &&
      human.hand.length + humanEquipCards.length === 1
    ) {
      const onlyId = human.hand[0]?.id ?? humanEquipCards[0]?.id;
      setSkillCardIds(onlyId ? [onlyId] : []);
    } else {
      setSkillCardIds([]);
    }
  };

  const handleToggleConversion = (mode: 'longdan' | 'guose') => {
    soundEngine.playCardSnap();
    setActiveSkill(null);
    setSkillCardIds([]);
    setSkillTargetIds([]);
    setSelectedCardId(null);
    setConversionMode((prev) => (prev === mode ? null : mode));
  };

  const handleHandCardClick = (card: CardInstance) => {
    if (!isHumanPrompt || !prompt) return;

    // 1. ASK_RESPONSE_CARD -> direct play
    if (prompt.type === 'ASK_RESPONSE_CARD') {
      const check = canRespondWithCard(human, card, prompt.needed, state);
      if (!check.valid) return;
      onDispatch({
        type: 'RESPOND_CARD',
        playerId: human.id,
        cardId: card.id,
      });
      return;
    }

    // 2. DISCARD_CARDS -> toggle multi-select up to prompt.count
    if (prompt.type === 'DISCARD_CARDS') {
      soundEngine.playCardSnap();
      setDiscardIds((prev) => {
        if (prev.includes(card.id)) {
          return prev.filter((id) => id !== card.id);
        }
        if (prompt.count === 1) {
          return [card.id];
        }
        if (prev.length >= prompt.count) {
          return [...prev.slice(1), card.id];
        }
        return [...prev, card.id];
      });
      return;
    }

    // 3. ASK_REDIRECT -> select 1 discard card
    if (prompt.type === 'ASK_REDIRECT') {
      if (!prompt.validCardIds.includes(card.id)) return;
      soundEngine.playCardSnap();
      setRedirectCardId((prev) => (prev === card.id ? null : card.id));
      return;
    }

    // 4. PLAY_PHASE
    if (prompt.type === 'PLAY_PHASE') {
      if (chain) {
        if (chain.choices.some(c => c.cards.includes(card))) setSelectedCardId(prev => prev === card.id ? null : card.id);
        return;
      }
      if (activeSkill) {
        soundEngine.playCardSnap();
        if (activeSkill === 'zhiheng') {
          setSkillCardIds((prev) =>
            prev.includes(card.id)
              ? prev.filter((id) => id !== card.id)
              : [...prev, card.id]
          );
          return;
        }
        if (activeSkill === 'jieyin') {
          setSkillCardIds((prev) => {
            if (prev.includes(card.id)) {
              return prev.filter((id) => id !== card.id);
            }
            if (prev.length >= 2) {
              return [prev[1], card.id];
            }
            return [...prev, card.id];
          });
          return;
        }
        if (activeSkill === 'xueji') {
          if (!isRedSuit(effectiveSuit(human, card))) return;
          setSkillCardIds((prev) => (prev[0] === card.id ? [] : [card.id]));
          return;
        }
        // qingnang / fanjian / lijian: 1 card
        setSkillCardIds((prev) => (prev[0] === card.id ? [] : [card.id]));
        return;
      }

      const legal = getLegalTargetsForCard(
        state,
        human.id,
        card,
        conversionAsCardName
      );
      if (!legal.playable) return;
      if (maxTargets(human, card, conversionAsCardName) > 1) {
        setPicker(selectTargets(state, card, conversionAsCardName));
        return;
      }

      if (!legal.requiresTarget) {
        if (!prefs.quickPlay && selectedCardId !== card.id) {
          soundEngine.playCardSnap();
          setSelectedCardId(card.id);
          return;
        }
        onDispatch({
          type: 'USE_CARD',
          playerId: human.id,
          cardId: card.id,
          asCardName: conversionAsCardName,
        });
        return;
      }

      soundEngine.playCardSnap();
      setSelectedCardId((prev) => (prev === card.id ? null : card.id));
    }
  };

  const handleEquipSlotClick = (card: CardInstance) => {
    if (!isHumanPlayPhase || activeSkill !== 'lijian') return;
    soundEngine.playCardSnap();
    setSkillCardIds((prev) => (prev[0] === card.id ? [] : [card.id]));
  };

  const handleSelectTarget = (targetId: string) => {
    if (!isHumanPrompt || !prompt) return;

    // Redirect target selection
    if (prompt.type === 'ASK_REDIRECT') {
      if (!prompt.validTargetIds.includes(targetId)) return;
      soundEngine.playCardSnap();
      if (redirectCardId) {
        onDispatch({
          type: 'SUBMIT_REDIRECT',
          playerId: human.id,
          cardId: redirectCardId,
          targetId,
        });
      } else {
        setRedirectTargetId((prev) => (prev === targetId ? null : targetId));
      }
      return;
    }

    if (prompt.type !== 'PLAY_PHASE') return;

    // Active skill target selection
    if (activeSkill) {
      soundEngine.playCardSnap();
      if (activeSkill === 'xueji') {
        const maxT = Math.max(1, human.maxHp - human.hp);
        setSkillTargetIds((prev) => {
          if (prev.includes(targetId)) {
            return prev.filter((id) => id !== targetId);
          }
          if (maxT === 1) return [targetId];
          if (prev.length >= maxT) return [...prev.slice(1), targetId];
          return [...prev, targetId];
        });
        return;
      }

      if (activeSkill === 'lijian') {
        setSkillTargetIds((prev) => {
          if (prev.includes(targetId)) return prev.slice(0, prev.indexOf(targetId));
          if (prev.length >= 2) return prev;
          return [...prev, targetId];
        });
        return;
      }

      // Single-target skills: qingnang / jieyin / fanjian
      setSkillTargetIds((prev) => (prev[0] === targetId ? [] : [targetId]));
      return;
    }

    // Normal / Converted targeted card -> immediate dispatch on target click!
    if (selectedHandCard && validTargetIds.includes(targetId)) {
      if (chain) {
        const choice = chain.choices.find(c => c.cards.includes(selectedHandCard) && c.targets[0].id === targetId);
        if (choice) onDispatch(techniqueAction(human, chain.id, choice));
        return;
      }
      onDispatch({
        type: 'USE_CARD',
        playerId: human.id,
        cardId: selectedHandCard.id,
        targetIds: [targetId],
        asCardName: conversionAsCardName,
      });
    }
  };

  const handleConfirmActiveSkill = () => {
    if (!activeSkill || !canConfirmActiveSkill) return;
    onDispatch({
      type: 'USE_SKILL',
      playerId: human.id,
      skillId: activeSkill,
      cardIds: skillCardIds,
      targetIds: skillTargetIds,
    });
  };

  const evaluateHandCardUi = (
    card: CardInstance
  ): {
    playable: boolean;
    selected: boolean;
    conversionHint?: string;
  } => {
    if (!isHumanPrompt || !prompt || (human.stored.includes(card) &&
        (activeSkill || (prompt.type !== 'PLAY_PHASE' && prompt.type !== 'ASK_RESPONSE_CARD')))) {
      return { playable: false, selected: false };
    }

    if (prompt.type === 'ASK_RESPONSE_CARD') {
      const check = canRespondWithCard(human, card, prompt.needed, state);
      let hint: string | undefined;
      if (check.conversionSkill === 'longdan') {
        hint = prompt.needed === 'shan' ? '龙胆当【闪】' : '龙胆当【杀】';
      } else if (check.conversionSkill === 'qingguo') {
        hint = '倾国当【闪】';
      } else if (check.conversionSkill === 'jijiu') {
        hint = '急救当【桃】';
      }
      return {
        playable: check.valid,
        selected: false,
        conversionHint: hint ?? humanHero.skills.find(skill => skill.id === check.conversionSkill)?.name,
      };
    }

    if (prompt.type === 'DISCARD_CARDS') {
      return {
        playable: true,
        selected: discardIds.includes(card.id),
      };
    }

    if (prompt.type === 'ASK_REDIRECT') {
      const valid = prompt.validCardIds.includes(card.id);
      return {
        playable: valid,
        selected: redirectCardId === card.id,
        conversionHint: valid
          ? prompt.skillId === 'tianxiang'
            ? '天香弃牌'
            : '流离弃牌'
          : undefined,
      };
    }

    if (prompt.type === 'PLAY_PHASE') {
      if (activeSkill) {
        if (activeSkill === 'xueji') {
          const isRed = isRedSuit(effectiveSuit(human, card));
          return {
            playable: isRed,
            selected: skillCardIds.includes(card.id),
            conversionHint: isRed ? '血祭红牌' : undefined,
          };
        }
        return {
          playable: true,
          selected: skillCardIds.includes(card.id),
        };
      }

      if (chain) {
        const ok = chain.choices.some(c => c.cards.includes(card));
        return { playable: ok, selected: selectedCardId === card.id, conversionHint: ok ? '七进 · 雷杀' : undefined };
      }

      if (conversionMode === 'longdan') {
        const ok =
          card.name === 'shan' &&
          getLegalTargetsForCard(state, human.id, card, 'sha').playable;
        return {
          playable: ok,
          selected: selectedCardId === card.id,
          conversionHint: ok ? '龙胆当【杀】' : undefined,
        };
      }

      if (conversionMode === 'guose') {
        const ok =
          effectiveSuit(human, card) === 'diamond' &&
          getLegalTargetsForCard(state, human.id, card, 'lebusishu').playable;
        return {
          playable: ok,
          selected: selectedCardId === card.id,
          conversionHint: ok ? '国色当【乐】' : undefined,
        };
      }

      const legal = getLegalTargetsForCard(state, human.id, card);
      return {
        playable: legal.playable,
        selected: selectedCardId === card.id,
      };
    }

    return { playable: false, selected: false };
  };

  const skillConfig = activeSkillConfigs.find(c => c.id === activeSkill);
  const playerId = human.id;
  const chooseTarget = selectedHandCard || activeSkill || (isHumanPrompt && prompt?.type === 'ASK_REDIRECT');
  const mode = conversionMode ?? activeSkill ?? chain?.id;
  const straight = selectedHandCard && !chain && !validTargetIds.length && !activeSkill && isHumanPlayPhase;
  function cancel() {
    setChainMode(false);
    setRedirectCardId(null);
    setRedirectTargetId(null);
    setDiscardIds([]);
    setActiveSkill(null);
    setConversionMode(null);
    setSkillTargetIds([]);
    setSkillCardIds([]);
    setSelectedCardId(null);
  }
  function drag(id: string): DragPlay | undefined {
    if (!isHumanPlayPhase || activeSkill) return;
    const card = playable.find(c => c.id === id);
    if (!card) return;
    if (chain) {
      const choices = chain.choices.filter(c => c.cards.includes(card));
      if (choices.length) return { card, targets: choices.map(c => c.targets[0].id), play: target => {
        const choice = choices.find(c => c.targets[0].id === target);
        return choice && techniqueAction(human, chain.id, choice);
      } };
      return;
    }
    const legal = getLegalTargetsForCard(state, playerId, card, conversionAsCardName);
    if (!legal.playable || maxTargets(human, card, conversionAsCardName) > 1) return;
    return { card, targets: legal.requiresTarget ? legal.validTargetIds : [], play: target => ({
      type: 'USE_CARD', playerId, cardId: id, asCardName: conversionAsCardName,
      targetIds: target ? [target] : undefined,
    }) };
  }
  function shortcut(key: string) {
    if (!isHumanPrompt || !prompt || state.winner || picker) return;
    if (prompt.type === 'ASK_RESPONSE_CARD') {
      if (prompt.needed !== (key === 'a' ? 'sha' : key === 's' ? 'shan' : '')) return;
      // Prefer the printed card. Never spend a converted peach or wine without a click.
      const card = playable.find(c => (prompt.needed === 'sha' ? isShaCard(c.name) : c.name === 'shan') &&
        canRespondWithCard(human, c, prompt.needed, state).valid);
      if (card) handleHandCardClick(card);
    } else if (isHumanPlayPhase && !mode && !selectedHandCard) {
      if (key === 'e') onDispatch({ type: 'END_PLAY_PHASE', playerId });
      if (key === 'a') {
        const sha = playable.find(c => isShaCard(c.name) && getLegalTargetsForCard(state, playerId, c).playable);
        if (sha) handleHandCardClick(sha);
      }
    }
  }
  const marker = useBattleControls(table, {
    state, drag, select: setSelectedCardId, dispatch: onDispatch, shortcut,
    cancel: () => { if (isHumanPrompt || chainMode) cancel(); },
  });
  function guidance() {
    if (!human.alive) return fast ? '正在快进至结算…' : '你已阵亡。可以旁观，或快进至结算。';
    if (!prompt) return state.winner?.summary ?? '正在结算…';
    if (!isHumanPrompt) return getHeroName(getPlayer(state, prompt.playerId)) + ' 正在行动…';
    if (prompt.type === 'DISCARD_CARDS') return '弃牌 · 选 ' + prompt.count + ' 张手牌（已选 ' + discardIds.length + '）';
    if (prompt.type === 'ASK_REDIRECT') {
      const name = prompt.skillId === 'liuli' ? '流离' : '天香';
      const cost = prompt.skillId === 'liuli' ? '手牌' : '红桃牌（黑桃也可）';
      if (!redirectCardId) return name + ' · 选 1 张' + cost + '弃置' + (redirectTargetId ? '，再确认转移' : '，再选转移目标');
      return name + ' · 已选弃牌，' + (redirectTargetId ? '确认转移至' + getHeroName(getPlayer(state, redirectTargetId)) : '点击高亮角色转移');
    }
    if (prompt.type === 'ASK_RESPONSE_CARD' && prefs.autoPass && canPassAutomatically(state)) return '无可用响应，即将自动跳过 · ' + prompt.promptText;
    if (prompt.type !== 'PLAY_PHASE') return prompt.promptText;
    if (chain) return '七进连击 · ' + (selectedHandCard ? '选尚未攻入的目标' : '选择黑牌再攻一席') + '，可随时取消';
    if (straight) return '再点一次或确认使用【' + CARD_META[selectedHandCard.name].title + '】';
    if (activeSkill === 'lijian') {
      const names = skillTargetIds.map(id => getHeroName(getPlayer(state, id)));
      return '离间 · 弃 1 张手牌或装备（' + skillCardIds.length + '/1）　' + (names[0] ?? '发起者') + ' → ' + (names[1] ?? '决斗目标');
    }
    if (activeSkill === 'zhiheng') return '制衡 · 已选 ' + skillCardIds.length + ' 张，全弃可多摸一张';
    if (skillConfig) return skillConfig.name + ' · ' + skillConfig.hint + '（已选 ' + skillCardIds.length + ' 牌 ' + skillTargetIds.length + ' 人）';
    if (selectedHandCard) return (mode ? '转为' : '已选') + '【' + CARD_META[conversionAsCardName ?? selectedHandCard.name].title + '】· 选择目标出牌';
    if (conversionMode === 'longdan') return '龙胆 · 选一张【闪】当【杀】使用';
    if (conversionMode === 'guose') return '国色 · 选一张方片牌当【乐不思蜀】使用';
    return '出牌阶段 · 选择亮起的手牌或发动技能';
  }

  function renderActions() {
    if (!human.alive && !state.winner) return <button className="gold" onClick={onFast}><FastForward size={16} />{fast ? '暂停快进' : '快进至结算'}</button>;
    if (!prompt || !isHumanPrompt) return null;
    if (prompt.type === 'ASK_RESPONSE_CARD') return <>
      {prompt.needed === 'sha' && human.equips.weapon?.name === 'serpent_spear' && human.hand.length >= 2 &&
        <button className="gold" onClick={() => setPicker(spearResponse(human))}>丈八蛇矛</button>}
      {prompt.allowEightTrigrams && <button className="gold" onClick={() => onDispatch({ type: 'RESPOND_CARD', playerId, cardId: null, useEightTrigrams: true })}>八卦阵</button>}
      {prompt.allowHujia && <button className="gold" onClick={() => onDispatch({ type: 'RESPOND_CARD', playerId, cardId: null, useHujia: true })}>护驾</button>}
      <button className="secondary" onClick={() => onDispatch({ type: 'RESPOND_CARD', playerId, cardId: null })}>放弃响应</button>
    </>;
    if (prompt.type === 'DISCARD_CARDS') return <button className="gold" disabled={discardIds.length !== prompt.count}
      onClick={() => onDispatch({ type: 'SUBMIT_DISCARD', playerId, cardIds: discardIds })}>确认弃牌</button>;
    if (prompt.type === 'ASK_REDIRECT') return <>
      {redirectTargetId && <button className="gold" disabled={!redirectCardId} onClick={() =>
        onDispatch({ type: 'SUBMIT_REDIRECT', playerId, cardId: redirectCardId, targetId: redirectTargetId })}>确认转移</button>}
      <button className="secondary" onClick={() => onDispatch({ type: 'SUBMIT_REDIRECT', playerId, cardId: null, targetId: null })}>不转移</button>
    </>;
    if (prompt.type === 'PLAY_PHASE') return mode || selectedHandCard ? <>
      {straight && <button className="gold" onClick={() => handleHandCardClick(selectedHandCard)}>确认使用</button>}
      {activeSkill && <button className="gold" disabled={!canConfirmActiveSkill} onClick={handleConfirmActiveSkill}>确认发动</button>}
      <button className="secondary" onClick={cancel}>取消选择</button>
    </> : <button className="gold" onClick={() => onDispatch({ type: 'END_PLAY_PHASE', playerId })}>结束出牌</button>;
  }

  function seat(p: PlayerState) {
    const picked = highlightedSelectedTargets.indexOf(p.id) + 1;
    const valid = validTargetIds.includes(p.id);
    const raid=raidFor(state);
    return <HeroSeatCard key={p.id} player={p} side={sideName(state,p)}
      marked={!!raid && raid.broken<raid.needed && raid.targets.includes(p.id)}
      marks={omens(state, p)} handLimit={getHandLimit(p, state)} events={events} speed={prefs.speed} reduced={prefs.reduced} fast={fast}
      forecast={valid && selectedHandCard ? playForecast(state, p, selectedHandCard, chain ? 'thunder_sha' : conversionAsCardName) : undefined}
      targetable={valid || picked > 0} selected={picked}
      current={currentTurnPlayer.id === p.id} response={prompt?.playerId === p.id && !isHumanPlayPhase}
      distance={human.alive && p.alive ? getDistance(state, human.id, p.id) : undefined}
      inRange={human.alive && p.alive && isInAttackRange(state, human.id, p.id)}
      onTarget={() => handleSelectTarget(p.id)} onGuess={() => onCycleGuessRole(p.id)}
      onEquip={p.isHuman && activeSkill === 'lijian' ? handleEquipSlotClick : undefined} equipSelections={skillCardIds} />;
  }
  const sky = skyOwner(state)?.myth.sky;
  const isTurn = currentTurnPlayer.isHuman;
  const latest = state.logs.at(-1);
  const skills = humanHero.skills.map(s => {
    const cfg = activeSkillConfigs.find(c => c.id === s.id);
    const extra = available.find(t => t.id === s.id);
    const conversion = conversions.get(s.id);
    const canOpen = !!extra || !!conversion;
    const enabled = canOpen || (s.id === 'longdan' ? canToggleLongdan : s.id === 'guose' ? canToggleGuose : !!cfg?.enabled);
    const used = cfg?.used || human.turnUses[s.id] || (human.awakened && s.tag === '觉醒技') ||
      (human.limitedUsed && s.tag === '限定技');
    const usable = canOpen || !!cfg || s.tag === '主动技' || s.id === 'longdan' || s.id === 'guose';
    return <button key={s.id} className="skill-btn" aria-label={s.name} data-active-skill={usable} aria-pressed={mode === s.id}
      disabled={usable && !enabled || human.skillsLost || human.silenced}
      title={cfg?.hint ?? s.description} onClick={() => {
        setChainMode(false);
        if (canOpen) {
          cancel();
          setPicker(conversion ?? techniquePicker(human, extra!));
        } else if (s.id === 'longdan' || s.id === 'guose') handleToggleConversion(s.id);
        else if (cfg) handleActivateSkillPanel(cfg.id);
        else open({ kind: 'hero', heroId: human.heroId });
      }}>{s.name}<small>{used && !canOpen ? '已用' : usable ? '发动' : '详情'}</small></button>;
  });
  const [canScrollBack, setCanScrollBack] = useState(false);
  const [canScrollForward, setCanScrollForward] = useState(false);
  useLayoutEffect(() => {
    const scroller = hand.current;
    if (!scroller) return;
    const measure = () => {
      setCanScrollBack(scroller.scrollLeft > 1);
      setCanScrollForward(scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 1);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    scroller.addEventListener('scroll', measure, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      scroller.removeEventListener('scroll', measure);
    };
  }, [playable.length]);
  const scroll = (by: number) => hand.current?.scrollBy({ left: by * hand.current.clientWidth * .73, behavior: prefs.reduced ? 'instant' : 'smooth' });
  const cutin = selectCutin(events, human.id, prompt?.playerId);
  const highlight = isHumanPrompt && prompt?.type !== 'PLAY_PHASE';
  const gear = available.filter(t => t.id === 'serpent_spear' || t.id === 'wooden_ox');
  const fan = conversions.get('fan');
  return <main ref={table} className="battle" data-scenario={state.scenario?.kind} data-seats={state.players.length} data-weather={sky} data-dream={state.dreamSeat !== undefined} data-speed={prefs.speed} data-rush={fast}>
    <section className="arena" aria-label="牌桌">
      <div className="turn">
        <strong>{isTurn ? '你' : getHeroName(currentTurnPlayer)}</strong><span>{state.dreamSeat !== undefined ? '窃夜' : phases[state.phase] + '阶段'}</span>
        {sky && <button className="sky-name" data-sky={sky} title={weatherRules[sky]}
          onClick={() => open({ kind: 'hero', heroId: 'shen_zhugeliang' })}>{skyNames[sky]}</button>}
      </div>
      <div className="piles" title={state.edition === 'expanded' ? '扩展牌组 · 161 张' : '经典牌组 · 109 张'}><Layers size={17} />{state.drawPile.length}<small>弃 {state.discardPile.length}</small></div>
      <Mission state={state}/>
      <div className="compass" aria-hidden="true"><i /><i /><i /><i /></div>
      {state.players.slice(1).map(seat)}
      <PlayedCards recent={state.recentShowcase} humanId={human.id}>
        {!prefs.reduced && !fast && !state.winner && <SkillCutinOverlay
          incoming={cutin} played={events.some(e => e.type === 'CARD_SHOWCASE')} />}
      </PlayedCards>
      {chooseTarget && (validTargetIds.length > 0 || highlightedSelectedTargets.length > 0) &&
        <TargetGuide picked={highlightedSelectedTargets} />}
      {prefs.captions && !fast && <Captions activeSkill={!prefs.reduced && cutin && HEROES[cutin.heroId].faction.match(/^(shen|mo)$/) ? cutin.quote : undefined} />}
      {latest && <button className={'last-log ' + latest.tone} onClick={() => open({ kind: 'log' })}>
        <ScrollText size={16} /><span>{latest.text}</span>
      </button>}
    </section>

    <section className="command" aria-label="出牌区">
      {seat(human)}
      <div className="guide-area" data-urgent={highlight}>
        {(!!gear.length || !!fan) && !chooseTarget && <div className="quick-targets gear-actions">
          {gear.map(t => <button key={t.id} onClick={() => { cancel(); setPicker(techniquePicker(human, t)); }}>{t.title}</button>)}
          {fan && <button onClick={() => { cancel(); setPicker(fan); }}>朱雀羽扇</button>}
        </div>}
        <span className="guide" role="status">{guidance()}</span>
        {chooseTarget && validTargetIds.length > 0 && <div className="quick-targets">
          {validTargetIds.map(tid => <button key={tid} data-aim-id={tid} aria-pressed={highlightedSelectedTargets.includes(tid)}
            onClick={() => handleSelectTarget(tid)}>{getHeroName(getPlayer(state, tid))}</button>)}
        </div>}
      </div>
      <div className="hand-wrap">
        {canScrollBack && <button className="scroll-cards prev" aria-label="上一组手牌" onClick={() => scroll(-1)}><ChevronLeft /></button>}
        <div className="hand" ref={hand} aria-label="手牌">
          {!playable.length && <span className="no-cards">{human.alive ? '暂无手牌' : '观战中'}</span>}
          {playable.map(card => <PlayingCard key={card.id} card={card} {...evaluateHandCardUi(card)}
            stored={human.stored.includes(card)}
            hongyanActive={hasHero(human, 'xiaoqiao')} onClick={() => handleHandCardClick(card)} />)}
        </div>
        {canScrollForward && <button className="scroll-cards next" aria-label="下一组手牌" onClick={() => scroll(1)}><ChevronRight /></button>}
      </div>
      <div className="orders">
        {human.alive && <div className="skills">{skills}</div>}
        <div className="decisions">{renderActions()}</div>
      </div>
    </section>
    {picker && <MovePicker picker={picker} human={human} close={() => setPicker(null)} dispatch={onDispatch} />}
    <div className="drag-card" ref={marker} aria-hidden="true" hidden />
    <RealmCanvas state={state} events={events} reduced={prefs.reduced || fast} speed={prefs.speed} />
    <VfxCanvas events={events} reduced={prefs.reduced || fast} speed={prefs.speed} />
  </main>;
}
