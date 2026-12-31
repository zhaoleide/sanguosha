import type {Scenario} from './scenario';

export type Faction = 'wei' | 'shu' | 'wu' | 'qun' | 'shen' | 'mo';
export type DeckEdition = 'classic' | 'expanded';
export type SeatCount = 5 | 8;
export type Difficulty = 'casual' | 'standard' | 'expert';

export type RoleId = 'monarch' | 'loyalist' | 'rebel' | 'renegade';

export type Suit = 'spade' | 'heart' | 'club' | 'diamond';

export type CardCategory = 'basic' | 'trick' | 'delayed_trick' | 'equip';

export type EquipSlot = 'weapon' | 'armor' | 'plusHorse' | 'minusHorse' | 'treasure';

export type DamageElement = 'normal' | 'fire' | 'thunder';

export type CardName =
  // Basic
  | 'sha'
  | 'fire_sha'
  | 'thunder_sha'
  | 'shan'
  | 'tao'
  | 'jiu'
  // Non-delayed tricks
  | 'wuzhong'
  | 'guohe'
  | 'shunshou'
  | 'juedou'
  | 'nanman'
  | 'wanjian'
  | 'taoyuan'
  | 'wuxie'
  // Delayed tricks
  | 'lebusishu'
  | 'bingliang'
  // Weapons
  | 'zhuge_crossbow'
  | 'qinggang_sword'
  | 'guding_blade'
  | 'green_dragon_blade'
  | 'kylin_bow'
  // Armors
  | 'eight_trigrams'
  | 'renwang_shield'
  | 'silver_lion'
  // Mounts
  | 'jueying'
  | 'dilu'
  | 'chitu'
  | 'zixing'
  // Campaign expansion
  | 'wugu'
  | 'jiedao'
  | 'huogong'
  | 'tiesuo'
  | 'shandian'
  | 'serpent_spear'
  | 'stone_axe'
  | 'sky_halberd'
  | 'vermilion_fan'
  | 'twin_swords'
  | 'ice_sword'
  | 'rattan'
  | 'dayuan'
  | 'zhuahuang'
  | 'hualiu'
  | 'wooden_ox';

export interface CardInstance {
  id: string;
  name: CardName;
  suit: Suit;
  rank: number; // 1..13
  /** Set temporarily when Da Qiao plays a Diamond card as Lebusishu into Judge Zone */
  asDelayedTrick?: 'lebusishu' | 'bingliang';
}

export interface CardMetadata {
  name: CardName;
  title: string;
  category: CardCategory;
  equipSlot?: EquipSlot;
  weaponRange?: number;
  element?: DamageElement;
  description: string;
  accentColor: string;
  glyph: string;
}

export type HeroId =
  // Wei (5: 2M 3F)
  | 'caocao'
  | 'guojia'
  | 'zhenji'
  | 'wangyi'
  | 'zhangchunhua'
  // Shu (5: 2M 3F)
  | 'zhaoyun'
  | 'zhugeliang'
  | 'huangyueying'
  | 'zhurong'
  | 'guanyinping'
  // Wu (5: 2M 3F)
  | 'sunshangxiang'
  | 'zhouyu'
  | 'sunquan'
  | 'daqiao'
  | 'xiaoqiao'
  // Qun (5: 2M 3F)
  | 'lubu'
  | 'diaochan'
  | 'huatuo'
  | 'caiwenji'
  | 'lvlingqi'
  | 'shen_diaochan'
  | 'mo_diaochan'
  | 'shen_zhaoyun'
  | 'mo_zhaoyun'
  | 'shen_lubu'
  | 'mo_lubu'
  | 'shen_zhugeliang'
  | 'mo_zhugeliang'
  | 'shen_zhenji'
  | 'mo_zhenji'
  | 'shen_xiaoqiao'
  | 'mo_xiaoqiao'
  | 'liubei'
  | 'guanyu'
  | 'zhangfei'
  | 'machao'
  | 'simayi'
  | 'xiahoudun'
  | 'zhangliao'
  | 'xunyu'
  | 'sunce'
  | 'ganning'
  | 'luxun'
  | 'yuanshao'
  | 'dongzhuo'
  | 'zhangjiao'
  | 'xingcai'
  | 'caojie'
  | 'bulianshi'
  | 'sunluban'
  | 'hetaihou'
  | 'zoushi';

export type ActiveSkillId =
  | 'jieyin'
  | 'fanjian'
  | 'lijian'
  | 'zhiheng'
  | 'qingnang'
  | 'xueji';

export interface HeroSkillDef {
  id: string;
  name: string;
  tag?: '锁定技' | '主公技' | '主动技' | '转化技' | '限定技' | '觉醒技';
  description: string;
  quote: string;
}

export interface HeroDef {
  id: HeroId;
  name: string;
  epithet: string;
  faction: Faction;
  maxHp: number;
  gender: 'male' | 'female';
  portrait: string;
  accent: string;
  skills: HeroSkillDef[];
}

export interface EquipmentZone {
  weapon: CardInstance | null;
  armor: CardInstance | null;
  plusHorse: CardInstance | null;
  minusHorse: CardInstance | null;
  treasure?: CardInstance | null;
}

export type TurnPhase = 'prepare' | 'judge' | 'draw' | 'play' | 'discard' | 'finish';

export type Sky = 'wind' | 'storm' | 'mist';

// Public table marks. Keep only scalar values and seat IDs here. In particular,
// the seven stars are still private physical cards in PlayerState.stars.
export interface MythState {
  moon?: number;
  moonOwner?: string;
  moonHp?: number;
  bloodOwner?: string;
  preyId?: string;
  emberOwner?: string;
  sky?: Sky;
  mist?: boolean;
  puppetOwner?: string;
  tide?: number;
  abyssOwner?: string;
  wingOwner?: string;
  sleepOwner?: string;
  rested?: boolean;
  halberdSpent?: boolean;
  devoured?: number;
}

export interface PlayerState {
  id: string;
  seat: number;
  isHuman: boolean;
  role: RoleId;
  roleRevealed: boolean;
  guessedRole?: RoleId | 'unknown';
  heroId: HeroId;
  hp: number;
  maxHp: number;
  alive: boolean;
  /** True if killed Cai Wenji and suffered Duanchang (loses all hero skills) */
  skillsLost: boolean;
  hand: CardInstance[];
  equips: EquipmentZone;
  judges: CardInstance[];
  chained: boolean;
  faceDown: boolean;
  silenced: boolean;
  shield: number;
  shieldOwner?: string;
  stored: CardInstance[];
  stars: CardInstance[];
  rage: number;
  myth: MythState;
  awakened: boolean;
  limitedUsed: boolean;
  turnUses: Record<string, boolean>;
  // Per-turn flags
  shaUsedCount: number;
  extraShaAllowance: number;
  unlimitedRangeThisTurn: boolean;
  guowuTriggeredThisTurn: boolean;
  jiuActive: boolean;
  jiuUsedThisTurn: boolean;
  jieyinUsed: boolean;
  fanjianUsed: boolean;
  lijianUsed: boolean;
  zhihengUsed: boolean;
  qingnangUsed: boolean;
  xuejiUsed: boolean;
  longdanDrawsThisTurn: number;
  skipDrawPhase: boolean;
  skipPlayPhase: boolean;
  monarchHostility: number;
}

export type TechniqueId =
  | 'rende' | 'hucheng' | 'guimou' | 'tuxi' | 'quhu' | 'huimin'
  | 'anxu' | 'zenyan' | 'luanji' | 'fulei' | 'zhendu' | 'qingcheng'
  | 'fenhui' | 'duopo' | 'nilin' | 'liubi' | 'bengshan' | 'xingpan'
  | 'xingluo' | 'kuilei' | 'lingxi' | 'xuanchao' | 'chaoyang' | 'dieyu'
  | 'qijin' | 'suoming' | 'tianzheng' | 'gaitian' | 'yichao'
  | 'wooden_ox' | 'serpent_spear';

export type TechniqueAction = {
  type: 'USE_TECHNIQUE';
  playerId: string;
  skillId: TechniqueId;
  cardIds: string[];
  targetIds: string[];
};

export type MythChoice = 'mirror' | 'embers' | 'strings' | 'abyss';

export interface ChoicePrompt {
  type: 'CHOOSE_CARDS';
  playerId: string;
  reason: 'purge' | 'purgeCost' | 'wugu' | 'reveal' | 'burn' | 'duel' | 'axe' | 'ice' | 'swords' | MythChoice;
  title: string;
  promptText: string;
  cards: CardInstance[];
  count: number;
  pass?: string;
  targetId?: string;
  revealed?: CardInstance;
}

// These continuations carry IDs, never live player objects. An action always
// runs on an isolated copy, including when a second prompt interrupts a trick.
export type MythOffer = { type: 'MYTH_OFFER'; sourceId: string; targetId: string } & (
  | { reason: 'mirror'; otherId: string }
  | { reason: 'strings'; hit: DamageFrame }
  | { reason: 'embers' | 'abyss' }
);

export type MythFrame =
  | MythOffer
  | { type: 'BLOOD_PACT'; sourceId: string; pair: string[]; refused: string[]; cursor: number }
  | { type: 'LINK_MIRRORS'; sourceId: string; pair: string[] }
  | { type: 'SKY_STRIKE'; sourceId: string; targetId: string; strike: number }
  | { type: 'DRAGON_RETURN'; sourceId: string; targetId: string }
  | { type: 'PHOENIX'; sourceId: string; targetId: string; ownerId: string };

export type CampaignFrame =
  | { type: 'FEAST'; sourceId: string; trickCard: CardInstance; remaining: string[]; pool: CardInstance[] }
  | { type: 'TRICK_PART'; sourceId: string; targetId: string; victimId?: string;
      effect: 'wugu' | 'huogong' | 'tiesuo' | 'jiedao'; trickCard: CardInstance }
  | { type: 'FORCE_SHA'; sourceId: string; targetId: string; victimId: string; effect: 'kuilei' | 'jiedao' }
  | { type: 'COMPARE'; sourceId: string; targetId: string; offeredId: string; skillId: 'quhu' | 'dieyu' }
  | { type: 'BURN'; sourceId: string; targetId: string; suit: Suit; revealed: CardInstance; trickCard: CardInstance }
  | { type: 'AXE'; sourceId: string; targetId: string; hit: DamageFrame }
  | { type: 'AFTER_HIT'; sourceId: string | null; targetId: string; amount: number; isSha: boolean; element: DamageElement }
  | { type: 'BONUS_DRAW'; targetId: string; amount: number };

export type DamageFrame = Extract<ResolutionFrame, { type: 'RESOLVE_DAMAGE' }>;
export type ShaFrame = Extract<ResolutionFrame, { type: 'RESOLVE_SHA' }>;

export type ResolutionFrame =
  | { type:'BOSS_FORETELL'; delayed?:boolean }
  | { type:'LAND_PURGE'; playerId:string; judgeId?:string }
  | { type:'LAND_RELIEF'; playerId:string }
  | CampaignFrame
  | MythFrame
  | {
      type: 'TURN_FLOW';
      playerId: string;
      phase: TurnPhase;
    }
  | {
      type: 'ASK_WUXIE';
      trickCard: CardInstance;
      trickName: CardName;
      sourceId: string;
      targetId: string;
      currentlyNegated: boolean;
      askOrder: string[];
      cursor: number;
      onResolvedFrame: ResolutionFrame;
    }
  | {
      type: 'RESOLVE_SINGLE_TRICK';
      trickCard: CardInstance;
      trickName: 'wuzhong' | 'guohe' | 'shunshou' | 'juedou';
      sourceId: string;
      targetId: string;
    }
  | {
      type: 'RESOLVE_DELAYED_JUDGE';
      playerId: string;
      trickCard: CardInstance;
    }
  | {
      type: 'RESOLVE_SHA';
      sourceId: string;
      targetId: string;
      // No physical card belongs to a phoenix or dragon follow-up.
      shaCard?: CardInstance;
      virtualName: CardName;
      element: DamageElement;
      damageAmount: number;
      shansNeeded: number;
      shansProvided: number;
      ignoreArmor: boolean;
      targetConfirmed?: boolean;
      unavoidable?: boolean;
      colorless?: boolean;
      triedLiuli: boolean;
      triedEightTrigrams: boolean;
      triedHujia: boolean;
      hujiaCandidates: string[];
    }
  | {
      type: 'RESOLVE_AOE';
      trickCard: CardInstance;
      trickName: 'nanman' | 'wanjian' | 'taoyuan';
      sourceId: string;
      targets: string[];
      cursor: number;
    }
  | {
      type: 'RESOLVE_AOE_STEP';
      triedEightTrigrams: boolean;
      triedHujia: boolean;
      hujiaCandidates: string[];
      trickCard: CardInstance;
      trickName: 'nanman' | 'wanjian' | 'taoyuan';
      sourceId: string;
      targetId: string;
    }
  | {
      type: 'RESOLVE_JUEDOU_STEP';
      sourceId: string;
      targetId: string;
      responderId: string;
      otherId: string;
      shasNeeded: number;
      shasProvided: number;
      trickCard?: CardInstance;
    }
  | {
      type: 'RESOLVE_DAMAGE';
      sourceId: string | null;
      targetId: string;
      amount: number;
      element: DamageElement;
      causeCard?: CardInstance;
      isShaHit?: boolean;
      charged?: boolean;
      ignoreArmor?: boolean;
      isHpLoss?: boolean;
      propagated?: boolean;
      triedIce?: boolean;
      triedTianxiang?: boolean;
      tianxiangBonusDraw?: boolean;
      xuejiBonusDraw?: boolean;
    }
  | {
      type: 'AFTER_DAMAGE_TRIGGERS';
      sourceId: string | null;
      targetId: string;
      amount: number;
      causeCard?: CardInstance;
      isShaHit?: boolean;
      step: 'kylin' | 'lieren' | 'jianxiong' | 'zhenlie' | 'beige' | 'yiji';
      yijiRemainingPoints: number;
    }
  | {
      type: 'DYING_RESCUE';
      dyingPlayerId: string;
      tianxiangBonusDraw?: boolean;
      killerId: string | null;
      askOrder: string[];
      cursor: number;
    }
  | {
      type: 'GUANXING_PROMPT';
      playerId: string;
      cards: CardInstance[];
    }
  | {
      type: 'YIJI_DISTRIBUTE';
      playerId: string;
      remainingGive: number;
    }
  | {
      type: 'FANJIAN_GUESS';
      sourceId: string;
      targetId: string;
      cardId: string;
    }
  | {
      type: 'ZONE_PICK';
      actorId: string;
      targetId: string;
      mode: 'discard' | 'steal' | 'discard_horse' | 'ice';
      fromTrick?: boolean;
      reasonTitle: string;
    }
  | {
      type: 'GREEN_DRAGON_CHASE';
      sourceId: string;
      targetId: string;
    }
  | {
      type: 'LIULI_ASK';
      daqiaoId: string;
      attackerId: string;
      validRedirectTargets: string[];
    }
  | {
      type: 'TIANXIANG_ASK';
      xiaoqiaoId: string;
      sourceId: string | null;
      amount: number;
      element: DamageElement;
      causeCard?: CardInstance;
    };

export type GamePrompt =
  | { type:'FARMER_RELIEF'; playerId:string; promptText:string }
  | ChoicePrompt
  | {
      type: 'PLAY_PHASE';
      playerId: string;
    }
  | {
      type: 'DISCARD_CARDS';
      playerId: string;
      count: number;
      promptText: string;
    }
  | {
      type: 'ASK_RESPONSE_CARD';
      playerId: string;
      needed: 'shan' | 'sha' | 'tao_or_jiu' | 'tao' | 'wuxie';
      sourceId?: string;
      targetId?: string;
      allowEightTrigrams?: boolean;
      allowHujia?: boolean;
      promptText: string;
    }
  | {
      type: 'PICK_TARGET_CARD';
      playerId: string;
      targetId: string;
      options: Array<{
        zone: 'hand' | 'equip' | 'judge';
        cardId: string;
        label: string;
        slot?: EquipSlot;
      }>;
      promptText: string;
    }
  | {
      type: 'GUANXING_ARRANGE';
      playerId: string;
      cards: CardInstance[];
      promptText: string;
    }
  | {
      type: 'FANJIAN_PICK_SUIT';
      playerId: string;
      sourceId: string;
      promptText: string;
    }
  | {
      type: 'YIJI_GIVE';
      playerId: string;
      maxCards: number;
      promptText: string;
    }
  | {
      type: 'ASK_REDIRECT';
      playerId: string;
      skillId: 'liuli' | 'tianxiang';
      validTargetIds: string[];
      validCardIds: string[];
      promptText: string;
    };

export type GameAction =
  | { type:'ACCEPT_RELIEF'; playerId:string; benefit:'heal'|'draw' }
  | TechniqueAction
  | { type: 'CHOOSE'; playerId: string; ids: string[] }
  | {
      type: 'USE_CARD';
      playerId: string;
      cardId: string;
      targetIds?: string[];
      asCardName?: CardName;
    }
  | {
      type: 'USE_SKILL';
      playerId: string;
      skillId: ActiveSkillId;
      cardIds: string[];
      targetIds: string[];
    }
  | {
      type: 'END_PLAY_PHASE';
      playerId: string;
    }
  | {
      type: 'RESPOND_CARD';
      playerId: string;
      cardId: string | null;
      withCardId?: string;
      useEightTrigrams?: boolean;
      useHujia?: boolean;
    }
  | {
      type: 'SUBMIT_DISCARD';
      playerId: string;
      cardIds: string[];
    }
  | {
      type: 'SUBMIT_TARGET_CARD';
      playerId: string;
      zone: 'hand' | 'equip' | 'judge';
      cardId: string;
    }
  | {
      type: 'SUBMIT_GUANXING';
      playerId: string;
      topCardIds: string[];
      bottomCardIds: string[];
    }
  | {
      type: 'SUBMIT_FANJIAN_SUIT';
      playerId: string;
      suit: Suit;
    }
  | {
      type: 'SUBMIT_YIJI';
      playerId: string;
      targetId: string | null;
      cardIds: string[];
    }
  | {
      type: 'SUBMIT_REDIRECT';
      playerId: string;
      cardId: string | null; // null = decline skill
      targetId: string | null;
    };

export type VfxShotStyle =
  | 'blood' | 'strings' | 'halberd' | 'phoenix' | 'abyss' | 'tide' | 'constellation' | 'fang'
  | 'spear'
  | 'slash'
  | 'fire'
  | 'thunder'
  | 'trick'
  | 'arrows'
  | 'stampede'
  | 'petals'
  | 'redirect'
  | 'gift'
  | 'heal'
  | 'steal'
  | 'duel';

export type GameEvent =
  | {
      id: string;
      type: 'LOG';
      text: string;
      tone?: 'normal' | 'highlight' | 'danger' | 'heal';
    }
  | {
      id: string;
      type: 'CARD_SHOWCASE';
      actorId: string;
      card: CardInstance;
      effectiveName: CardName;
      label: string;
      reveal?: ShowcaseItem['reveal'];
    }
  | {
      id: string;
      type: 'DEFENSE';
      targetId: string;
      outcome: 'dodge' | 'guard' | 'counter';
    }
  | {
      id: string;
      type: 'VFX_SHOT';
      fromId: string;
      toId: string;
      style: VfxShotStyle;
      charged?: boolean;
    }
  | {
      id: string;
      type: 'SKILL_CUTIN';
      actorId: string;
      heroId: HeroId;
      skillId: string;
      skillName: string;
      targetIds?: string[];
      quote: string;
      major: boolean;
    }
  | {
      id: string;
      type: 'DAMAGE';
      charged?: boolean;
      isHpLoss: boolean;
      sourceId: string | null;
      targetId: string;
      amount: number;
      element: DamageElement;
    }
  | {
      id: string;
      type: 'HEAL';
      targetId: string;
      amount: number;
    }
  | {
      id: string;
      type: 'JUDGE';
      playerId: string;
      reason: string;
      card: CardInstance;
      passed: boolean;
    }
  | {
      id: string;
      type: 'DEATH';
      playerId: string;
      killerId?: string | null;
      role: RoleId;
    };

export interface BattleLogEntry {
  id: string;
  round: number;
  text: string;
  tone: 'normal' | 'highlight' | 'danger' | 'heal';
}

export interface ShowcaseItem {
  // A public reveal does not activate the printed card's effects.
  reveal?: 'deck' | 'hand';
  id: string;
  actorId: string;
  actorName: string;
  card: CardInstance;
  effectiveName: CardName;
  label: string;
}

export interface GameWinner {
  winningTeam: 'leader' | 'alliance' | 'monarch_loyalist' | 'rebel' | 'renegade';
  winnerIds: string[];
  summary: string;
}

export interface GameState {
  scenario?: Scenario;
  difficulty: Difficulty;
  /** Directed memories of public actions, indexed by recipient then actor. */
  deeds?: Record<string, { round: number; value: number }>;
  practice?: boolean;
  edition: DeckEdition;
  round: number;
  turnIndex: number;
  /** Return to the seat after the sleeper when a stolen play phase ends. */
  dreamSeat?: number;
  phase: TurnPhase;
  players: PlayerState[];
  drawPile: CardInstance[];
  discardPile: CardInstance[];
  stack: ResolutionFrame[];
  prompt: GamePrompt | null;
  logs: BattleLogEntry[];
  recentShowcase: ShowcaseItem[];
  winner: GameWinner | null;
  eventSeq: number;
}
